// js/ui-empresa-tech.js
// --- MÓDULO I+D: BANCO DE PRUEBAS (en mm), MATEMÁTICAS, ENTREGABLES CIENTÍFICOS Y TALLER BOM (v1.1.44) ---

Object.assign(ui, {
    workshopTab: null,
    workshopMenuOpenId: null,

    setWorkshopTab(tab) {
        this.workshopTab = (tab === 'hoja') ? 'hoja' : 'pieces';
        this.workshopMenuOpenId = null;
        this.render();
    },

    toggleWorkshopItemMenu(itemKey) {
        const key = String(itemKey || '');
        this.workshopMenuOpenId = (this.workshopMenuOpenId === key) ? null : key;
        this.render();
    },

    previewFlightEfficiency() {
        const elCost = document.getElementById('ft-cost');
        const elHeight = document.getElementById('ft-height-mm');
        const elNa = document.getElementById('ft-nahco3');
        const elVin = document.getElementById('ft-vinegar');
        const elConc = document.getElementById('ft-acid-conc');
        const elH1 = document.getElementById('ft-trig-h1');
        const elH2 = document.getElementById('ft-trig-h2');
        const elOut = document.getElementById('ft-live-preview');
        if (!elOut) return;
        const c = parseFloat(String(elCost ? elCost.value : '').replace(',', '.'));
        const h = parseFloat(String(elHeight ? elHeight.value : '').replace(',', '.'));
        const na = parseFloat(String(elNa ? elNa.value : '').replace(',', '.'));
        const vin = parseFloat(String(elVin ? elVin.value : '').replace(',', '.'));
        const conc = parseFloat(String(elConc ? elConc.value : '').replace(',', '.'));
        const h1 = parseFloat(String(elH1 ? elH1.value : '').replace(',', '.'));
        const h2 = parseFloat(String(elH2 ? elH2.value : '').replace(',', '.'));

        const co = (typeof state !== 'undefined' && state.user?.coId) ? state.data?.companies?.[state.user.coId] : null;
        const bomFloor = (co && typeof state.calculateBomCost === 'function') ? state.calculateBomCost(co) : 0;

        const pIco = (k, c = 'w-4 h-4') => (typeof marsIcon === 'function' ? marsIcon(k, c) : '');
        let extraBadges = '';
        if (Number.isFinite(na) && na > 0 && Number.isFinite(vin) && vin > 0 && Number.isFinite(conc) && conc > 0 && conc <= 100) {
            extraBadges += ` <span class="ml-1.5 px-1.5 py-0.5 rounded border text-[10px] bg-slate-900 border-slate-700 text-slate-300 inline-flex items-center gap-1">${pIco('flask', 'w-4 h-4')}<span>Reactivos registrados</span></span>`;
        }
        if (Number.isFinite(h1) && h1 > 0 && Number.isFinite(h2) && h2 > 0) {
            extraBadges += ` <span class="ml-1.5 px-1.5 py-0.5 rounded border text-[10px] bg-slate-900 border-slate-700 text-slate-300 inline-flex items-center gap-1">${pIco('ruler', 'w-4 h-4')}<span>Mediciones h1/h2 registradas</span></span>`;
        }

        const bomWarn = (!isNaN(c) && c > 0 && bomFloor > 0 && c < bomFloor && !state.user?.admin)
            ? `<span class="text-[11px] text-red-300 mt-1 flex items-start gap-1">${typeof marsIcon === 'function' ? marsIcon('x-circle', 'w-3.5 h-3.5 shrink-0 mt-0.5') : ''}<span>El coste (${c.toFixed(2)} €v) es menor que tu BOM actual (${bomFloor.toFixed(2)} €v). Usa al menos ${bomFloor.toFixed(2)} €v para poder registrar el vuelo.</span></span>`
            : '';

        if (!isNaN(c) && c > 0 && !isNaN(h) && h >= 0) {
            const eVal = h / c;
            const eCls = eVal > 0 ? 'text-mars-yellow' : 'text-amber-400';
            const unitHint = (h > 0 && h < 100)
                ? `<span class="text-[10px] text-amber-300 mt-1 flex items-start gap-1">${typeof marsIcon === 'function' ? marsIcon('alert-triangle', 'w-3.5 h-3.5 shrink-0 mt-0.5') : ''}<span>¿Seguro que son ${h} mm (&lt; 10 cm)? Recuerda: 1 metro = 1000 mm (ej. 6,5 m = 6500 mm).</span></span>`
                : '';
            elOut.innerHTML = `<span class="inline-flex items-center gap-1.5 align-middle">${pIco('zap', 'w-4 h-4 text-mars-cyan')}<span>Pre-cálculo en vivo:</span></span> <strong class="${eCls} font-orbitron">E = ${eVal.toFixed(2)} mm/€v</strong> <span class="text-slate-400">(${h.toFixed(0)} mm / ${c.toFixed(2)} €v)</span>${extraBadges}${bomWarn}${unitHint}`;
        } else {
            elOut.innerHTML = `<span class="inline-flex items-center gap-1.5 align-middle">${pIco('zap', 'w-4 h-4 text-mars-cyan')}<span>Pre-cálculo en vivo:</span></span> <span class="text-slate-400">Introduce Coste (&gt; 0) y Altura (mm) para estimar E = H / C</span>${extraBadges}${bomWarn}`;
        }
    },

    techSendHojaTaller() {
        if (!state.user) return;
        const co = state.data.companies?.[state.user.coId];
        if (this.getEffectiveRole(co) !== 'TECNICO' && !state.user.admin) {
            return this.notify("Solo el Departamento Técnico (I+D) o su Auxiliar vinculado puede enviar iteraciones de la Hoja de Taller.", "warning");
        }
        const el = document.getElementById('tech-hoja-taller-drive-url');
        if (!el) return;
        const urlCheck = this.validateStudentDriveUrl
            ? this.validateStudentDriveUrl(el.value, el, { required: true, label: 'la Hoja de Taller' })
            : { valid: Boolean(this.cleanInput(el.value)), url: this.cleanInput(el.value) };
        if (!urlCheck.valid) return;
        if (this.requireDrivePermCheck && !this.requireDrivePermCheck('tech-hoja-perm-check')) return;
        return this.runWithDriveAccessGate(urlCheck.url, el, { label: 'la Hoja de Taller', submitBtnId: 'btn-tech-send-hoja' }, () => {
            if (this.acquireActionLock && !this.acquireActionLock('tech-send-hoja-' + state.user.coId, 1500)) return;
            state.sendHojaTallerToWorkshop(urlCheck.url);
        });
    },

    viewTech(el) {
        if (!el || !state.user) return;
        const co = state.data.companies[state.user.coId];
        if (!co) return auth.logout();
        
        co.flightTests = co.flightTests || [];
        co.orders = co.orders || [];
        
        const wrapper = document.createElement('div');
        
        let bestE = 0;
        let maxHeightMm = 0;
        let bestRatioLabel = '--';
        const getFlightMetrics = (f) => {
            const rawHm = !isNaN(Number(f.heightMm)) ? Number(f.heightMm) : (!isNaN(Number(f.heightM)) ? Number(f.heightM) * 1000 : 0);
            const h_mm = (f.verified && f.heightVerifiedMm !== undefined && f.heightVerifiedMm !== null && !isNaN(Number(f.heightVerifiedMm)))
                ? Number(f.heightVerifiedMm)
                : rawHm;
            const naVal = !isNaN(Number(f.naHCO3)) ? Number(f.naHCO3) : (!isNaN(Number(f.nahco3)) ? Number(f.nahco3) : (!isNaN(Number(f.weightG)) ? Number(f.weightG) : 0));
            const vinVal = !isNaN(Number(f.vinegar)) ? Number(f.vinegar) : (!isNaN(Number(f.waterMl)) ? Number(f.waterMl) : 0);
            const rawCost = !isNaN(Number(f.costEurV)) ? Number(f.costEurV) : 0;
            const costVal = (f.verified && f.costVerifiedEurV !== undefined && f.costVerifiedEurV !== null && !isNaN(Number(f.costVerifiedEurV)))
                ? Number(f.costVerifiedEurV)
                : rawCost;
            const effVal = (f.verified && costVal > 0) ? (h_mm / costVal) : (!isNaN(Number(f.efficiency)) ? Number(f.efficiency) : (costVal > 0 ? h_mm / costVal : 0));
            const ratioTxt = (vinVal > 0 && naVal > 0) ? `${((naVal / vinVal) * 10).toFixed(2)} g/10ml` : `${naVal}g/${vinVal}ml`;
            return { h_mm, naVal, vinVal, costVal, effVal, ratioTxt };
        };
        co.flightTests.forEach(f => {
            const { h_mm, effVal, ratioTxt } = getFlightMetrics(f);
            if (effVal > bestE) {
                bestE = effVal;
                bestRatioLabel = ratioTxt;
            }
            if (h_mm > maxHeightMm) maxHeightMm = h_mm;
        });

        const sortMode = this.flightSortMode === 'best_e' ? 'best_e' : 'recent';
        const sortedFlights = [...co.flightTests];
        if (sortMode === 'best_e') {
            sortedFlights.sort((a, b) => getFlightMetrics(b).effVal - getFlightMetrics(a).effVal);
        }
        const canEditFlights = (this.getEffectiveRole(co) === 'TECNICO' || Boolean(state.user?.admin));

        const flightCardsMobileHtml = sortedFlights.map(f => {
            const { h_mm, naVal, vinVal, costVal, effVal, ratioTxt } = getFlightMetrics(f);
            const isRecord = bestE > 0 && Math.abs(effVal - bestE) < 1e-6;
            const safeVideoUrl = this.sanitizeDriveUrl ? this.sanitizeDriveUrl(f.videoUrl) : '';
            const verBadgeHtml = f.verified
                ? `<span class="px-1.5 py-0.5 text-[11px] font-bold bg-emerald-950/70 border border-emerald-400 text-emerald-300 rounded uppercase inline-flex items-center gap-1">${typeof marsIcon === 'function' ? marsIcon('check-circle', 'w-4 h-4 shrink-0') : ''}<span>E Verificada</span></span>`
                : (safeVideoUrl
                    ? `<span class="px-1.5 py-0.5 text-[11px] font-mono bg-amber-950/60 border border-amber-500/40 text-amber-300 rounded uppercase inline-flex items-center gap-1">${typeof marsIcon === 'function' ? marsIcon('clock', 'w-4 h-4 shrink-0') : ''}<span>Pend. profe</span></span>`
                    : `<span class="px-1.5 py-0.5 text-[11px] font-mono bg-slate-800 border border-slate-700 text-slate-400 rounded uppercase inline-flex items-center gap-1">${typeof marsIcon === 'function' ? marsIcon('info', 'w-4 h-4 shrink-0') : ''}<span>Sin vídeo</span></span>`);
            const fid = String(f.id || '');
            const isLockedVerified = Boolean(f.verified && !state.user?.admin);
            const mobileVideoBtn = safeVideoUrl
                ? `<div class="flex items-center gap-1.5 w-full">
                    <a href="${safeVideoUrl}" target="_blank" rel="noopener noreferrer" class="flex-1 min-h-[44px] inline-flex items-center justify-center gap-1 px-2.5 py-1.5 bg-cyan-950/70 border border-mars-cyan/60 text-mars-cyan font-bold text-xs uppercase rounded">${typeof marsIcon === 'function' ? marsIcon('video', 'w-4 h-4 shrink-0') : ''} Ver Vídeo E ↗</a>
                    ${(fid && canEditFlights && !isLockedVerified) ? `<button type="button" onclick="ui.modalAttachFlightVideo('${this.escapeJsArg(fid)}')" aria-label="Cambiar vídeo del ensayo" class="min-h-[44px] min-w-[44px] inline-flex items-center justify-center gap-1 bg-slate-900 border border-slate-700 text-slate-300 px-2 rounded">${typeof marsIcon === 'function' ? marsIcon('video', 'w-4 h-4 shrink-0') + marsIcon('file-edit', 'w-4 h-4 shrink-0') : ''}</button>` : ''}
                   </div>`
                : ((fid && canEditFlights && !isLockedVerified) ? `<button type="button" onclick="ui.modalAttachFlightVideo('${this.escapeJsArg(fid)}')" class="w-full min-h-[44px] inline-flex items-center justify-center gap-1 px-2.5 py-1.5 bg-slate-900 border border-slate-700 text-slate-300 font-bold text-xs uppercase rounded">${typeof marsIcon === 'function' ? marsIcon('video', 'w-4 h-4 shrink-0') : ''} + Vídeo E</button>` : '');
            const editDelMobile = (fid && canEditFlights)
                ? (isLockedVerified
                    ? `<div class="pt-1"><span class="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-mono bg-emerald-950/50 border border-emerald-500/40 text-emerald-300 rounded">${typeof marsIcon === 'function' ? marsIcon('lock', 'w-4 h-4 shrink-0') : ''}<span>Verificado · Inmutable</span></span></div>`
                    : `<div class="flex items-center gap-1.5 pt-1">
                        <button type="button" onclick="ui.modalEditFlightTest('${this.escapeJsArg(fid)}')" class="flex-1 min-h-[44px] inline-flex items-center justify-center gap-1 bg-slate-900 border border-slate-700 text-slate-200 hover:border-mars-yellow hover:text-mars-yellow text-xs font-bold uppercase rounded px-2">${typeof marsIcon === 'function' ? marsIcon('file-edit', 'w-4 h-4 shrink-0') : ''} Editar</button>
                        <button type="button" onclick="ui.deleteFlightTest('${this.escapeJsArg(fid)}')" aria-label="Eliminar ensayo" class="min-h-[44px] min-w-[44px] inline-flex items-center justify-center bg-slate-900 border border-mars-magenta/40 text-red-300 hover:bg-red-950/50 text-xs font-bold rounded px-2.5">${typeof marsIcon === 'function' ? marsIcon('trash', 'w-4 h-4 shrink-0') : ''}</button>
                       </div>`)
                : '';
            return `
            <div class="bg-slate-900/90 border ${isRecord ? 'border-mars-yellow shadow-[0_0_10px_rgba(250,204,21,0.15)]' : 'border-mars-border/70'} p-3 rounded space-y-2 text-xs">
                <div class="flex justify-between items-start gap-2">
                    <div class="min-w-0">
                        <div class="flex items-center gap-1.5 flex-wrap">
                            <span class="text-white font-bold uppercase break-words">${this.escapeHTML(f.bottle || 'Prototipo')}</span>
                            ${isRecord ? `<span class="px-1.5 py-0.5 text-[10px] font-black bg-mars-yellow text-black rounded uppercase inline-flex items-center gap-1">${typeof marsIcon === 'function' ? marsIcon('trophy', 'w-4 h-4 shrink-0') : ''}<span>RÉCORD</span></span>` : ''}
                            ${verBadgeHtml}
                        </div>
                        <span class="text-[11px] text-slate-400 font-mono block">${this.escapeHTML(f.date || '--')} · ${naVal}g / ${vinVal}ml (${this.escapeHTML(ratioTxt)})</span>
                    </div>
                    <span class="font-orbitron font-black text-mars-yellow text-sm shrink-0">E ${effVal.toFixed(2)}</span>
                </div>
                <div class="flex justify-between items-center text-[11px] font-mono border-t border-slate-800 pt-1.5">
                    <span class="text-mars-green font-bold">Altura: ${h_mm.toFixed(0)} mm</span>
                    <span class="text-mars-magenta">Coste: ${costVal.toFixed(2)} €v</span>
                </div>
                ${mobileVideoBtn ? `<div class="pt-1">${mobileVideoBtn}</div>` : ''}
                ${editDelMobile}
            </div>`;
        }).join('') || `<div class="terminal-border bg-slate-950 p-4 text-center border-dashed border-mars-yellow/40"><p class="text-xs text-mars-yellow font-bold uppercase mb-1 flex items-center justify-center gap-1.5">${typeof marsIcon === 'function' ? marsIcon('rocket', 'w-4 h-4 shrink-0') : ''}<span>Banco de Vuelos sin Ensayos</span></p><p class="text-[11px] text-slate-400 flex items-center justify-center gap-1">${!Boolean(state.user?.admin || (co.launchLicense && co.launchLicense.status === 'APROBADA')) ? `${typeof marsIcon === 'function' ? marsIcon('lock', 'w-3.5 h-3.5 shrink-0') : ''}<span>Necesitas el Permiso de Vuelo (AESA) aprobado para registrar vuelos.</span>` : (!Boolean(state.user?.admin || (state.calculateBomCost ? state.calculateBomCost(co) : 0) > 0) ? `${typeof marsIcon === 'function' ? marsIcon('wrench', 'w-3.5 h-3.5 shrink-0') : ''}<span>Marca primero las piezas de tu cohete en «2. Taller» para activar el Banco de Vuelos.</span>` : '<span>Pulsa el botón «+ REGISTRAR VUELO» para anotar el primer lanzamiento de tu prototipo.</span>')}</p></div>`;

        const activePhaseRaw = (typeof this.getCurrentPhaseKey === 'function') ? this.getCurrentPhaseKey() : 'II';
        const activeFlightPhase = (activePhaseRaw && activePhaseRaw !== 'ALL') ? String(activePhaseRaw).toUpperCase() : 'II';
        const flightQuota = (typeof gamification !== 'undefined' && gamification.getFlightQuotaForPhase) ? gamification.getFlightQuotaForPhase(activeFlightPhase) : null;
        const verifiedInPhaseCount = co.flightTests.filter(f => f && f.verified && String(f.phase || 'II').toUpperCase() === activeFlightPhase).length;
        const quotaChipHtml = flightQuota
            ? `<div class="mb-3 px-3 py-1.5 bg-slate-950 border border-cyan-500/30 rounded flex items-center justify-between gap-2 text-[11px] font-mono">
                <span class="text-cyan-300 inline-flex items-center gap-1">${typeof marsIcon === 'function' ? marsIcon('target', 'w-4 h-4 shrink-0') : ''}<span>Cupo oficial Liga · Fase ${this.escapeHTML(activeFlightPhase)}</span></span>
                <span class="font-bold text-white">${verifiedInPhaseCount} / ${flightQuota.max} verificados (mín. ${flightQuota.min})</span>
               </div>`
            : '';

        let ftHtml = sortedFlights.map(f => {
            const { h_mm, naVal, vinVal, costVal, effVal, ratioTxt } = getFlightMetrics(f);
            const isRecord = bestE > 0 && Math.abs(effVal - bestE) < 1e-6;
            const safeVideoUrl = this.sanitizeDriveUrl ? this.sanitizeDriveUrl(f.videoUrl) : '';
            const verPill = f.verified
                ? `<span class="ml-1 px-1.5 py-0.5 text-[11px] font-bold bg-emerald-950/70 border border-emerald-400 text-emerald-300 rounded uppercase inline-flex items-center gap-1">${typeof marsIcon === 'function' ? marsIcon('check-circle', 'w-4 h-4 shrink-0') : ''}<span>Oficial</span></span>`
                : (safeVideoUrl
                    ? `<span class="ml-1 px-1.5 py-0.5 text-[11px] font-mono bg-amber-950/60 border border-amber-500/40 text-amber-300 rounded inline-flex items-center gap-1">${typeof marsIcon === 'function' ? marsIcon('clock', 'w-4 h-4 shrink-0') : ''}<span>Pend. profe</span></span>`
                    : '<span class="ml-1 px-1.5 py-0.5 text-[11px] font-mono bg-slate-800 border border-slate-700 text-slate-400 rounded">Sin vídeo</span>');
            const fid = String(f.id || '');
            const isLockedVerified = Boolean(f.verified && !state.user?.admin);
            const videoCellHtml = safeVideoUrl
                ? `<div class="flex items-center gap-1.5">
                        <a href="${safeVideoUrl}" target="_blank" rel="noopener noreferrer" class="min-h-[44px] inline-flex items-center gap-1 px-2.5 py-1.5 bg-cyan-950/70 border border-mars-cyan/60 text-mars-cyan hover:bg-mars-cyan hover:text-black font-bold text-xs uppercase rounded transition-colors">${typeof marsIcon === 'function' ? marsIcon('video', 'w-4 h-4 shrink-0') : ''} Ver Vídeo E ↗</a>
                        ${(fid && canEditFlights && !isLockedVerified) ? `<button type="button" onclick="ui.modalAttachFlightVideo('${this.escapeJsArg(fid)}')" aria-label="Cambiar vídeo del ensayo" title="Cambiar enlace de vídeo en Drive" class="min-h-[44px] min-w-[44px] inline-flex items-center justify-center gap-1 bg-slate-900 border border-slate-700 text-slate-300 hover:border-mars-yellow hover:text-mars-yellow px-2 rounded transition-colors">${typeof marsIcon === 'function' ? marsIcon('video', 'w-4 h-4 shrink-0') + marsIcon('file-edit', 'w-4 h-4 shrink-0') : ''}</button>` : ''}
                   </div>`
                : ((fid && canEditFlights && !isLockedVerified) ? `<button type="button" onclick="ui.modalAttachFlightVideo('${this.escapeJsArg(fid)}')" class="min-h-[44px] inline-flex items-center gap-1 px-2.5 py-1.5 bg-slate-900 border border-slate-700 text-slate-300 hover:border-mars-cyan hover:text-mars-cyan font-bold text-xs uppercase rounded transition-colors">${typeof marsIcon === 'function' ? marsIcon('video', 'w-4 h-4 shrink-0') : ''} + Vídeo E</button>` : `<span class="text-slate-500 text-[11px]">${isLockedVerified ? 'Verificado' : 'Opcional'}</span>`);
            const actionsCellHtml = (fid && canEditFlights)
                ? (isLockedVerified
                    ? `<span class="inline-flex items-center gap-1 px-2 py-1 text-[10px] font-mono bg-emerald-950/50 border border-emerald-500/40 text-emerald-300 rounded">${typeof marsIcon === 'function' ? marsIcon('lock', 'w-4 h-4 shrink-0') : ''}<span>Inmutable</span></span>`
                    : `<div class="flex items-center gap-1">
                        <button type="button" onclick="ui.modalEditFlightTest('${this.escapeJsArg(fid)}')" title="Editar datos del ensayo" class="min-h-[44px] min-w-[44px] inline-flex items-center justify-center bg-slate-900 border border-slate-700 text-slate-200 hover:border-mars-yellow hover:text-mars-yellow text-xs rounded">${typeof marsIcon === 'function' ? marsIcon('file-edit', 'w-4 h-4 shrink-0') : ''}</button>
                        <button type="button" onclick="ui.deleteFlightTest('${this.escapeJsArg(fid)}')" title="Eliminar ensayo" class="min-h-[44px] min-w-[44px] inline-flex items-center justify-center bg-slate-900 border border-mars-magenta/40 text-red-300 hover:bg-red-950/60 text-xs rounded">${typeof marsIcon === 'function' ? marsIcon('trash', 'w-4 h-4 shrink-0') : ''}</button>
                       </div>`)
                : `<span class="text-slate-600">--</span>`;
            return `
            <tr class="border-b border-mars-border/40 hover:bg-slate-900/50 ${isRecord ? 'bg-mars-yellow/5' : ''}">
                <td class="py-2.5 text-slate-300 pr-3">${this.escapeHTML(f.date || '--')}</td>
                <td class="py-2.5 font-bold text-white pr-3">${this.escapeHTML(f.bottle || 'Prototipo')}${isRecord ? ` <span class="ml-1 px-1.5 py-0.5 text-[10px] font-black bg-mars-yellow text-black rounded uppercase inline-flex items-center gap-1">${typeof marsIcon === 'function' ? marsIcon('trophy', 'w-4 h-4 shrink-0') : ''}<span>RÉCORD</span></span>` : ''}${verPill}</td>
                <td class="py-2.5 text-mars-cyan pr-3">${naVal}g / ${vinVal}ml <span class="text-slate-400 text-[10px]">(${this.escapeHTML(ratioTxt)})</span></td>
                <td class="py-2.5 font-mono text-mars-magenta pr-3">${costVal.toFixed(2)}</td>
                <td class="py-2.5 font-mono text-mars-green font-bold text-sm sm:text-base pr-3">${h_mm.toFixed(0)}</td>
                <td class="py-2.5 font-orbitron font-mono tabular-nums text-mars-yellow font-black pr-3">${effVal.toFixed(2)}</td>
                <td class="py-2.5 pr-3">${videoCellHtml}</td>
                <td class="py-2.5">${actionsCellHtml}</td>
            </tr>`;
        }).join('') || `<tr><td colspan="8" class="p-4"><div class="terminal-border bg-slate-950 p-4 text-center border-dashed border-mars-yellow/40"><p class="text-xs text-mars-yellow font-bold uppercase mb-1 flex items-center justify-center gap-1.5">${typeof marsIcon === 'function' ? marsIcon('rocket', 'w-4 h-4 shrink-0') : ''}<span>Banco de Vuelos sin Ensayos</span></p><p class="text-[11px] text-slate-400 flex items-center justify-center gap-1">${!Boolean(state.user?.admin || (co.launchLicense && co.launchLicense.status === 'APROBADA')) ? `${typeof marsIcon === 'function' ? marsIcon('lock', 'w-3.5 h-3.5 shrink-0') : ''}<span>Necesitas el Permiso de Vuelo (AESA) aprobado para registrar vuelos.</span>` : (!Boolean(state.user?.admin || (state.calculateBomCost ? state.calculateBomCost(co) : 0) > 0) ? `${typeof marsIcon === 'function' ? marsIcon('wrench', 'w-3.5 h-3.5 shrink-0') : ''}<span>Marca primero las piezas de tu cohete en «2. Taller» para activar el Banco de Vuelos.</span>` : '<span>Pulsa el botón «+ REGISTRAR VUELO» para anotar el primer lanzamiento de tu prototipo.</span>')}</p></div></td></tr>`;

        // --- Contadores de Órdenes I+D (Técnico) ---
        const techOrders = co.orders || [];
        const techPendingCount = techOrders.filter(o => o.type !== 'MARKETING' && (o.status === 'PENDIENTE_FINANZAS' || o.status === 'APROBADO_FINANZAS' || o.status === 'PENDIENTE_DOCENTE' || o.status === 'APROBADO_DOCENTE')).length;
        const currentBomCost = state.calculateBomCost ? state.calculateBomCost(co) : 0;
        const canFlyNow = Boolean(state.user?.admin || (co.launchLicense && co.launchLicense.status === 'APROBADA'));
        const hasBomMounted = Boolean(state.user?.admin || currentBomCost > 0);
        const verifiedCountTotal = flightQuota ? verifiedInPhaseCount : co.flightTests.filter(f => f && f.verified).length;
        const verifiedCounterLabel = flightQuota ? `${verifiedCountTotal} / ${flightQuota.max}` : `${verifiedCountTotal}`;

        const aesaBannerHtml = (() => {
            const license = co.launchLicense;
            const isLicenseApproved = Boolean(state.user?.admin || (license && license.status === 'APROBADA'));
            const prelimDoc = co.deliverables?.preliminaryReport;
            const isPrelimDelivered = Boolean(prelimDoc && ((prelimDoc.status === 'DELIVERED_TO_TEACHER' && prelimDoc.driveUrl) || (typeof prelimDoc === 'string' && prelimDoc.length > 0)));
            const isPrelimAtCeo = Boolean(prelimDoc && prelimDoc.status === 'SUBMITTED_TO_CEO');
            let aesaStepIdx = 0;
            if (license && license.status === 'PENDIENTE_DOCENTE') aesaStepIdx = 3;
            else if (license && license.status === 'DENEGADA') aesaStepIdx = 2;
            else if (isPrelimDelivered) aesaStepIdx = 2;
            else if (isPrelimAtCeo) aesaStepIdx = 1;
            const aesaTracker = (!isLicenseApproved && this.renderWorkflowTracker)
                ? this.renderWorkflowTracker(['Preliminar I+D', 'Visado CEO', 'AESA (50 €v)', 'Coordinación'], aesaStepIdx)
                : '';

            const utilBtnsHtml = `
                <div class="flex flex-wrap items-center gap-2">
                    <button type="button" onclick="ui.navigate('orders')" class="min-h-[44px] px-3 py-1.5 bg-slate-900 border border-slate-700 text-slate-200 hover:border-mars-cyan hover:text-mars-cyan text-xs font-bold rounded transition-colors whitespace-nowrap inline-flex items-center gap-1.5">
                        ${typeof marsIcon === 'function' ? marsIcon('package', 'w-4 h-4 shrink-0') : ''}<span>Pedidos (${techPendingCount})</span>
                    </button>
                </div>`;

            if (isLicenseApproved) {
                const safeLicUrl = (license?.driveUrl && (!this.sanitizeDriveUrl || this.sanitizeDriveUrl(license.driveUrl)))
                    ? (this.sanitizeDriveUrl ? this.sanitizeDriveUrl(license.driveUrl) : encodeURI(license.driveUrl).replace(/"/g, '&quot;'))
                    : '';
                return `
                    <div class="bg-mars-card border border-mars-border rounded-lg px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs">
                        <div class="flex flex-wrap items-center gap-2">
                            <span class="text-emerald-400 font-bold uppercase inline-flex items-center gap-1">${typeof marsIcon === 'function' ? marsIcon('check-circle', 'w-4 h-4 shrink-0') : ''}<span>Licencia AESA activa</span></span>
                            ${(license && license.status === 'APROBADA') ? `<button type="button" onclick="ui.exportAesaLicensePDF('${this.escapeJsArg(state.user?.coId || '')}')" class="min-h-[44px] inline-flex items-center justify-center gap-1 px-3 py-1.5 bg-emerald-400 hover:bg-white text-black font-black uppercase text-xs rounded transition-colors">${typeof marsIcon === 'function' ? marsIcon('file-text', 'w-4 h-4 shrink-0') : ''} PDF</button>` : ''}
                            ${safeLicUrl ? `<a href="${safeLicUrl}" target="_blank" rel="noopener noreferrer" class="min-h-[44px] inline-flex items-center px-2.5 py-1.5 text-emerald-300 underline font-mono text-xs">Expediente ↗</a>` : ''}
                        </div>
                        ${utilBtnsHtml}
                    </div>`;
            }
            if (license && license.status === 'PENDIENTE_DOCENTE') {
                return `
                    <div class="bg-amber-950/60 border border-amber-500 rounded-lg p-3.5 text-xs space-y-2.5">
                        <div class="flex flex-wrap items-center justify-between gap-2">
                            <span class="text-amber-400 font-bold uppercase inline-flex items-center gap-1">${typeof marsIcon === 'function' ? marsIcon('clock', 'w-4 h-4 shrink-0') : ''}<span>Turno del profesorado · Permiso de Vuelo (AESA)</span></span>
                            ${utilBtnsHtml}
                        </div>
                        ${aesaTracker}
                        <p class="text-slate-200 font-sans">El CEO ya tramitó el Permiso de Vuelo AESA (${Number(license.feePaid || 50)} €v). Los vuelos se abrirán cuando el profesorado valide el expediente. Mientras tanto puedes preparar piezas en <strong>Taller</strong> o vender sobras en <strong>2.ª mano</strong>.</p>
                    </div>`;
            }
            if (license && license.status === 'DENEGADA') {
                const resubFee = (typeof LAUNCH_LICENSE_RESUBMISSION_FEE !== 'undefined') ? LAUNCH_LICENSE_RESUBMISSION_FEE : 10;
                const hasReportUrl = Boolean(license.rejectReportUrl && typeof GOOGLE_DRIVE_REGEX !== 'undefined' && GOOGLE_DRIVE_REGEX.test(license.rejectReportUrl));
                const safeRepUrl = hasReportUrl
                    ? (this.sanitizeDriveUrl ? this.sanitizeDriveUrl(license.rejectReportUrl) : encodeURI(license.rejectReportUrl).replace(/"/g, '&quot;'))
                    : '';
                return `
                    <div class="bg-red-950/70 border border-red-500 rounded-lg p-3.5 text-xs space-y-2.5">
                        <div class="flex flex-wrap items-center justify-between gap-2">
                            <span class="text-red-400 font-bold uppercase inline-flex items-center gap-1">${typeof marsIcon === 'function' ? marsIcon('x-circle', 'w-4 h-4 shrink-0') : ''}<span>Permiso de Vuelo (AESA) denegado</span></span>
                            ${utilBtnsHtml}
                        </div>
                        ${aesaTracker}
                        <p class="text-slate-200 font-sans">Motivo: <em>"${this.escapeHTML(license.rejectReason || 'Incumplimiento de protocolos técnicos o de seguridad.')}"</em></p>
                        <p class="text-slate-300 text-xs font-sans">Corrige lo indicado y pide al <strong>CEO</strong> que reenvíe la solicitud en la Sala de Mando (tasa: ${resubFee} €v).</p>
                        ${safeRepUrl ? `<div><a href="${safeRepUrl}" target="_blank" rel="noopener noreferrer" class="min-h-[44px] inline-flex items-center gap-1 px-3 py-1.5 text-xs bg-red-900/50 text-red-100 border border-red-400/60 rounded font-mono hover:bg-red-800/70 transition-colors">${typeof marsIcon === 'function' ? marsIcon('file-text', 'w-4 h-4 shrink-0') : ''} Ver Informe Docente ↗</a></div>` : ''}
                        <details class="bg-black/60 border border-red-500/30 p-2.5 rounded">
                            <summary class="min-h-[44px] flex items-center gap-2 cursor-pointer text-amber-300 font-mono font-bold text-xs select-none">${typeof marsIcon === 'function' ? marsIcon('handshake', 'w-4 h-4 shrink-0') : ''} ¿Compañero ausente o atascado?</summary>
                            <div class="mt-2 pt-2 border-t border-slate-800 text-xs text-slate-300 space-y-2 font-sans">
                                <p>• Si el CEO ha faltado hoy y no puede reenviar el permiso, avisa al profesorado de forma confidencial.</p>
                                <button type="button" onclick="ui.modalReportInactivity()" class="min-h-[44px] inline-flex items-center justify-center gap-1 px-3 py-1.5 bg-red-950/70 border border-red-500/50 text-red-200 hover:bg-red-800 text-xs font-bold uppercase rounded">${typeof marsIcon === 'function' ? marsIcon('shield-alert', 'w-4 h-4 shrink-0') : ''} Avisar al profesor</button>
                            </div>
                        </details>
                    </div>`;
            }
            return `
                <div class="bg-red-950/60 border border-red-500 rounded-lg p-3.5 text-xs space-y-2.5">
                    <div class="flex flex-wrap items-center justify-between gap-2">
                        <span class="text-red-400 font-bold uppercase inline-flex items-center gap-1">${typeof marsIcon === 'function' ? marsIcon('lock', 'w-4 h-4 shrink-0') : ''}<span>Banco bloqueado · Requiere Licencia AESA</span></span>
                        ${utilBtnsHtml}
                    </div>
                    ${aesaTracker}
                    <p class="text-slate-200">
                        ${isPrelimDelivered
                            ? 'Informe Técnico Preliminar entregado. El <strong>CEO</strong> debe tramitar la <strong>Licencia AESA (50 €v)</strong> en la Sala de Mando.'
                            : (isPrelimAtCeo
                                ? 'Tu <strong>Informe Técnico Preliminar</strong> está pendiente de visado en la Sala de Mando del <strong>CEO</strong>.'
                                : 'Primero sube el <strong>Informe Técnico Preliminar (FYQ)</strong> en <em>Entregables &amp; Dossier</em>; después el CEO tramitará la Licencia AESA (50 €v).')}
                    </p>
                    ${(!isPrelimDelivered && !isPrelimAtCeo) ? `
                        <button type="button" onclick="ui.roleDeliverablesScope='MY_ROLE'; ui.navigate('role_deliverables', { section: 'deliverables' })" class="min-h-[44px] inline-flex items-center justify-center gap-1 bg-mars-cyan text-black font-black uppercase text-xs px-4 py-2 hover:bg-white transition-all rounded">${typeof marsIcon === 'function' ? marsIcon('upload', 'w-4 h-4 shrink-0') : ''} Subir Informe Preliminar ➔</button>
                    ` : `
                        <details class="bg-black/60 border border-red-500/30 p-2.5 rounded">
                            <summary class="min-h-[44px] flex items-center gap-2 cursor-pointer text-amber-300 font-mono font-bold text-xs select-none">${typeof marsIcon === 'function' ? marsIcon('handshake', 'w-4 h-4 shrink-0') : ''} ¿El CEO ha faltado hoy? Qué puedes adelantar</summary>
                            <div class="mt-2 pt-2 border-t border-slate-800 text-xs text-slate-300 space-y-2">
                                <p>• Prepara o revisa tus piezas en <strong>Taller</strong> o vende sobrantes en <strong>2.ª mano</strong>.</p>
                                <p>• Avanza tu siguiente entrega en Google Docs o registra usos de IA.</p>
                                <button type="button" onclick="ui.modalReportInactivity()" class="min-h-[44px] inline-flex items-center justify-center gap-1 px-3 py-1.5 bg-red-950/70 border border-red-500/50 text-red-200 hover:bg-red-800 text-xs font-bold uppercase rounded">${typeof marsIcon === 'function' ? marsIcon('lock', 'w-4 h-4 shrink-0') : ''} Buzón Confidencial al Profesorado ➔</button>
                            </div>
                        </details>
                    `}
                </div>`;
        })();

        const bomMissingBannerHtml = (canFlyNow && !hasBomMounted)
            ? `<div class="bg-red-950/40 border border-mars-magenta/60 p-3 rounded-lg flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs">
                <span class="text-red-300 inline-flex items-center gap-1">${typeof marsIcon === 'function' ? marsIcon('wrench', 'w-4 h-4 shrink-0') : ''}<span><strong>Monta tu cohete antes de volar:</strong> Elige tus piezas en Taller para fijar el coste base del prototipo.</span></span>
                <button type="button" onclick="ui.navigate('tech_workshop', { workshopTab: 'pieces' })" class="min-h-[44px] inline-flex items-center justify-center gap-1 px-3.5 py-2 bg-mars-cyan text-black font-black uppercase text-xs rounded hover:bg-white transition-colors shrink-0">${typeof marsIcon === 'function' ? marsIcon('wrench', 'w-4 h-4 shrink-0') : ''} Ir a Taller ➔</button>
               </div>`
            : '';

        const primaryFlightBtnHtml = canEditFlights
            ? (canFlyNow
                ? (hasBomMounted
                    ? `<button type="button" onclick="ui.modalNewFlightTest()" class="w-full min-h-[44px] py-3 px-4 rounded-lg bg-mars-cyan hover:bg-white text-black font-black text-sm uppercase tracking-wider shadow-[0_0_12px_rgba(0,240,255,0.35)] transition-colors">+ REGISTRAR VUELO</button>`
                    : `<button type="button" onclick="ui.navigate('tech_workshop', { workshopTab: 'pieces' })" class="w-full min-h-[44px] inline-flex items-center justify-center gap-1 py-3 px-4 rounded-lg bg-slate-800 border border-amber-500/50 text-amber-300 hover:bg-amber-950/40 font-black text-xs sm:text-sm uppercase tracking-wider transition-colors">${typeof marsIcon === 'function' ? marsIcon('lock', 'w-4 h-4 shrink-0') : ''} Monta tu cohete primero en Taller</button>`)
                : (() => {
                    const pDoc = co.deliverables?.preliminaryReport;
                    const pDone = Boolean(pDoc && ((pDoc.status === 'DELIVERED_TO_TEACHER' && pDoc.driveUrl) || (typeof pDoc === 'string' && pDoc.length > 0)));
                    const pAtCeo = Boolean(pDoc && pDoc.status === 'SUBMITTED_TO_CEO');
                    if (!pDone && !pAtCeo) {
                        return `<button type="button" onclick="ui.roleDeliverablesScope='MY_ROLE'; ui.navigate('role_deliverables', { section: 'deliverables' })" class="w-full min-h-[44px] inline-flex items-center justify-center gap-1 py-3 px-4 rounded-lg bg-slate-800 border border-mars-cyan/60 text-mars-cyan hover:bg-mars-cyan hover:text-black font-black text-xs sm:text-sm uppercase tracking-wider transition-colors">${typeof marsIcon === 'function' ? marsIcon('lock', 'w-4 h-4 shrink-0') : ''} Sube primero el Informe Preliminar en Entregables ➔</button>`;
                    }
                    return `<button type="button" onclick="ui.notify('⛔ Banco bloqueado: Requiere Permiso de Vuelo (AESA) tramitado por el CEO y aprobado por Coordinación.', 'error')" class="w-full min-h-[44px] inline-flex items-center justify-center gap-1 py-3 px-4 rounded-lg bg-slate-800 border border-slate-700 text-slate-400 font-black text-xs sm:text-sm uppercase tracking-wider cursor-not-allowed">${typeof marsIcon === 'function' ? marsIcon('lock', 'w-4 h-4 shrink-0') : ''} Vuelos bloqueados (requiere Permiso de Vuelo AESA)</button>`;
                })())
            : `<div class="bg-slate-950 border border-slate-800 px-3 py-2.5 rounded-lg text-xs font-sans text-slate-300 flex items-center gap-1">${typeof marsIcon === 'function' ? marsIcon('lock', 'w-4 h-4 shrink-0') : ''}<span>Solo el Dpto. Técnico (o su Auxiliar vinculado) puede registrar vuelos.</span></div>`;

        wrapper.innerHTML = `
        <div class="space-y-4">
            <div class="flex flex-wrap items-center justify-between gap-2">
                <div>
                    <h2 class="font-orbitron text-mars-yellow text-base sm:text-lg uppercase tracking-tighter">Banco de Vuelos · Fase ${this.escapeHTML(activeFlightPhase)}</h2>
                    <p class="text-xs text-slate-300 font-sans">La eficiencia <strong class="text-mars-cyan">E = Altura / Coste</strong> se calcula automáticamente al guardar.</p>
                </div>
            </div>

            ${aesaBannerHtml}
            ${bomMissingBannerHtml}
            ${(canFlyNow && hasBomMounted) ? primaryFlightBtnHtml : ''}

            <div class="grid grid-cols-3 gap-2 sm:gap-2.5 text-center">
                <div class="terminal-border bg-mars-card p-2 sm:p-3 rounded-lg min-w-0">
                    <span class="text-[10px] sm:text-xs font-mono text-slate-400 uppercase inline-flex flex-col sm:flex-row items-center justify-center gap-1">${typeof marsIcon === 'function' ? marsIcon('trophy', 'w-4 h-4 shrink-0') : ''}<span>Mejor E</span></span>
                    <span class="font-orbitron font-black text-base sm:text-xl text-mars-yellow tabular-nums block">${co.flightTests.length > 0 ? bestE.toFixed(2) : '--'}</span>
                </div>
                <div class="terminal-border bg-mars-card p-2 sm:p-3 rounded-lg min-w-0">
                    <span class="text-[10px] sm:text-xs font-mono text-slate-400 uppercase inline-flex flex-col sm:flex-row items-center justify-center gap-1">${typeof marsIcon === 'function' ? marsIcon('rocket', 'w-4 h-4 shrink-0') : ''}<span>Altura Récord</span></span>
                    <span class="font-orbitron font-black text-base sm:text-xl text-mars-green tabular-nums block">${co.flightTests.length > 0 ? `${maxHeightMm.toFixed(0)} mm` : '--'}</span>
                </div>
                <div class="terminal-border bg-mars-card p-2 sm:p-3 rounded-lg min-w-0">
                    <span class="text-[10px] sm:text-xs font-mono text-slate-400 uppercase inline-flex flex-col sm:flex-row items-center justify-center gap-1">${typeof marsIcon === 'function' ? marsIcon('target', 'w-4 h-4 shrink-0') : ''}<span>Verificados</span></span>
                    <span class="font-orbitron font-black text-base sm:text-xl text-mars-cyan tabular-nums block">${verifiedCounterLabel}</span>
                </div>
            </div>

            ${!(canFlyNow && hasBomMounted) ? primaryFlightBtnHtml : ''}

            <div class="terminal-border bg-mars-card p-4 sm:p-5 border-t-4 border-t-mars-yellow space-y-3">
                <div class="flex flex-wrap items-center justify-between gap-2">
                    <div class="flex items-center gap-2 flex-wrap">
                        <h3 class="font-orbitron text-white text-sm uppercase tracking-tight">Diario de Vuelos (${co.flightTests.length})</h3>
                        ${flightQuota ? `<span class="text-xs font-mono text-cyan-300">· Cupo Fase ${this.escapeHTML(activeFlightPhase)}: mín. ${flightQuota.min} / máx. ${flightQuota.max}</span>` : ''}
                    </div>
                    ${co.flightTests.length > 1 ? `
                    <div class="inline-flex rounded border border-slate-700 overflow-hidden text-xs font-mono">
                        <button type="button" onclick="ui.flightSortMode='recent'; ui.render()" class="min-h-[44px] inline-flex items-center justify-center gap-1 px-3 py-1.5 font-bold ${sortMode === 'recent' ? 'bg-mars-cyan text-black' : 'bg-slate-900 text-slate-300 hover:text-white'}">${typeof marsIcon === 'function' ? marsIcon('calendar', 'w-4 h-4 shrink-0') : ''} Recientes</button>
                        <button type="button" onclick="ui.flightSortMode='best_e'; ui.render()" class="min-h-[44px] inline-flex items-center justify-center gap-1 px-3 py-1.5 font-bold ${sortMode === 'best_e' ? 'bg-mars-yellow text-black' : 'bg-slate-900 text-slate-300 hover:text-white'}">${typeof marsIcon === 'function' ? marsIcon('trophy', 'w-4 h-4 shrink-0') : ''} Mejor E</button>
                    </div>` : ''}
                </div>

                <div class="sm:hidden space-y-2.5">
                    ${flightCardsMobileHtml}
                </div>
                <p class="hidden sm:block lg:hidden text-xs font-mono text-slate-400">↔ Desliza horizontalmente para ver todas las columnas</p>
                <div class="hidden sm:block overflow-x-auto w-full max-h-[460px] overflow-y-auto">
                    <table class="w-full text-left text-xs whitespace-nowrap min-w-max border-separate border-spacing-0">
                        <thead class="text-slate-300 uppercase sticky top-0 z-10 bg-mars-card">
                            <tr><th class="py-2 pr-3 sticky top-0 bg-mars-card border-b border-mars-border">Fecha</th><th class="pr-3 sticky top-0 bg-mars-card border-b border-mars-border">Fuselaje</th><th class="pr-3 sticky top-0 bg-mars-card border-b border-mars-border">Mezcla (g / ml)</th><th class="pr-3 sticky top-0 bg-mars-card border-b border-mars-border">Coste (€v)</th><th class="pr-3 sticky top-0 bg-mars-card border-b border-mars-border">H (mm)</th><th class="pr-3 text-mars-yellow sticky top-0 bg-mars-card border-b border-mars-border">E = H/C</th><th class="pr-3 sticky top-0 bg-mars-card border-b border-mars-border">Vídeo Cálculo E</th><th class="sticky top-0 bg-mars-card border-b border-mars-border">Acciones</th></tr>
                        </thead>
                        <tbody>${ftHtml}</tbody>
                    </table>
                </div>
            </div>
        </div>`;
        el.appendChild(wrapper);
    },

    renderSpecialItemsPanelHtml(co) {
        if (!co || !state.user) return '';
        const isBankrupt = Boolean(this.isCompanyBankrupt && this.isCompanyBankrupt(co));
        const canEditSpecial = this.getEffectiveRole(co) === 'TECNICO' || Boolean(state.user?.admin);
        const myHistoryCustom = Array.isArray(co.specialItemRequests) ? co.specialItemRequests : [];
        const legacyCustom = (state.data.pendingCustom || []).filter(p => p && p.company === state.user.coId && !myHistoryCustom.some(m => m.id === p.id));
        const allMyCustom = [...myHistoryCustom, ...legacyCustom.map(p => ({ ...p, status: 'PENDIENTE_COORDINACION' }))];

        const specialItemsListHtml = allMyCustom.length === 0
            ? `<div class="p-5 bg-slate-900/50 border border-slate-800 text-center rounded"><span class="text-xs font-mono uppercase text-slate-400 italic">No hay solicitudes de material especial registradas. Si tu diseño requiere componentes fuera de catálogo, pulsa [+ Solicitar Material I+D].</span></div>`
            : `<div class="space-y-3">
                ${allMyCustom.map(item => {
                    let stBadge = `<span class="px-2 py-0.5 text-xs font-black uppercase bg-amber-950/40 border border-amber-500 text-amber-400 inline-flex items-center gap-1">${typeof marsDot === 'function' ? marsDot('yellow') : ''}<span>PENDIENTE VISADO CEO</span></span>`;
                    let approvedItemsHtml = '';
                    const appItems = Array.isArray(item.approvedItems) ? item.approvedItems : [];
                    if (item.status === 'PENDIENTE_COORDINACION' || item.status === 'PENDIENTE') {
                        stBadge = `<span class="px-2 py-0.5 text-xs font-black uppercase bg-cyan-950/40 border border-cyan-500 text-cyan-400 inline-flex items-center gap-1">${typeof marsDot === 'function' ? marsDot('amber') : ''}<span>EN EVALUACIÓN COORDINACIÓN</span></span>`;
                    } else if (item.status === 'DEVUELTO_CEO' || item.status === 'RECHAZADO_CEO') {
                        stBadge = '<span class="px-2 py-0.5 text-xs font-black uppercase bg-red-950/40 border border-mars-magenta/60 text-red-300">↩ DEVUELTO POR CEO</span>';
                    } else if (item.status === 'APROBADA') {
                        if (appItems.length > 1) {
                            stBadge = `<span class="px-2 py-0.5 text-xs font-black uppercase bg-emerald-950/40 border border-emerald-500 text-emerald-400 inline-flex items-center gap-1">${typeof marsDot === 'function' ? marsDot('green') : ''}<span>APROBADA (${appItems.length} piezas)</span></span>`;
                            approvedItemsHtml = `<ul class="mt-2 space-y-1 bg-black/50 border border-emerald-500/30 rounded p-2.5 text-xs text-slate-200 font-sans">${appItems.map(it => `<li class="flex flex-wrap items-center justify-between gap-x-2 gap-y-0.5 border-b border-slate-800/70 last:border-b-0 pb-1 last:pb-0"><span class="font-bold text-white break-words">${this.escapeHTML(String(it.name || '').replace(/^\[ESP\]\s*/i, '') || 'Componente I+D')}</span><span class="font-mono text-mars-green"><span class="whitespace-nowrap">${Number(it.price || 0).toFixed(2)} €v / ${this.escapeHTML(it.unit || 'Especial')}</span> <span class="text-slate-400 break-words">· ${this.escapeHTML(it.category || 'Externo')} · ${this.escapeHTML(it.origin || 'I+D Local')}</span></span></li>`).join('')}</ul>`;
                        } else {
                            const singlePrice = appItems.length === 1 ? appItems[0].price : item.price;
                            stBadge = `<span class="px-2 py-0.5 text-xs font-black uppercase bg-emerald-950/40 border border-emerald-500 text-emerald-400 inline-flex items-center gap-1">${typeof marsDot === 'function' ? marsDot('green') : ''}<span>APROBADA (${singlePrice !== undefined && singlePrice !== null ? Number(singlePrice).toFixed(2) + ' €v' : 'En Catálogo'})</span></span>`;
                        }
                    } else if (item.status === 'DENEGADA') {
                        stBadge = `<span class="px-2 py-0.5 text-xs font-black uppercase bg-red-950/40 border border-red-500 text-red-400 inline-flex items-center gap-1">${typeof marsDot === 'function' ? marsDot('red') : ''}<span>DENEGADA</span></span>`;
                    }

                    return `
                    <div class="bg-slate-900 border border-slate-800 p-3.5 rounded flex flex-col gap-3">
                        <div class="min-w-0">
                            <div class="flex items-center gap-2 mb-1 flex-wrap">
                                ${stBadge}
                                <span class="text-xs text-slate-400 font-mono">${this.escapeHTML(item.date || '--')}</span>
                            </div>
                            <h4 class="text-white font-bold text-xs sm:text-sm uppercase leading-snug">${this.escapeHTML(item.name || 'Componente Especial I+D')}</h4>
                            ${approvedItemsHtml}
                            ${item.returnReason ? `<p class="text-xs text-red-300 font-mono mt-1"><strong>Observación CEO:</strong> ${this.escapeHTML(item.returnReason)}</p>` : ''}
                            ${item.denialReason && item.status === 'DENEGADA' ? `<div class="mt-2 p-2.5 bg-red-950/50 border border-red-500/60 rounded text-xs text-red-200 font-sans leading-relaxed break-words"><strong class="text-red-300 uppercase font-mono text-[11px] block mb-0.5">Motivo de Coordinación:</strong>${this.escapeHTML(item.denialReason)}</div>` : ''}
                            <div class="mt-2 flex flex-wrap items-center gap-2">
                                ${(item.driveUrl && (!this.sanitizeDriveUrl || this.sanitizeDriveUrl(item.driveUrl))) ? `
                                    <a href="${this.sanitizeDriveUrl ? this.sanitizeDriveUrl(item.driveUrl) : encodeURI(item.driveUrl).replace(/"/g, '&quot;')}" target="_blank" rel="noopener noreferrer" class="min-h-[44px] inline-flex items-center gap-1.5 px-3 py-1.5 text-xs bg-cyan-950/40 text-cyan-300 border border-cyan-500/30 rounded font-mono hover:bg-cyan-900/50 transition-colors">
                                        ${typeof marsIcon === 'function' ? marsIcon('file-text', 'w-3.5 h-3.5 shrink-0') : ''}<span>Abrir Mi Solicitud en Docs ↗</span>
                                    </a>
                                ` : ''}
                                ${(item.responseDriveUrl && (item.status === 'DENEGADA' || item.status === 'DEVUELTO_CEO' || item.status === 'RECHAZADO_CEO') && (!this.sanitizeDriveUrl || this.sanitizeDriveUrl(item.responseDriveUrl))) ? `
                                    <a href="${this.sanitizeDriveUrl ? this.sanitizeDriveUrl(item.responseDriveUrl) : encodeURI(item.responseDriveUrl).replace(/"/g, '&quot;')}" target="_blank" rel="noopener noreferrer" class="min-h-[44px] inline-flex items-center gap-1.5 px-3 py-1.5 text-xs bg-red-950/50 text-red-200 border border-red-400 rounded font-mono hover:bg-red-900/60 transition-colors font-bold">
                                        ${typeof marsIcon === 'function' ? marsIcon('file-text', 'w-3.5 h-3.5 shrink-0') : ''}<span>Ver Dictamen / Respuesta de Coordinación ↗</span>
                                    </a>
                                ` : ''}
                            </div>
                        </div>
                        ${(item.status === 'APROBADA' && canEditSpecial) ? `
                            <div class="w-full pt-2 border-t border-slate-800">
                                <button type="button" onclick="ui.goToApprovedSpecialInCatalog()" class="min-h-[44px] inline-flex items-center justify-center gap-1 w-full sm:w-auto px-4 py-2 bg-emerald-500 text-black font-black uppercase text-xs hover:bg-white rounded transition-colors">${typeof marsIcon === 'function' ? marsIcon('shopping-cart', 'w-4 h-4 shrink-0') : ''} Ver en el Catálogo (I+D) ➔</button>
                            </div>
                        ` : ''}
                        ${(item.status === 'DEVUELTO_CEO' || item.status === 'RECHAZADO_CEO') && canEditSpecial ? `
                            <div class="w-full pt-2 border-t border-slate-800">
                                <button type="button" onclick="ui.modalResubmitSpecialItem('${this.escapeJsArg(item.id)}')" class="min-h-[44px] inline-flex items-center justify-center gap-1 w-full bg-mars-yellow text-black font-black uppercase text-xs px-4 py-2 hover:bg-white transition-all">[ ${typeof marsIcon === 'function' ? marsIcon('file-edit', 'w-4 h-4 shrink-0') : ''} Subsanar y Reenviar ]</button>
                            </div>
                        ` : ''}
                    </div>`;
                }).join('')}
            </div>`;

        return `
        <div id="tech-special-items-panel" class="terminal-border bg-mars-card p-5 sm:p-6 border-t-4 border-t-mars-cyan shadow-sm">
            <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-mars-border pb-3 mb-4">
                <div class="min-w-0">
                    <div class="flex items-center gap-2 mb-1 flex-wrap">
                        <span class="px-2 py-0.5 text-xs font-black uppercase bg-cyan-950/60 border border-mars-cyan/60 text-mars-cyan">I+D ESPECIAL // FUERA DE CATÁLOGO</span>
                        <span class="text-xs text-slate-400 font-mono">TÉCNICO ➔ CEO ➔ COORDINACIÓN</span>
                    </div>
                    <h3 class="font-orbitron text-mars-cyan text-sm sm:text-base uppercase tracking-tight font-black flex items-center gap-1.5">
                        ${typeof marsIcon === 'function' ? marsIcon('radio', 'w-4 h-4 shrink-0') : ''}<span>Solicitudes de Material Especial I+D</span>
                    </h3>
                    <p class="text-xs text-slate-300 mt-0.5 leading-relaxed">
                        Solicita al claustro piezas o reactivos especiales no listados en catálogo con memoria oficial en Drive.
                    </p>
                </div>
                ${canEditSpecial ? (isBankrupt ? `
                    <button type="button" onclick="ui.notifyBankruptcyLock()" class="min-h-[44px] shrink-0 bg-slate-800 border border-red-500/40 text-slate-400 font-black px-4 py-2 text-xs uppercase cursor-not-allowed whitespace-nowrap text-center inline-flex items-center justify-center gap-1.5">
                        ${typeof marsIcon === 'function' ? marsIcon('lock', 'w-4 h-4 shrink-0') : ''}<span>I+D Bloqueado (Saldo ≤ 0 €v)</span>
                    </button>
                ` : `
                    <button type="button" onclick="ui.modalSpecialItem()" class="min-h-[44px] shrink-0 bg-mars-cyan text-black font-black px-4 py-2 text-xs uppercase hover:bg-white transition-all whitespace-nowrap text-center">
                        + Solicitar Material I+D
                    </button>
                `) : ''}
            </div>
            ${specialItemsListHtml}
        </div>`;
    },

    viewTechWorkshop(el) {
        if (!el || !state.user) return;
        const co = state.data.companies[state.user.coId];
        if (!co) return auth.logout();
        
        co.bom = co.bom || [];
        co.orders = co.orders || [];
        
        const canEditWorkshop = this.getEffectiveRole(co) === 'TECNICO' || Boolean(state.user?.isCoordinator || String(state.user?.role || '').toUpperCase().startsWith('COORD'));
        const canStudentTradeB2B = Boolean(!state.user?.admin && this.getEffectiveRole(co) === 'TECNICO');
        const wrapper = document.createElement('div');

        let executedItems = [];
        const getLineAmount = (it) => {
            if (!it) return 0;
            const hasLt = it.lineTotal !== undefined && it.lineTotal !== null && it.lineTotal !== '' && Number.isFinite(Number(it.lineTotal));
            return hasLt ? Number(it.lineTotal) : ((Number(it.price) || 0) * (Number(it.qty) || 1));
        };
        co.orders.filter(o => o && (o.status === 'EJECUTADO' || o.status === 'PARCIAL_EJECUTADO' || ((o.status === 'APROBADO_FINANZAS' || o.status === 'APROBADO_DOCENTE') && o.partialExecuted))).forEach(o => {
            (o.items || []).forEach((item, idx) => {
                if (o.status === 'EJECUTADO' || (item && item.executed === true)) {
                    executedItems.push({ ...item, orderId: o.id, itemIdx: idx, itemKey: `${o.id}-${idx}` });
                }
            });
        });

        let stockCount = 0;
        let bomCount = 0;
        let b2bCount = 0;
        executedItems.forEach(item => {
            const isSold = item.b2bStatus === 'VENDIDO';
            const isListed = item.b2bStatus === 'EN_VENTA';
            const isInCustoms = item.b2bStatus === 'EN_ADUANA';
            const isPendingFin = item.b2bStatus === 'PENDIENTE_FINANZAS';
            const isRejectedFin = item.b2bStatus === 'RECHAZADO_FINANZAS';
            const isB2BItem = isSold || isListed || isInCustoms || isPendingFin || isRejectedFin;
            const isChecked = !isB2BItem && co.bom.includes(item.itemKey);
            if (isB2BItem) b2bCount++;
            else if (isChecked) bomCount++;
            else stockCount++;
        });

        const inTransitOrders = (co.orders || []).filter(o => o.type !== 'MARKETING' && (o.status === 'PENDIENTE_FINANZAS' || o.status === 'APROBADO_FINANZAS' || o.status === 'PENDIENTE_DOCENTE' || o.status === 'APROBADO_DOCENTE'));
        let bomTotal = 0;
        let bomHtml = '';

        const tIco = (name, cls = 'w-4 h-4') => (typeof marsIcon === 'function' ? marsIcon(name, cls) : '');
        const transitBannerHtml = inTransitOrders.length > 0 ? `
        <div class="bg-cyan-950/30 border border-cyan-500/40 p-3 rounded mb-3 space-y-1.5 text-xs">
            <div class="flex justify-between items-center gap-2 flex-wrap">
                <span class="inline-flex items-center gap-1 font-bold text-mars-cyan uppercase">${tIco('truck', 'w-4 h-4')}<span>Órdenes en tránsito hacia Taller (${inTransitOrders.length})</span></span>
                <button type="button" onclick="ui.navigate('orders')" class="min-h-[44px] px-3 py-1 bg-slate-900 border border-cyan-500/50 text-cyan-300 hover:bg-cyan-900/50 font-mono text-xs uppercase rounded">Ver detalle ↗</button>
            </div>
            <div class="space-y-1 font-mono text-[11px]">
                ${inTransitOrders.map(o => {
                    const itemsArr = Array.isArray(o.items) ? o.items : [];
                    const doneCnt = itemsArr.filter(it => it && it.executed).length;
                    const stTxt = o.status === 'PENDIENTE_FINANZAS'
                        ? `${typeof marsIcon === 'function' ? marsIcon('clock', 'w-3.5 h-3.5 shrink-0') : ''}<span>Turno de Finanzas</span>`
                        : (o.status === 'PENDIENTE_DOCENTE'
                            ? `${typeof marsIcon === 'function' ? marsIcon('clock', 'w-3.5 h-3.5 shrink-0') : ''}<span>Aduana Docente</span>`
                            : (doneCnt > 0 ? `${typeof marsIcon === 'function' ? marsIcon('package', 'w-3.5 h-3.5 shrink-0') : ''}<span>Parcial en Taller (${doneCnt}/${itemsArr.length} compradas)</span>` : `${typeof marsIcon === 'function' ? marsIcon('package', 'w-3.5 h-3.5 shrink-0') : ''}<span>En Taller de Operaciones</span>`));
                    return `<div class="flex justify-between items-center gap-2 text-slate-200"><span class="truncate">Orden #${this.escapeHTML(o.id)} (${itemsArr.length} ${itemsArr.length === 1 ? 'pieza' : 'piezas'})</span><span class="text-amber-300 shrink-0 inline-flex items-center gap-1">${stTxt}</span></div>`;
                }).join('')}
            </div>
            <details class="mt-2 pt-2 border-t border-cyan-500/20">
                <summary class="min-h-[44px] flex items-center gap-2 cursor-pointer text-amber-300 font-mono font-bold text-xs select-none">${typeof marsIcon === 'function' ? marsIcon('handshake', 'w-4 h-4 shrink-0') : ''} ¿Finanzas u Operaciones ha faltado hoy? Qué adelantar</summary>
                <div class="mt-1.5 text-xs text-slate-300 font-sans space-y-1.5">
                    <p>• Prepara el borrador de tu entrega de FyQ en Google Docs o registra tus prompts en <strong>Bitácora IA</strong>.</p>
                    <button type="button" onclick="ui.modalReportInactivity()" class="min-h-[44px] inline-flex items-center justify-center gap-1 px-3 py-1.5 bg-red-950/70 border border-red-500/50 text-red-200 hover:bg-red-800 text-xs font-bold uppercase rounded">${typeof marsIcon === 'function' ? marsIcon('lock', 'w-4 h-4 shrink-0') : ''} Si el bloqueo persiste: Buzón Confidencial al Profesorado ➔</button>
                </div>
            </details>
        </div>` : '';

        if (executedItems.length === 0) {
            const hasCart = Array.isArray(co.cart) && co.cart.length > 0;
            bomHtml = transitBannerHtml + `
            <div class="bg-black/50 border border-dashed border-slate-700 p-4 rounded text-xs space-y-2.5 font-sans">
                <p class="font-bold text-white uppercase font-mono">¿Quién tiene la pelota ahora?</p>
                <p class="text-slate-300">
                    ${inTransitOrders.length > 0
                        ? 'Ya habéis pedido material: espera a que Finanzas autorice (o Operaciones recepcione la compra física en Taller) para marcar aquí las piezas del BOM.'
                        : (hasCart
                            ? `Tienes <strong>${co.cart.length} partida(s) en el Carrito</strong> sin enviar a Finanzas. Ábrelo desde SUPER-MARSKET y envíalo en 1 clic.`
                            : 'Aún no hay piezas compradas. El primer paso de I+D es entrar en <strong>SUPER-MARSKET</strong>, elegir materiales y enviar el pedido a Finanzas.')}
                </p>
                <button type="button" onclick="ui.navigate('market')" class="min-h-[44px] inline-flex items-center justify-center gap-1 px-4 py-2 bg-mars-cyan text-black font-black uppercase text-xs hover:bg-white transition-all rounded-sm">${typeof marsIcon === 'function' ? marsIcon('shopping-cart', 'w-4 h-4 shrink-0') : ''} Ir a SUPER-MARSKET ➔</button>
            </div>`;
        } else {
            const allCount = executedItems.length;
            const wFilter = ['all', 'stock', 'bom', 'b2b'].includes(this.workshopFilter) ? this.workshopFilter : 'all';
            const filteredItems = executedItems.filter(item => {
                const isSold = item.b2bStatus === 'VENDIDO';
                const isListed = item.b2bStatus === 'EN_VENTA';
                const isInCustoms = item.b2bStatus === 'EN_ADUANA';
                const isPendingFin = item.b2bStatus === 'PENDIENTE_FINANZAS';
                const isRejectedFin = item.b2bStatus === 'RECHAZADO_FINANZAS';
                const isLocked = isSold || isListed || isInCustoms || isPendingFin;
                const isChecked = !isLocked && !isRejectedFin && co.bom.includes(item.itemKey);
                if (wFilter === 'bom') return isChecked;
                if (wFilter === 'b2b') return isListed || isInCustoms || isPendingFin || isSold || isRejectedFin;
                if (wFilter === 'stock') return !isLocked && !isRejectedFin && !isChecked;
                return true;
            });
            bomHtml = transitBannerHtml + (filteredItems.length === 0
                ? `<div class="bg-black/40 border border-dashed border-slate-700 p-4 rounded text-xs text-slate-400 font-mono text-center flex flex-wrap items-center justify-center gap-2"><span>No hay piezas en el filtro seleccionado (${wFilter.toUpperCase()}).</span><button type="button" onclick="ui.workshopFilter='all'; ui.render()" class="min-h-[44px] inline-flex items-center px-3 py-1.5 text-mars-cyan underline font-bold rounded hover:bg-slate-900">Ver todas (${allCount})</button></div>`
                : filteredItems.map(item => {
                const isSold = item.b2bStatus === 'VENDIDO';
                const isListed = item.b2bStatus === 'EN_VENTA';
                const isInCustoms = item.b2bStatus === 'EN_ADUANA';
                const isPendingFin = item.b2bStatus === 'PENDIENTE_FINANZAS';
                const isRejectedFin = item.b2bStatus === 'RECHAZADO_FINANZAS';
                const isLocked = isSold || isListed || isInCustoms || isPendingFin;

                const isChecked = !isLocked && !isRejectedFin && co.bom.includes(item.itemKey);
                const itemQty = Number(item.qty) || 1;
                const totalItemPrice = getLineAmount(item);
                const unitPrice = itemQty > 0 ? (totalItemPrice / itemQty) : (Number(item.price) || 0);
                
                if (isChecked) bomTotal += totalItemPrice;

                let statusAction = '';
                if (isSold) {
                    statusAction = `<span class="text-xs bg-slate-800 text-slate-300 px-2.5 py-1 font-bold uppercase border border-slate-700">TRASPASADO B2B</span>`;
                } else if (isInCustoms) {
                    statusAction = `<span class="text-xs bg-amber-950/60 text-amber-300 px-2.5 py-1 font-bold uppercase border border-amber-500/50 inline-flex items-center gap-1">${typeof marsIcon === 'function' ? marsIcon('shield-check', 'w-3.5 h-3.5 shrink-0') : ''}<span>EN ADUANA B2B</span></span>`;
                } else if (isListed) {
                    statusAction = `<span class="text-xs bg-mars-yellow/20 text-mars-yellow px-2.5 py-1 font-bold uppercase border border-mars-yellow">EN OFERTA B2B</span>`;
                } else if (isPendingFin) {
                    const pendingOffer = (state.data.b2bMarket || []).find(o => o && o.sellerCoId === co.id && o.status === 'PENDIENTE_FINANZAS' && o.sourceOrderKey === item.itemKey);
                    statusAction = `
                    <div class="flex items-center justify-end gap-1.5 flex-wrap ml-auto">
                        <span class="text-xs bg-cyan-950 text-mars-cyan px-2.5 py-1 font-bold uppercase border border-mars-cyan/40 inline-flex items-center gap-1">${typeof marsIcon === 'function' ? marsIcon('clock', 'w-3.5 h-3.5 shrink-0') : ''}<span>EN REVISIÓN FINANZAS</span></span>
                        ${(canStudentTradeB2B && pendingOffer) ? `<button type="button" onclick="ui.withdrawPendingB2BSell('${this.escapeJsArg(pendingOffer.id)}')" class="min-h-[44px] bg-slate-800 border border-slate-600 text-slate-200 hover:border-mars-magenta hover:text-mars-magenta px-2.5 py-1 text-xs font-bold uppercase transition-colors" title="Cancelar propuesta antes de que Finanzas la publique">[↩ Cancelar propuesta]</button>` : ''}
                    </div>`;
                } else if (isRejectedFin) {
                    statusAction = `
                    <div class="flex items-center justify-end gap-1.5 flex-wrap ml-auto">
                        <span class="text-[10px] bg-red-950/60 text-red-300 border border-red-500/40 px-2 py-0.5 font-bold uppercase">REVISAR PRECIO</span>
                        ${canStudentTradeB2B ? `<button type="button" onclick="ui.modalSellB2B('${this.escapeJsArg(item.orderId)}', ${Number(item.itemIdx)})" class="min-h-[44px] bg-amber-500/20 border border-amber-500 text-amber-300 px-2.5 py-1 text-xs font-bold uppercase hover:bg-amber-500 hover:text-black transition-colors" title="Ajustar precio y reproponer a Finanzas">[REEDITAR B2B]</button>
                        <button type="button" onclick="ui.cancelRejectedB2BSell('${this.escapeJsArg(item.orderId)}', ${Number(item.itemIdx)})" class="min-h-[44px] bg-slate-800 border border-slate-600 text-slate-200 px-2.5 py-1 text-xs font-bold uppercase hover:border-mars-cyan hover:text-mars-cyan transition-colors" title="Desistir de la venta y devolver la pieza a stock/BOM">[↩ VOLVER A STOCK]</button>` : ''}
                    </div>`;
                } else {
                    const splitBtn = (canStudentTradeB2B && itemQty > 1)
                        ? `<button type="button" onclick="ui.modalSplitOrderItem('${this.escapeJsArg(item.orderId)}', ${Number(item.itemIdx)})" class="min-h-[44px] inline-flex items-center justify-center gap-1 bg-slate-800 border border-slate-600 text-slate-200 px-3 py-1.5 text-xs font-bold uppercase hover:border-mars-cyan hover:text-mars-cyan transition-colors whitespace-nowrap rounded" title="Separar unidades para usar unas en el cohete y dejar otras en caja">${typeof marsIcon === 'function' ? marsIcon('scissors', 'w-4 h-4 shrink-0') : ''} Separar unidades</button>`
                        : '';
                    const isMenuOpen = this.workshopMenuOpenId === item.itemKey;
                    const quickSellBtn = (canStudentTradeB2B && !isChecked)
                        ? `<button type="button" onclick="ui.modalSellB2B('${this.escapeJsArg(item.orderId)}', ${Number(item.itemIdx)})" class="min-h-[44px] inline-flex items-center justify-center gap-1 bg-mars-yellow/15 border border-mars-yellow text-mars-yellow px-3 py-1.5 text-xs font-bold uppercase hover:bg-mars-yellow hover:text-black transition-colors whitespace-nowrap rounded">${typeof marsIcon === 'function' ? marsIcon('handshake', 'w-4 h-4 shrink-0') : ''} Vender sobra</button>`
                        : '';
                    statusAction = canStudentTradeB2B
                        ? `<div class="flex items-center gap-1.5 flex-wrap">${quickSellBtn}<button type="button" onclick="ui.toggleWorkshopItemMenu('${this.escapeJsArg(item.itemKey)}')" aria-label="Más opciones de ${this.escapeAttr(item.name)}" aria-expanded="${isMenuOpen}" class="min-h-[44px] min-w-[44px] px-2.5 inline-flex items-center justify-center bg-slate-800 border ${isMenuOpen ? 'border-mars-cyan text-mars-cyan' : 'border-slate-700 text-slate-200'} hover:border-mars-cyan hover:text-mars-cyan text-xs font-bold rounded transition-colors whitespace-nowrap">⋯ Opciones</button></div>`
                        : `<span class="text-xs font-sans text-slate-400">${canEditWorkshop ? 'Solo alumnado Técnico (comercio B2B)' : 'Solo Técnico (o su Auxiliar vinculado)'}</span>`;
                    item._splitBtnHtml = splitBtn;
                    item._isMenuOpen = isMenuOpen;
                }

                const statePillHtml = (!isLocked && !isRejectedFin)
                    ? `<span class="px-2 py-0.5 rounded text-xs font-bold ${isChecked ? 'bg-mars-green/15 text-mars-green border border-mars-green/40' : 'bg-slate-800 text-slate-300 border border-slate-700'}">${isChecked ? 'En cohete' : 'En caja'}</span>`
                    : '';

                const expandedMenuHtml = (!isLocked && !isRejectedFin && canStudentTradeB2B && item._isMenuOpen)
                    ? `<div class="w-full flex flex-wrap items-center justify-end gap-2 pt-2 mt-2 border-t border-slate-800">
                        ${item._splitBtnHtml || ''}
                        <button type="button" onclick="ui.modalSellB2B('${this.escapeJsArg(item.orderId)}', ${Number(item.itemIdx)})" class="min-h-[44px] inline-flex items-center justify-center gap-1 bg-mars-yellow/15 border border-mars-yellow text-mars-yellow px-3 py-1.5 text-xs font-bold uppercase hover:bg-mars-yellow hover:text-black transition-colors whitespace-nowrap rounded">${typeof marsIcon === 'function' ? marsIcon('handshake', 'w-4 h-4 shrink-0') : ''} Vender sobrante (2.ª mano)</button>
                       </div>`
                    : '';

                return `
                <div class="bg-slate-900/90 border ${isSold ? 'border-slate-800 opacity-60' : (isListed ? 'border-mars-yellow/50' : (isPendingFin ? 'border-cyan-500/50' : (isChecked ? 'border-mars-green/40' : 'border-mars-border')))} rounded-lg p-3 text-xs mb-2">
                    <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
                        <label class="mars-checkbox-label flex items-center gap-2.5 text-white ${(isLocked || !canEditWorkshop) ? 'cursor-not-allowed text-slate-300' : 'cursor-pointer'} ${isLocked ? 'line-through text-slate-400' : ''} min-w-0 flex-1 min-h-[44px]">
                            <input type="checkbox" class="mars-touch-input" ${isChecked ? 'checked' : ''} ${(isLocked || !canEditWorkshop) ? 'disabled' : ''} onchange="ui.toggleBomItem('${this.escapeJsArg(item.itemKey)}', this.checked)">
                            <span class="mars-checkbox-visual"></span>
                            <span class="break-words min-w-0 flex-1 font-bold">${this.escapeHTML(item.name)} (x${itemQty}) <span class="text-xs font-mono text-slate-400 font-normal ml-1">#${this.escapeHTML(String(item.orderId || '').slice(-6))}</span></span>
                            ${statePillHtml}
                        </label>
                        <div class="flex flex-wrap items-center justify-between sm:justify-end gap-2 w-full sm:w-auto border-t sm:border-t-0 border-slate-800/80 pt-2 sm:pt-0">
                            <span class="text-mars-green font-mono font-bold whitespace-nowrap">${totalItemPrice.toFixed(2)} €v${itemQty > 1 ? ` <span class="text-xs text-slate-400 font-normal">(${unitPrice.toFixed(2)} c/u)</span>` : ''}</span>
                            ${statusAction}
                        </div>
                    </div>
                    ${expandedMenuHtml}
                </div>
                `;
            }).join(''));
            // Asegura que bomTotal incluya todo el BOM aunque esté filtrado
            if (wFilter !== 'all') {
                bomTotal = executedItems.reduce((acc, item) => {
                    const isLocked = item.b2bStatus === 'VENDIDO' || item.b2bStatus === 'EN_VENTA' || item.b2bStatus === 'EN_ADUANA' || item.b2bStatus === 'PENDIENTE_FINANZAS';
                    const isChecked = !isLocked && item.b2bStatus !== 'RECHAZADO_FINANZAS' && co.bom.includes(item.itemKey);
                    return isChecked ? acc + getLineAmount(item) : acc;
                }, 0);
            }
        }

        const totalDevCost = executedItems.reduce((sum, it) => sum + getLineAmount(it), 0);
        const grossCosts = state.getCompanyGrossOperatingCosts ? state.getCompanyGrossOperatingCosts(co) : 0;
        const sponsorAmt = state.getCompanySponsorAmount ? state.getCompanySponsorAmount(co) : 0;
        const opCosts = state.getCompanyOperatingCosts ? state.getCompanyOperatingCosts(co) : { gross: grossCosts, sponsorReduction: sponsorAmt, net: grossCosts };
        const netOpCosts = (opCosts && typeof opCosts.net === 'number') ? opCosts.net : ((typeof opCosts === 'number') ? opCosts : grossCosts);
        const sponsorTierLabel = co.sponsorAwarded ? (co.sponsorData?.tier || co.sponsorAwarded || 'SPONSOR') : null;

        const isHojaLocked = !state.user?.admin && this.isDeliverableLocked('hoja_taller_fyq', co);
        const hojaFyq = co.deliverables?.hoja_taller_fyq;
        const hojaStatus = hojaFyq?.status || 'DRAFT_TECNICO';
        const hojaUrl = hojaFyq?.driveUrl || '';

        let trackerIdx = 0;
        if (hojaStatus === 'EN_TALLER_OPERARIO') trackerIdx = 1;
        else if (hojaStatus === 'SUBMITTED_TO_CEO') trackerIdx = 2;
        else if (hojaStatus === 'DELIVERED_TO_TEACHER') trackerIdx = 3;
        else trackerIdx = 0; // DRAFT_TECNICO, DEVUELTO_A_TECNICO, CEO_REVISION

        const faseIIILockNotice = isHojaLocked
            ? `<div class="bg-cyan-950/30 border border-cyan-500/40 p-2.5 rounded text-xs text-slate-200 font-sans mb-2">
                <strong class="text-mars-cyan inline-flex items-center gap-1">${typeof marsIcon === 'function' ? marsIcon('wrench', 'w-3.5 h-3.5 shrink-0') : ''}<span>Canal Vivo I+D ⇄ Taller:</span></strong> Aunque la entrega oficial con nota en FyQ se habilita en <strong>Fase III (15/02/2027)</strong>, enviad ya aquí cada versión del diseño y lista de piezas para que Operaciones registre validaciones o incidencias en el <strong>Histórico de Montaje</strong>.
               </div>`
            : '';

        let hojaInnerHtml = '';
        if (!hojaFyq || hojaStatus === 'DRAFT_TECNICO') {
            hojaInnerHtml = `
            <div class="space-y-3">
                <div class="grid grid-cols-1 sm:grid-cols-3 gap-2 text-xs">
                    <div class="p-3 rounded-lg bg-slate-950 border border-slate-800 space-y-2">
                        <div class="font-bold text-mars-cyan">1. Haz tu copia en Drive</div>
                        ${this.renderDocTemplateBtn('DOC_10_HOJA_TALLER')}
                    </div>
                    <div class="p-3 rounded-lg bg-slate-950 border border-slate-800 space-y-2">
                        <label for="tech-hoja-taller-drive-url" class="font-bold text-mars-cyan block">2. Pega tu enlace <span class="text-slate-400 font-normal">(no /copy)</span></label>
                        ${(() => {
                            const dt = (canEditWorkshop && this.renderDriveTestBtnHtml) ? this.renderDriveTestBtnHtml('tech-hoja-taller-drive-url', 'tech-hoja-perm-check') : { btn: '', checkbox: '' };
                            return `
                            <div class="flex flex-col gap-2">
                                <input type="url" id="tech-hoja-taller-drive-url" value="${this.escapeAttr(hojaUrl)}" placeholder="https://docs.google.com/document/d/..." ${canEditWorkshop ? '' : 'disabled'} onfocus="this.scrollIntoView({ behavior: 'smooth', block: 'center' })" class="w-full bg-black border border-slate-700 p-2 text-base sm:text-xs text-white font-mono outline-none focus:border-mars-cyan min-h-[44px] ${canEditWorkshop ? '' : 'opacity-60 cursor-not-allowed'}">
                                ${dt.btn || ''}
                            </div>
                            <div class="mt-1">${dt.checkbox || ''}</div>`;
                        })()}
                    </div>
                    <div class="p-3 rounded-lg bg-slate-950 border border-slate-800 flex flex-col justify-between gap-2">
                        <div class="font-bold text-mars-cyan">3. Envía a Operaciones</div>
                        ${canEditWorkshop
                            ? `<button type="button" id="btn-tech-send-hoja" onclick="ui.techSendHojaTaller()" class="min-h-[44px] inline-flex items-center justify-center gap-1 w-full bg-mars-cyan text-black font-black uppercase text-xs px-4 py-2 hover:bg-white transition-all rounded-sm">${typeof marsIcon === 'function' ? marsIcon('rocket', 'w-4 h-4 shrink-0') : ''} Enviar a Operaciones</button>`
                            : `<span class="text-[11px] font-sans text-slate-400 inline-flex items-center gap-1">${typeof marsIcon === 'function' ? marsIcon('lock', 'w-3.5 h-3.5 shrink-0') : ''}<span>Solo Dpto. Técnico (o su Auxiliar vinculado)</span></span>`}
                    </div>
                </div>
                <details class="bg-black/40 border border-slate-800 rounded text-xs">
                    <summary class="min-h-[44px] px-3 py-2 flex items-center justify-between cursor-pointer text-slate-200 font-semibold select-none">
                        <span class="inline-flex items-center gap-1">${typeof marsIcon === 'function' ? marsIcon('help-circle', 'w-4 h-4 shrink-0') : ''}<span>¿Cómo funciona la Hoja de Taller?</span></span>
                        <span class="text-mars-cyan shrink-0">▾</span>
                    </summary>
                    <p class="px-3 pb-3 pt-1 text-slate-300 border-t border-slate-800">Es un documento vivo entre Técnico y Operaciones: guarda cada versión del montaje en el histórico y se entrega oficialmente al profe de FyQ en Fase III (10 %).</p>
                </details>
            </div>`;
        } else if (hojaStatus === 'EN_TALLER_OPERARIO') {
            hojaInnerHtml = `
            <div class="bg-slate-900 border border-slate-700 p-4 space-y-3 rounded">
                <div class="flex justify-between items-center flex-wrap gap-2">
                    <span class="text-xs font-bold uppercase text-cyan-300">[PASO 2/4: EN TALLER FÍSICO]</span>
                    <span class="text-xs font-mono font-bold text-cyan-300 bg-slate-900/90 border border-slate-700 px-2 py-0.5 rounded">EN TALLER (OPERARIO)</span>
                </div>
                ${faseIIILockNotice}
                <p class="text-xs text-slate-300 font-sans">La Hoja de Taller ha sido remitida a Operaciones. El Operario está ensamblando y verificando la tolerancia física para añadir el dictamen al Histórico.</p>
                <div class="pt-1 flex gap-2 items-center flex-wrap">
                    ${(hojaUrl && (!this.sanitizeDriveUrl || this.sanitizeDriveUrl(hojaUrl))) ? `<a href="${this.sanitizeDriveUrl ? this.sanitizeDriveUrl(hojaUrl) : encodeURI(hojaUrl).replace(/"/g, '&quot;')}" target="_blank" rel="noopener noreferrer" class="min-h-[44px] inline-flex items-center gap-1.5 px-3.5 py-2 text-xs bg-cyan-950/40 text-cyan-400 border border-cyan-500/30 rounded font-mono hover:bg-cyan-900/60 transition-colors"><span>Ver Documento Drive ↗</span></a>` : ''}
                </div>
                <details class="bg-black/60 border border-slate-800 p-2.5 rounded text-xs">
                    <summary class="min-h-[44px] flex items-center gap-2 cursor-pointer text-amber-300 font-mono font-bold select-none">${typeof marsIcon === 'function' ? marsIcon('handshake', 'w-4 h-4 shrink-0') : ''} ¿Operaciones aún no ha validado? Qué adelantar hoy</summary>
                    <div class="mt-2 pt-2 border-t border-slate-800 text-slate-300 space-y-2 font-sans">
                        <p>• Prepara tu siguiente prueba en <strong>Banco I+D</strong> o separa sobrantes en <strong>Taller</strong> para vender en <strong>2.ª mano</strong>.</p>
                        <button type="button" onclick="ui.modalReportInactivity()" class="min-h-[44px] inline-flex items-center justify-center gap-1 px-3 py-1.5 bg-red-950/70 border border-red-500/50 text-red-200 hover:bg-red-800 text-xs font-bold uppercase rounded">${typeof marsIcon === 'function' ? marsIcon('lock', 'w-4 h-4 shrink-0') : ''} Si el bloqueo persiste: Buzón Confidencial al Profesorado ➔</button>
                    </div>
                </details>
            </div>`;
        } else if (hojaStatus === 'DEVUELTO_A_TECNICO') {
            hojaInnerHtml = `
            <div class="bg-slate-900 border border-amber-500 p-4 space-y-3 rounded">
                <div class="flex justify-between items-center flex-wrap gap-2">
                    <span class="text-xs font-bold uppercase text-amber-400">[SUBSANACIÓN TÉCNICA]</span>
                    <span class="text-xs font-mono font-bold text-amber-400 bg-amber-950/40 border border-amber-500 px-2 py-0.5 rounded inline-flex items-center gap-1">${typeof marsIcon === 'function' ? marsIcon('alert-triangle', 'w-3.5 h-3.5 shrink-0') : ''}<span>DEVUELTO POR INCIDENCIA EN TALLER</span></span>
                </div>
                ${faseIIILockNotice}
                <div class="bg-amber-950/40 border border-amber-500/50 p-2.5 my-1 text-xs text-amber-300 font-mono">
                    <strong>Motivo de Incidencia Tipificado:</strong> ${this.escapeHTML(hojaFyq.returnReason || hojaFyq.returnReasonId || 'Incidencia de taller')}
                </div>
                ${(hojaFyq.returnDriveUrl && (!this.sanitizeDriveUrl || this.sanitizeDriveUrl(hojaFyq.returnDriveUrl))) ? `
                <div class="my-2">
                    <a href="${this.sanitizeDriveUrl ? this.sanitizeDriveUrl(hojaFyq.returnDriveUrl) : encodeURI(hojaFyq.returnDriveUrl).replace(/"/g, '&quot;')}" target="_blank" rel="noopener noreferrer" class="min-h-[44px] inline-flex items-center gap-2 px-3 py-2 text-xs bg-amber-950/60 text-amber-300 border border-amber-400 rounded hover:bg-amber-900/60 transition-colors font-bold uppercase">
                        ${typeof marsIcon === 'function' ? marsIcon('file-text', 'w-3.5 h-3.5 shrink-0') : ''}<span>Abrir Registro de Incidencias en Google Docs ↗</span>
                    </a>
                </div>` : ''}
                <p class="text-xs text-slate-300 font-sans">Corrige las tolerancias o sustituye las piezas en el Google Doc y vuelve a remitir a taller.</p>
                <label for="tech-hoja-taller-drive-url" class="text-xs text-mars-yellow font-bold uppercase block">Actualizar Enlace Drive Hoja de Taller</label>
                ${(() => {
                    const dt = (canEditWorkshop && this.renderDriveTestBtnHtml) ? this.renderDriveTestBtnHtml('tech-hoja-taller-drive-url', 'tech-hoja-perm-check') : { btn: '', checkbox: '' };
                    return `
                    <div class="flex flex-col sm:flex-row gap-2">
                        <input type="url" id="tech-hoja-taller-drive-url" value="${this.escapeAttr(hojaUrl)}" ${canEditWorkshop ? '' : 'disabled'} onfocus="this.scrollIntoView({ behavior: 'smooth', block: 'center' })" class="flex-1 bg-black border border-amber-500/60 p-2 text-base sm:text-xs text-white font-mono outline-none focus:border-amber-400 min-h-[44px] ${canEditWorkshop ? '' : 'opacity-60 cursor-not-allowed'}">
                        ${dt.btn || ''}
                    </div>
                    <div class="mt-2">${dt.checkbox || ''}</div>`;
                })()}
                <p class="text-[11px] text-amber-300/90 font-sans inline-flex items-start gap-1">${typeof marsIcon === 'function' ? marsIcon('alert-triangle', 'w-3.5 h-3.5 shrink-0 mt-0.5') : ''}<span>Pega el enlace de <strong>vuestra copia</strong> (no <code>/copy</code>) con acceso <strong>«Fomento centros de enseñanza (Lector)»</strong>.</span></p>
                <div class="flex justify-end pt-1">
                    ${canEditWorkshop
                        ? `<button type="button" id="btn-tech-send-hoja" onclick="ui.techSendHojaTaller()" class="min-h-[44px] inline-flex items-center justify-center gap-1 bg-amber-400 text-black font-black uppercase text-xs px-4 py-2 hover:bg-white transition-all">[ ${typeof marsIcon === 'function' ? marsIcon('refresh', 'w-4 h-4 shrink-0') : ''} REENVIAR A TALLER ]</button>`
                        : `<span class="text-[11px] font-mono text-slate-400 uppercase inline-flex items-center gap-1">${typeof marsIcon === 'function' ? marsIcon('lock', 'w-3.5 h-3.5 shrink-0') : ''}<span>Subsanación reservada al Dpto. Técnico</span></span>`}
                </div>
            </div>`;
        } else if (hojaStatus === 'SUBMITTED_TO_CEO') {
            hojaInnerHtml = `
            <div class="bg-slate-900 border border-mars-pink/60 p-4 space-y-3 rounded">
                <div class="flex justify-between items-center flex-wrap gap-2">
                    <span class="text-xs font-bold uppercase text-mars-pink-soft">[PASO 3/4: SUPERVISIÓN CEO]</span>
                    <span class="text-xs font-mono font-bold text-mars-pink-soft bg-mars-pink/15 border border-mars-pink/60 px-2 py-0.5 rounded">VALIDADO EN TALLER // EN REVISIÓN CEO</span>
                </div>
                <p class="text-xs text-slate-300 font-sans">Operaciones ha validado el montaje físico definitivo. La Hoja de Taller está pendiente del visado final del CEO hacia el profesor de FyQ.</p>
                ${(hojaUrl && (!this.sanitizeDriveUrl || this.sanitizeDriveUrl(hojaUrl))) ? `<a href="${this.sanitizeDriveUrl ? this.sanitizeDriveUrl(hojaUrl) : encodeURI(hojaUrl).replace(/"/g, '&quot;')}" target="_blank" rel="noopener noreferrer" class="min-h-[44px] inline-flex items-center gap-1.5 px-3 py-1 text-xs bg-cyan-950/40 text-cyan-400 border border-cyan-500/30 rounded font-mono"><span>Ver Documento Drive ↗</span></a>` : ''}
                <details class="bg-black/60 border border-slate-800 p-2.5 rounded text-xs">
                    <summary class="min-h-[44px] flex items-center gap-2 cursor-pointer text-amber-300 font-mono font-bold select-none">${typeof marsIcon === 'function' ? marsIcon('handshake', 'w-4 h-4 shrink-0') : ''} ¿Compañero ausente o atascado?</summary>
                    <div class="mt-2 pt-2 border-t border-slate-800 text-slate-300 space-y-2 font-sans">
                        <p>• Mientras el CEO visa la Hoja de Taller, puedes avanzar vuelos en <strong>Banco I+D</strong> o revisar piezas en <strong>Taller</strong>.</p>
                        <button type="button" onclick="ui.modalReportInactivity()" class="min-h-[44px] inline-flex items-center justify-center gap-1 px-3 py-1.5 bg-red-950/70 border border-red-500/50 text-red-200 hover:bg-red-800 text-xs font-bold uppercase rounded">${typeof marsIcon === 'function' ? marsIcon('shield-alert', 'w-4 h-4 shrink-0') : ''} Avisar al profesor</button>
                    </div>
                </details>
            </div>`;
        } else if (hojaStatus === 'CEO_REVISION' || hojaStatus === 'RETURNED_BY_TEACHER') {
            const isTeacherHojaRet = Boolean(hojaFyq.returnByTeacher || hojaStatus === 'RETURNED_BY_TEACHER');
            const retHojaDriveHref = (hojaFyq.returnDriveUrl && this.sanitizeDriveUrl) ? this.sanitizeDriveUrl(hojaFyq.returnDriveUrl) : '';
            hojaInnerHtml = `
            <div class="bg-slate-900 border border-mars-magenta p-4 space-y-3 rounded">
                <div class="flex justify-between items-center flex-wrap gap-2">
                    <span class="text-xs font-bold uppercase text-mars-magenta">[${isTeacherHojaRet ? 'SUBSANACIÓN DOCENTE (FYQ)' : 'REVISIÓN REQUERIDA POR CEO'}]</span>
                    <span class="text-xs font-mono font-bold text-mars-magenta bg-mars-magenta/20 border border-mars-magenta px-2 py-0.5 rounded inline-flex items-center gap-1">${typeof marsIcon === 'function' ? marsIcon('alert-triangle', 'w-3.5 h-3.5 shrink-0') : ''}<span>${isTeacherHojaRet ? 'DEVUELTO POR DOCENTE FYQ' : 'DEVUELTO POR CEO'}</span></span>
                </div>
                <div class="bg-red-950/40 border border-red-500/50 p-2.5 my-1 text-xs text-red-300 font-mono">
                    <strong>Motivo de Devolución (${isTeacherHojaRet ? 'Claustro FyQ' : 'CEO'}):</strong> ${this.escapeHTML(hojaFyq.returnReason || hojaFyq.returnReasonId || 'Requiere subsanación técnica')}
                    ${retHojaDriveHref ? `<div class="mt-2"><a href="${retHojaDriveHref}" target="_blank" rel="noopener noreferrer" class="min-h-[44px] inline-flex items-center gap-1 px-3 py-2 bg-cyan-950/60 border border-cyan-500/40 text-cyan-300 rounded text-[11px] hover:bg-cyan-900/60">${typeof marsIcon === 'function' ? marsIcon('file-text', 'w-4 h-4 shrink-0') : ''} Ver Documento con Correcciones ↗</a></div>` : ''}
                </div>
                <p class="text-xs text-slate-300 font-sans">Corrige las observaciones en el documento de Drive y reenvíalo primero a Operaciones (Taller) para verificar el montaje antes de volver al CEO.</p>
                <label for="tech-hoja-taller-drive-url" class="text-xs text-mars-yellow font-bold uppercase block">Actualizar Enlace Drive Hoja de Taller</label>
                ${(() => {
                    const dt = (canEditWorkshop && this.renderDriveTestBtnHtml) ? this.renderDriveTestBtnHtml('tech-hoja-taller-drive-url', 'tech-hoja-perm-check') : { btn: '', checkbox: '' };
                    return `
                    <div class="flex flex-col sm:flex-row gap-2">
                        <input type="url" id="tech-hoja-taller-drive-url" value="${this.escapeAttr(hojaUrl)}" ${canEditWorkshop ? '' : 'disabled'} onfocus="this.scrollIntoView({ behavior: 'smooth', block: 'center' })" class="flex-1 bg-black border border-mars-magenta/60 p-2 text-base sm:text-xs text-white font-mono outline-none focus:border-mars-magenta min-h-[44px] ${canEditWorkshop ? '' : 'opacity-60 cursor-not-allowed'}">
                        ${dt.btn || ''}
                    </div>
                    <div class="mt-2">${dt.checkbox || ''}</div>`;
                })()}
                ${canEditWorkshop ? `
                <div class="flex justify-end pt-1">
                    <button type="button" id="btn-tech-send-hoja" onclick="ui.techSendHojaTaller()" class="min-h-[44px] inline-flex items-center justify-center gap-1 bg-mars-magenta text-white font-black uppercase text-xs px-4 py-2 hover:bg-white hover:text-mars-magenta transition-all">[ ${typeof marsIcon === 'function' ? marsIcon('refresh', 'w-4 h-4 shrink-0') : ''} REENVIAR A TALLER ]</button>
                </div>` : ''}
            </div>`;
        } else if (hojaStatus === 'DELIVERED_TO_TEACHER') {
            hojaInnerHtml = `
            <div class="bg-slate-900 border border-mars-green/50 p-4 space-y-3 rounded">
                <div class="flex justify-between items-center flex-wrap gap-2">
                    <span class="text-xs font-bold uppercase text-mars-green">[COMPLETADO: ENTREGADO A DOCENTE]</span>
                    <span class="text-xs font-mono font-bold text-mars-green bg-mars-green/10 border border-mars-green/30 px-2 py-0.5 rounded">✓ VISADO Y ENTREGADO A FYQ</span>
                </div>
                <p class="text-xs text-slate-300 font-sans">El CEO ha visado y remitido la Hoja de Taller al profesor de Física y Química para su evaluación oficial (10%).</p>
                ${(hojaUrl && (!this.sanitizeDriveUrl || this.sanitizeDriveUrl(hojaUrl))) ? `<a href="${this.sanitizeDriveUrl ? this.sanitizeDriveUrl(hojaUrl) : encodeURI(hojaUrl).replace(/"/g, '&quot;')}" target="_blank" rel="noopener noreferrer" class="min-h-[44px] inline-flex items-center gap-1.5 px-3 py-1 text-xs bg-cyan-950/40 text-cyan-400 border border-cyan-500/30 rounded font-mono"><span>Abrir Documento Oficial Drive ↗</span></a>` : ''}
            </div>`;
        }

        const isHojaUrgent = hojaStatus === 'DEVUELTO_A_TECNICO' || hojaStatus === 'CEO_REVISION' || hojaStatus === 'RETURNED_BY_TEACHER';
        const historyTimelineHtml = this.renderHojaTallerHistoryHtml ? this.renderHojaTallerHistoryHtml(hojaFyq) : '';
        const hojaSingleChip = hojaStatus === 'DELIVERED_TO_TEACHER'
            ? '<span class="text-xs font-mono font-bold px-2.5 py-1 rounded text-mars-green bg-mars-green/10 border border-mars-green/40">✓ Entregada a FyQ</span>'
            : (isHojaUrgent
                ? `<span class="text-xs font-mono font-bold px-2.5 py-1 rounded text-red-200 bg-red-950/60 border border-mars-magenta inline-flex items-center gap-1">${typeof marsIcon === 'function' ? marsIcon('alert-triangle', 'w-3.5 h-3.5 shrink-0') : ''}<span>Devuelta · Corregir</span></span>`
                : (hojaStatus === 'EN_TALLER_OPERARIO'
                    ? `<span class="text-xs font-mono font-bold px-2.5 py-1 rounded text-cyan-300 bg-cyan-950/50 border border-cyan-500/40 inline-flex items-center gap-1">${typeof marsIcon === 'function' ? marsIcon('clock', 'w-3.5 h-3.5 shrink-0') : ''}<span>En Operaciones</span></span>`
                    : (hojaStatus === 'SUBMITTED_TO_CEO'
                        ? `<span class="text-xs font-mono font-bold px-2.5 py-1 rounded text-amber-300 bg-amber-950/40 border border-amber-400/50 inline-flex items-center gap-1">${typeof marsIcon === 'function' ? marsIcon('clock', 'w-3.5 h-3.5 shrink-0') : ''}<span>En revisión del CEO</span></span>`
                        : `<span class="text-xs font-mono font-bold px-2.5 py-1 rounded text-cyan-300 bg-cyan-950/50 border border-cyan-500/40">${isHojaLocked ? 'Borrador activo · Nota en Fase III' : 'Entrega Fase III abierta'}</span>`)));
        const hojaPanelHtml = `
        <div id="tech-hoja-taller-panel" class="space-y-3 pt-1">
            ${this.renderWorkflowTracker(['Tu cohete', 'Taller (Montaje)', 'CEO (Fase III)', 'Docente FyQ'], trackerIdx)}
            ${hojaInnerHtml}
            ${historyTimelineHtml}
        </div>`;

        const activeWorkshopTab = (this.workshopTab === 'pieces' || this.workshopTab === 'hoja')
            ? this.workshopTab
            : (isHojaUrgent ? 'hoja' : 'pieces');

        let hojaTabBadgeHtml = '<span class="px-2 py-0.5 rounded text-xs font-bold bg-slate-800 text-slate-200">Borrador</span>';
        if (isHojaUrgent) {
            hojaTabBadgeHtml = `<span class="px-2 py-0.5 rounded text-xs font-bold bg-mars-magenta text-white inline-flex items-center gap-1">${typeof marsIcon === 'function' ? marsIcon('alert-triangle', 'w-3.5 h-3.5 shrink-0') : ''}<span>Devuelta</span></span>`;
        } else if (hojaStatus === 'EN_TALLER_OPERARIO') {
            hojaTabBadgeHtml = `<span class="px-2 py-0.5 rounded text-xs font-bold bg-cyan-950 text-mars-cyan border border-cyan-500/40 inline-flex items-center gap-1">${typeof marsIcon === 'function' ? marsIcon('clock', 'w-3.5 h-3.5 shrink-0') : ''}<span>En Taller</span></span>`;
        } else if (hojaStatus === 'SUBMITTED_TO_CEO') {
            hojaTabBadgeHtml = `<span class="px-2 py-0.5 rounded text-xs font-bold bg-mars-pink/20 text-mars-pink-soft border border-mars-pink/50 inline-flex items-center gap-1">${typeof marsIcon === 'function' ? marsIcon('clock', 'w-3.5 h-3.5 shrink-0') : ''}<span>En CEO</span></span>`;
        } else if (hojaStatus === 'DELIVERED_TO_TEACHER') {
            hojaTabBadgeHtml = '<span class="px-2 py-0.5 rounded text-xs font-bold bg-mars-green/20 text-mars-green border border-mars-green/40">✓ Entregada</span>';
        }

        const wf = ['all', 'stock', 'bom', 'b2b'].includes(this.workshopFilter) ? this.workshopFilter : 'all';

        wrapper.innerHTML = `
        <div class="space-y-4">
            ${!canEditWorkshop ? `<div class="bg-slate-950 border border-slate-700 p-3 text-xs font-mono text-slate-300 rounded-lg inline-flex items-center gap-1.5 w-full">${typeof marsIcon === 'function' ? marsIcon('lock', 'w-4 h-4 shrink-0') : ''}<span>Vista de solo lectura: la edición del cohete y de la Hoja de Taller corresponden al Dpto. Técnico.</span></div>` : ''}

            <div class="flex flex-wrap items-center justify-between gap-3">
                <div class="flex items-center gap-3 min-w-0">
                    ${this.renderCompanyLogoHtml(co, 'w-12 h-12 sm:w-14 sm:h-14')}
                    <div class="min-w-0">
                        <h2 class="font-orbitron font-bold text-mars-yellow text-base sm:text-lg uppercase tracking-tighter flex items-center gap-2 flex-wrap">
                            <span class="inline-flex items-center gap-1">${tIco('wrench', 'w-5 h-5')}<span>Taller del Cohete</span></span>
                            <span class="text-xs font-mono text-mars-yellow bg-mars-yellow/10 px-2 py-0.5 border border-mars-yellow/40 rounded">${this.escapeHTML(co.name)}</span>
                        </h2>
                        <p class="text-xs text-slate-300">Marca las piezas de tu cohete arriba. La Hoja de Taller está justo debajo.</p>
                    </div>
                </div>
            </div>

            <div class="terminal-border bg-mars-card p-4 sm:p-5 border-t-4 border-t-mars-cyan space-y-4">
                <div class="flex flex-wrap items-center justify-between gap-3 bg-black/80 border border-mars-border rounded-lg px-4 py-3">
                    <div>
                        <span class="text-xs text-slate-400 block">Tu cohete ahora mismo (base para E = H / C)</span>
                        <span class="text-base sm:text-lg font-black text-mars-green font-mono tabular-nums">${bomCount} ${bomCount === 1 ? 'pieza' : 'piezas'} · ${bomTotal.toFixed(2)} €v</span>
                    </div>
                    <button type="button" onclick="ui.copyBomForSheets()" class="min-h-[44px] px-3.5 py-2 bg-emerald-950/50 border border-emerald-500/60 text-emerald-300 hover:bg-emerald-500 hover:text-black text-xs font-bold uppercase rounded transition-colors inline-flex items-center gap-1">${tIco('clipboard-list', 'w-4 h-4')}<span>Copiar lista</span></button>
                </div>

                ${executedItems.length > 0 ? `
                <div class="flex flex-nowrap sm:flex-wrap overflow-x-auto sm:overflow-visible gap-1.5 pb-1 sm:pb-0 text-xs font-bold">
                    <button type="button" onclick="ui.workshopFilter='all'; ui.render()" class="shrink-0 whitespace-nowrap min-h-[44px] px-3 py-1.5 rounded border transition-colors ${wf === 'all' ? 'bg-mars-cyan text-black border-mars-cyan' : 'bg-slate-900 border-slate-700 text-slate-300 hover:text-white'}">Todas (${executedItems.length})</button>
                    <button type="button" onclick="ui.workshopFilter='stock'; ui.render()" class="shrink-0 whitespace-nowrap min-h-[44px] px-3 py-1.5 rounded border transition-colors inline-flex items-center gap-1 ${wf === 'stock' ? 'bg-slate-200 text-black border-white' : 'bg-slate-900 border-slate-700 text-slate-300 hover:text-white'}">${tIco('package', 'w-4 h-4')}<span>En caja (${stockCount})</span></button>
                    <button type="button" onclick="ui.workshopFilter='bom'; ui.render()" class="shrink-0 whitespace-nowrap min-h-[44px] px-3 py-1.5 rounded border transition-colors inline-flex items-center gap-1 ${wf === 'bom' ? 'bg-mars-green text-black border-mars-green' : 'bg-mars-green/10 border-mars-green text-mars-green hover:bg-mars-green/20'}">${tIco('rocket', 'w-4 h-4')}<span>En cohete (${bomCount})</span></button>
                    <button type="button" onclick="ui.workshopFilter='b2b'; ui.render()" class="shrink-0 whitespace-nowrap min-h-[44px] px-3 py-1.5 rounded border transition-colors inline-flex items-center gap-1 ${wf === 'b2b' ? 'bg-mars-yellow text-black border-mars-yellow' : 'bg-mars-yellow/10 border-mars-yellow text-mars-yellow hover:bg-mars-yellow/20'}">${tIco('handshake', 'w-4 h-4')}<span>En venta (${b2bCount})</span></button>
                </div>` : ''}

                <p class="text-xs text-slate-300 font-sans">Marca ✓ las piezas del cohete · Pulsa <strong>«⋯ Opciones»</strong> para separar o vender sobras.</p>

                <div id="tech-bom-scroll-list" class="sm:max-h-[480px] sm:overflow-y-auto pr-1">
                    ${bomHtml}
                </div>

                <details class="bg-black/70 p-3 border border-slate-800 rounded-lg text-xs">
                    <summary class="min-h-[44px] flex items-center gap-2 cursor-pointer text-slate-300 font-mono font-bold uppercase select-none">${typeof marsIcon === 'function' ? marsIcon('briefcase', 'w-4 h-4 shrink-0') : ''} Resumen contable (Inversión total y patrocinio)</summary>
                    <div class="mt-2 pt-2 border-t border-slate-800 space-y-1.5">
                        <div class="flex justify-between items-center">
                            <span class="text-slate-300 uppercase">Inversión Total I+D Ejecutada:</span>
                            <span class="text-mars-cyan font-mono font-bold">${totalDevCost.toFixed(2)} €v</span>
                        </div>
                        <div class="flex justify-between items-center">
                            <span class="text-slate-300 uppercase">Coste Operativo Bruto:</span>
                            <span class="text-white font-mono font-bold">${grossCosts.toFixed(2)} €v</span>
                        </div>
                        ${(sponsorAmt > 0 && sponsorTierLabel) ? `
                        <div class="flex justify-between items-center">
                            <span class="text-amber-400 uppercase font-bold">Reducción Patrocinio ${this.getSponsorTierBadge ? this.getSponsorTierBadge(sponsorTierLabel) : `(${this.escapeHTML(sponsorTierLabel)})`}:</span>
                            <span class="text-amber-400 font-mono font-bold">-${sponsorAmt.toFixed(2)} €v</span>
                        </div>` : ''}
                        <div class="flex justify-between items-center border-t border-slate-800 pt-1.5">
                            <span class="text-mars-green font-bold uppercase">Coste Operativo Neto:</span>
                            <span class="text-mars-green font-mono font-bold text-sm">${netOpCosts.toFixed(2)} €v</span>
                        </div>
                    </div>
                </details>
            </div>

            <details id="tech-hoja-collapsible" ${isHojaUrgent || activeWorkshopTab === 'hoja' ? 'open' : ''} class="terminal-border bg-mars-card border-t-4 border-t-cyan-400 rounded">
                <summary class="min-h-[44px] px-4 py-3 cursor-pointer flex items-center justify-between gap-2 flex-wrap select-none">
                    <span class="font-orbitron text-cyan-400 text-sm sm:text-base uppercase tracking-tighter inline-flex items-center gap-1.5">${typeof marsIcon === 'function' ? marsIcon('clipboard-list', 'w-4 h-4 shrink-0') : ''}<span>Hoja de Taller</span></span>
                    <span class="flex items-center gap-2 shrink-0">${hojaTabBadgeHtml}<span class="text-xs font-mono text-mars-cyan">▾ Desplegar</span></span>
                </summary>
                <div class="px-4 pb-4 space-y-2 border-t border-slate-800/80">
                    <p class="text-xs text-slate-300 font-sans pt-2"><strong>¿Qué pasa después?</strong> Al enviar el enlace de Drive, pasa a Operaciones (montaje) → CEO → profesorado de FyQ.</p>
                    ${hojaPanelHtml}
                </div>
            </details>
        </div>`;
        el.appendChild(wrapper);
    },

    async copyBomForSheets() {
        if (!state.user) return;
        const co = state.data.companies?.[state.user.coId];
        if (!co) return;
        const bomKeys = new Set(Array.isArray(co.bom) ? co.bom : []);
        const rows = [];
        (co.orders || []).filter(o => o && (o.status === 'EJECUTADO' || o.status === 'PARCIAL_EJECUTADO' || ((o.status === 'APROBADO_FINANZAS' || o.status === 'APROBADO_DOCENTE') && o.partialExecuted))).forEach(o => {
            (o.items || []).forEach((it, idx) => {
                if (!(o.status === 'EJECUTADO' || (it && it.executed === true))) return;
                if (['VENDIDO', 'EN_VENTA', 'EN_ADUANA', 'PENDIENTE_FINANZAS', 'RECHAZADO_FINANZAS'].includes(it.b2bStatus)) return;
                const itemKey = `${o.id}-${idx}`;
                if (!bomKeys.has(itemKey)) return;
                const qty = Math.max(1, Number(it.qty) || 1);
                const hasLt = it.lineTotal !== undefined && it.lineTotal !== null && it.lineTotal !== '' && Number.isFinite(Number(it.lineTotal));
                const price = hasLt ? (Number(it.lineTotal) / qty) : (Number(it.price) || 0);
                const safeName = this.escapeTSVCell ? this.escapeTSVCell(it.name || 'Pieza') : String(it.name || 'Pieza').replace(/[\t\r\n]+/g, ' ').trim();
                rows.push(`${safeName}\t${qty}\t${price.toFixed(2).replace('.', ',')}\t\t`);
            });
        });
        if (rows.length === 0) {
            return this.notify("Marca primero al menos una pieza en tu BOM para copiarla.", "warning");
        }
        const header = 'Pieza / Material\tCantidad\tPrecio Unit. (€v)\tSubtotal (€v)\tFunción / Justificación Técnica';
        // Fila TOTAL deliberadamente en blanco sin fórmulas preconstruidas (Economía / FyQ)
        const totalRow = 'TOTAL\t\t\t\t';
        const tsv = [header, ...rows, totalRow].join('\n');
        let copied = false;
        if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
            try { await navigator.clipboard.writeText(tsv); copied = true; } catch (e) {}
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
            this.notify(`📋 BOM copiado (${rows.length} piezas, sin fórmulas para Economía/FyQ). Pega en Google Sheets o Docs con Ctrl+V.`, "success");
        } else {
            this.notify("No se pudo copiar automáticamente al portapapeles.", "warning");
        }
    },

    toggleBomItem(itemKey, isChecked) {
        if (!state.user) return;
        const co = state.data.companies[state.user.coId];
        if (!co) return auth.logout();
        if (this.getEffectiveRole(co) !== 'TECNICO' && !state.user?.isCoordinator && !String(state.user?.role || '').toUpperCase().startsWith('COORD')) {
            return this.notify("Solo el Departamento Técnico (I+D) o su Auxiliar vinculado, o Coordinación, pueden modificar la lista de piezas del cohete.", "warning");
        }
        const winY = (typeof window !== 'undefined') ? window.scrollY : 0;
        const listEl = (typeof document !== 'undefined') ? document.getElementById('tech-bom-scroll-list') : null;
        const listScroll = listEl ? listEl.scrollTop : 0;

        co.bom = co.bom || [];
        
        if (isChecked) {
            if (!co.bom.includes(itemKey)) co.bom.push(itemKey);
        } else {
            co.bom = co.bom.filter(k => k !== itemKey);
        }
        const nowBomTs = Math.max(Date.now(), Number(co.bomUpdatedAt || 0) + 1);
        co.bomUpdatedAt = nowBomTs;
        co.updatedAt = nowBomTs;
        state.saveLocalOnly();
        if (typeof state.syncBomAtomic === 'function') {
            state.syncBomAtomic(state.user.coId);
        } else {
            state.save(state.user.coId);
        }
        this.render();
        if (typeof document !== 'undefined') {
            const newList = document.getElementById('tech-bom-scroll-list');
            if (newList) newList.scrollTop = listScroll;
        }
        if (typeof window !== 'undefined' && typeof window.scrollTo === 'function') {
            window.scrollTo(0, winY);
        }
    },

    modalSplitOrderItem(orderId, itemIdx) {
        if (!state.user || state.user.admin) return;
        const co = state.data.companies[state.user.coId];
        if (!co || !co.orders) return;
        if (this.getEffectiveRole(co) !== 'TECNICO') {
            return this.notify("Solo el Departamento Técnico (I+D) o su Auxiliar vinculado puede separar lotes del inventario.", "warning");
        }
        const ord = co.orders.find(o => String(o.id) === String(orderId));
        const item = ord?.items?.[itemIdx];
        if (!item) return this.notify("Componente no localizado.", "error");
        const qty = Number(item.qty) || 1;
        if (qty <= 1) return this.notify("Este componente solo tiene 1 unidad.", "info");
        if (['EN_VENTA', 'VENDIDO', 'EN_ADUANA', 'PENDIENTE_FINANZAS', 'RECHAZADO_FINANZAS'].includes(item.b2bStatus)) {
            return this.notify("No puedes separar un lote que está actualmente en venta o revisión B2B.", "warning");
        }

        const unitPrice = Number(item.price) || 0;
        const html = `
            <p class="text-xs text-slate-200 mb-3 leading-relaxed">Tienes <strong class="text-white">${this.escapeHTML(item.name)} (x${qty})</strong> (${unitPrice.toFixed(2)} €v/ud). Puedes separar unidades en una línea independiente para asignar solo unas al prototipo (BOM) y vender o guardar el resto.</p>
            <div>
                <label for="split-item-qty" class="text-xs text-mars-cyan uppercase font-bold block mb-1.5">Unidades a separar en nueva línea (1 – ${qty - 1})</label>
                <input type="number" id="split-item-qty" value="1" min="1" max="${qty - 1}" step="1" class="w-full min-h-[44px] bg-slate-900 border border-mars-cyan p-2.5 text-base sm:text-sm text-white font-mono font-bold outline-none">
                <p class="text-[10px] text-slate-400 mt-1">Se conservarán <strong>${qty} − N</strong> unidades en la línea actual y se creará una nueva línea con <strong>N</strong> unidades.</p>
            </div>
        `;
        const actions = `<button type="button" onclick="ui.confirmSplitOrderItem('${this.escapeJsArg(orderId)}', ${Number(itemIdx)})" class="min-h-[44px] inline-flex items-center justify-center gap-1 bg-mars-cyan text-black px-5 py-2.5 text-xs font-black uppercase hover:bg-white transition-all">${typeof marsIcon === 'function' ? marsIcon('scissors', 'w-4 h-4 shrink-0') : ''} Separar Unidades</button>`;
        this.showModal("Separar Lote de Inventario", html, actions);
    },

    async confirmSplitOrderItem(orderId, itemIdx) {
        if (!state.user || state.user.admin) return;
        const co = state.data.companies[state.user.coId];
        if (!co || !co.orders) return;
        if (this.getEffectiveRole(co) !== 'TECNICO') return;

        const ord = co.orders.find(o => String(o.id) === String(orderId));
        const item = ord?.items?.[itemIdx];
        if (!item) return;
        if (['EN_VENTA', 'EN_ADUANA', 'VENDIDO', 'PENDIENTE_FINANZAS', 'RECHAZADO_FINANZAS'].includes(item.b2bStatus)) {
            return this.notify("No puedes dividir este lote porque tiene una operación B2B activa o devuelta. Devuélvelo a stock o reajusta la propuesta primero.", "error");
        }
        const totalQty = Number(item.qty) || 1;
        const elQty = document.getElementById('split-item-qty');
        const splitQty = parseInt(elQty ? elQty.value : '0', 10);
        if (isNaN(splitQty) || splitQty < 1 || splitQty >= totalQty) {
            return this.notify(`Introduce una cantidad entera entre 1 y ${totalQty - 1}.`, "warning");
        }
        if (this.acquireActionLock && !this.acquireActionLock(`split-item-${orderId}-${itemIdx}`, 1000)) return;

        if (typeof state.executeB2BAction === 'function') {
            const res = await state.executeB2BAction('SPLIT_ORDER_ITEM', {
                orderId: String(orderId),
                itemIdx: Number(itemIdx),
                splitQty
            });
            if (!res || !res.ok) {
                this.render();
                return this.notify(`❌ ${res?.error || 'No se pudo dividir el lote en el servidor.'}`, "error");
            }
            this.closeModal();
            this.notify(`✂️ Separadas ${splitQty} ud(s) de "${item.name}". Quedan ${totalQty - splitQty} ud(s) en la línea original.`, "success");
            this.render();
            return;
        }

        item.qty = totalQty - splitQty;
        const cloned = { ...item, qty: splitQty };
        if (item.lineTotal !== undefined && item.lineTotal !== null && Number.isFinite(Number(item.lineTotal)) && Number(item.lineTotal) > 0) {
            const origLt = Math.round(Number(item.lineTotal) * 100) / 100;
            const splitLt = Math.round(origLt * (splitQty / totalQty) * 100) / 100;
            const remLt = Math.round((origLt - splitLt) * 100) / 100;
            item.lineTotal = remLt;
            cloned.lineTotal = splitLt;
        }
        delete cloned.b2bStatus;
        delete cloned.b2bProposedPrice;
        delete cloned.b2bSuggestedPrice;
        delete cloned.b2bRejectReason;
        delete cloned.b2bBuyerCoId;
        delete cloned.b2bBuyerName;
        ord.items.push(cloned);

        const nowSplit = Date.now();
        ord.updatedAt = nowSplit;
        co.updatedAt = nowSplit;
        state.save(state.user.coId);
        if (typeof state.pushToCloud === 'function') state.pushToCloud(false);
        this.closeModal();
        this.notify(`✂️ Separadas ${splitQty} ud(s) de "${item.name}". Quedan ${item.qty} ud(s) en la línea original.`, "success");
        this.render();
    },

    updateSellB2BPreview(unitOrigCost) {
        const elQty = document.getElementById('b2b-sell-qty');
        const elPrice = document.getElementById('b2b-sell-price');
        const elPrev = document.getElementById('b2b-sell-preview');
        if (!elPrice || !elPrev) return;
        const q = elQty ? Math.max(1, parseInt(elQty.value, 10) || 1) : 1;
        const p = parseFloat(String(elPrice.value).replace(',', '.')) || 0;
        const origSub = (Number(unitOrigCost) || 0) * q;
        const unitSell = p / q;
        elPrev.innerHTML = `Coste original (${q} ud): <strong class="text-mars-cyan">${origSub.toFixed(2)} €v</strong> · Precio unitario B2B: <strong class="text-mars-green">${unitSell.toFixed(2)} €v/ud</strong>`;
    },

    modalSellB2B(orderId, itemIdx) {
        if (!state.user || state.user.admin) return;
        const co = state.data.companies[state.user.coId];
        if (!co || !co.orders) return;
        if (this.getEffectiveRole(co) !== 'TECNICO') {
            return this.notify("Solo el Departamento Técnico (I+D) o su Auxiliar vinculado puede proponer ventas en 2.ª mano.", "warning");
        }

        const ord = co.orders.find(o => String(o.id) === String(orderId));
        if (!ord || !ord.items || !ord.items[itemIdx]) return this.notify("Componente no localizado en el inventario.", "error");

        const item = ord.items[itemIdx];
        if (item.b2bStatus === 'EN_VENTA' || item.b2bStatus === 'VENDIDO' || item.b2bStatus === 'EN_ADUANA') {
            return this.notify("Este componente ya está en venta en el mercado o ha sido transferido.", "warning");
        }
        if (item.b2bStatus === 'PENDIENTE_FINANZAS') {
            return this.notify("Esta propuesta ya está en revisión por el Dpto. de Finanzas.", "info");
        }
        const qty = Number(item.qty) || 1;
        const unitCost = Number(item.price) || 0;
        const totalOrigCost = unitCost * qty;
        const defaultPriceRaw = (item.b2bSuggestedPrice && Number(item.b2bSuggestedPrice) > 0)
            ? Number(item.b2bSuggestedPrice)
            : totalOrigCost;
        const defaultPrice = Math.min(999.99, Math.max(0.10, defaultPriceRaw));
        const defaultPriceFmt = defaultPrice.toFixed(2);
        const sellReasons = (typeof B2B_SELL_REASONS_DEF !== 'undefined' && Array.isArray(B2B_SELL_REASONS_DEF))
            ? B2B_SELL_REASONS_DEF
            : [
                'Cambio de diseño del prototipo (ya no lo necesitamos)',
                'Sobrante de unidades tras ajustar el BOM',
                'Necesitamos liquidez (€v) para otras piezas o trámites',
                'Sustituido por otro componente más eficiente',
                'Pedido duplicado o exceso de compra',
                'Material recuperado en buen estado tras pruebas'
            ];
        const currentSellReason = item.b2bSellReason || '';
        const sellReasonOptionsHtml = sellReasons.map(r => `<option value="${this.escapeHTML(r)}"${currentSellReason === r ? ' selected' : ''}>${this.escapeHTML(r)}</option>`).join('');

        let rejectionNotice = '';
        if (item.b2bStatus === 'RECHAZADO_FINANZAS') {
            rejectionNotice = `
            <div class="mb-4 bg-amber-950/60 border border-amber-500/50 p-3 rounded text-xs space-y-1">
                <span class="text-amber-400 font-bold uppercase block">⚠️ Propuesta Devuelta por Finanzas:</span>
                <p class="text-slate-200">Motivo: <em>${this.escapeHTML(item.b2bRejectReason || 'Ajuste de precio solicitado')}</em></p>
                <p class="text-mars-yellow font-mono font-bold">Precio contraofertado por Finanzas: ${Number(item.b2bSuggestedPrice || defaultPrice).toFixed(2)} €v</p>
            </div>`;
        }

        const qtySelectorHtml = qty > 1 ? `
            <div>
                <label for="b2b-sell-qty" class="text-xs text-mars-cyan uppercase font-bold block mb-1.5">Unidades a Vender (de ${qty} disponibles)</label>
                <input type="number" inputmode="numeric" id="b2b-sell-qty" value="${qty}" min="1" max="${qty}" step="1" oninput="const q = Math.max(1, Math.min(${qty}, parseInt(this.value,10) || 1)); const pEl = document.getElementById('b2b-sell-price'); if (pEl && !pEl.dataset.edited) pEl.value = Math.min(999.99, Math.max(0.10, ${unitCost.toFixed(4)} * q)).toFixed(2); if (pEl && ui.validateB2BPrice) ui.validateB2BPrice(pEl); ui.updateSellB2BPreview(${unitCost.toFixed(4)});" class="w-full min-h-[44px] bg-slate-900 border border-mars-cyan p-2.5 text-base sm:text-sm text-white font-mono font-bold outline-none">
                <p class="text-[10px] text-slate-400 mt-1">Si vendes menos de ${qty} unidades, las restantes seguirán intactas en tu Taller y en tu BOM.</p>
            </div>` : '';

        const html = `
            ${rejectionNotice}
            <p class="text-xs text-slate-200 mb-4 leading-relaxed">Vas a proponer a Finanzas la venta rápida de <strong>${this.escapeHTML(item.name)} (x${qty})</strong> en 2.ª mano (sin documentos Drive). Coste original del lote: <span class="text-mars-cyan font-bold">${totalOrigCost.toFixed(2)} €v</span>${qty > 1 ? ` (${unitCost.toFixed(2)} €v c/u)` : ''}.</p>
            <div class="space-y-3">
                ${qtySelectorHtml}
                <div>
                    <label for="b2b-sell-reason" class="text-xs text-mars-cyan uppercase font-bold block mb-1.5">¿Por qué vendéis este material? *</label>
                    <select id="b2b-sell-reason" class="w-full min-h-[44px] bg-slate-900 border border-mars-cyan p-2.5 text-base sm:text-xs text-white outline-none focus:border-white">
                        ${sellReasonOptionsHtml}
                    </select>
                </div>
                <div>
                    <label for="b2b-sell-price" class="text-xs text-mars-yellow uppercase font-bold block mb-1.5">Precio Propuesto (000,00 €v) *</label>
                    <div class="flex items-center gap-2">
                        <input type="text" inputmode="decimal" id="b2b-sell-price" value="${defaultPriceFmt}" placeholder="000,00" oninput="this.dataset.edited='1'; if (ui.sanitizeB2BPriceInput) ui.sanitizeB2BPriceInput(this); ui.updateSellB2BPreview(${unitCost.toFixed(4)}); ui.validateB2BPrice(this);" class="flex-1 min-h-[44px] bg-slate-900 border border-mars-yellow p-2.5 text-base sm:text-sm text-mars-green font-mono font-bold outline-none">
                        <span class="px-3 py-2.5 min-h-[44px] flex items-center bg-slate-950 border border-slate-700 text-mars-yellow font-mono font-bold text-sm">€v</span>
                    </div>
                    <p id="b2b-sell-preview" class="text-[11px] text-slate-300 font-mono mt-1">Coste original (${qty} ud): <strong class="text-mars-cyan">${totalOrigCost.toFixed(2)} €v</strong> · Precio unitario B2B: <strong class="text-mars-green">${(defaultPrice / qty).toFixed(2)} €v/ud</strong></p>
                    <p class="text-[10px] text-slate-400 mt-0.5">Solo números y coma decimal (de 0,10 a 999,99 €v).</p>
                </div>
            </div>
        `;
        const actions = `<button type="button" id="btn-confirm-b2b" onclick="ui.confirmSellB2B('${this.escapeJsArg(orderId)}', ${Number(itemIdx)})" class="min-h-[44px] bg-mars-yellow text-black px-5 py-2.5 text-xs font-black uppercase hover:bg-white transition-all">Proponer Venta a Finanzas</button>`;
        this.showModal(item.b2bStatus === 'RECHAZADO_FINANZAS' ? "Reajustar Propuesta B2B" : "Proponer Venta 2.ª mano a Finanzas", html, actions);
    },

    async confirmSellB2B(orderId, itemIdx, skipConfirm = false) {
        if (!state.user || state.user.admin) return;
        const co = state.data.companies[state.user.coId];
        if (!co || !co.orders) return;
        if (this.getEffectiveRole(co) !== 'TECNICO') {
            return this.notify("Solo el Departamento Técnico (I+D) o su Auxiliar vinculado puede proponer ventas en 2.ª mano.", "warning");
        }

        const elPrice = document.getElementById('b2b-sell-price');
        const elQty = document.getElementById('b2b-sell-qty');
        const elReason = document.getElementById('b2b-sell-reason');
        if (!elPrice || !elReason) return;

        const priceNormStr = String(elPrice.value || '').trim().replace(',', '.');
        const priceRaw = parseFloat(priceNormStr);
        if (!/^\d{1,3}(\.\d{1,2})?$/.test(priceNormStr) || !Number.isFinite(priceRaw) || priceRaw < 0.10 || priceRaw > 999.99) {
            return this.notify("Introduce un precio válido en formato 000,00 €v (entre 0,10 y 999,99 €v).", "warning");
        }
        const price = Math.round(priceRaw * 100) / 100;

        const sellReasons = (typeof B2B_SELL_REASONS_DEF !== 'undefined' && Array.isArray(B2B_SELL_REASONS_DEF))
            ? B2B_SELL_REASONS_DEF
            : [];
        const sellReason = String(elReason.value || '').trim();
        if (!sellReason || (sellReasons.length > 0 && !sellReasons.includes(sellReason))) {
            return this.notify("Selecciona un motivo de venta válido.", "warning");
        }

        const ord = co.orders.find(o => String(o.id) === String(orderId));
        if (!ord || !ord.items || !ord.items[itemIdx]) return;
        const origItem = ord.items[itemIdx];
        if (['EN_VENTA', 'VENDIDO', 'EN_ADUANA', 'PENDIENTE_FINANZAS'].includes(origItem.b2bStatus)) {
            return this.notify("Este lote ya tiene una operación de 2.ª mano activa o vendida.", "error");
        }
        const totalQty = Number(origItem.qty) || 1;
        const sellQty = elQty ? parseInt(elQty.value, 10) : totalQty;
        if (isNaN(sellQty) || sellQty < 1 || sellQty > totalQty) {
            return this.notify(`Cantidad a vender inválida (1–${totalQty}).`, "warning");
        }
        const minLotPrice = Math.max(0.10, Math.round(0.01 * sellQty * 100) / 100);
        if (price < minLotPrice) {
            return this.notify(`El precio mínimo del lote es de ${minLotPrice.toFixed(2)} €v (al menos 0.01 €v por unidad).`, "warning");
        }

        const sellItemKey = `${orderId}-${itemIdx}`;
        const isInBom = Array.isArray(co.bom) && co.bom.includes(sellItemKey);
        const removesFromRocket = isInBom && sellQty === totalQty;
        const doExecuteSellB2B = async () => {
            if (this.acquireActionLock && !this.acquireActionLock(`tech-sell-b2b-${orderId}-${itemIdx}`, 1500)) return;

            if (typeof state.executeB2BAction === 'function') {
                const res = await state.executeB2BAction('PROPOSE_B2B_OFFER', {
                    orderId: String(orderId),
                    itemIdx: Number(itemIdx),
                    sellQty,
                    price,
                    sellReason
                });
                if (!res || !res.ok) {
                    this.render();
                    return this.notify(`❌ ${res?.error || 'No se pudo enviar la propuesta B2B al servidor.'}`, "error");
                }
                telemetry.log("PROPUESTA B2B CREADA", `I+D propuso vender ${origItem.name} (x${sellQty}) por ${price}€v`);
                this.closeModal();
                this.notify(`✅ Propuesta de venta B2B de "${origItem.name}" (x${sellQty}) enviada a Finanzas.`, "success");
                this.render();
                return;
            }

            const prevItems = ord.items.map(it => it ? { ...it } : it);
            const prevBom = Array.isArray(co.bom) ? [...co.bom] : [];
            const prevBomUpdatedAt = co.bomUpdatedAt;
            const prevOrdUpdatedAt = ord.updatedAt;
            const prevCoUpdatedAt = co.updatedAt;

            state.data.b2bMarket = state.data.b2bMarket || [];
            const wasRejectedFin = origItem.b2bStatus === 'RECHAZADO_FINANZAS';
            const origItemKey = `${orderId}-${Number(itemIdx)}`;
            const predictedTargetIdx = sellQty < totalQty ? ord.items.length : Number(itemIdx);
            const predictedItemKey = `${orderId}-${predictedTargetIdx}`;
            let existingOffer = state.data.b2bMarket.find(o => o.sourceOrderKey === predictedItemKey && o.sellerCoId === state.user.coId);
            if (!existingOffer && wasRejectedFin && sellQty < totalQty) {
                existingOffer = state.data.b2bMarket.find(o => o.sourceOrderKey === origItemKey && o.sellerCoId === state.user.coId && o.status === 'RECHAZADO_FINANZAS');
            }
            const prevOfferSnap = existingOffer ? { ...existingOffer } : null;
            const createdNewOfferId = !existingOffer ? ('LST-' + Date.now()) : null;

            let targetItem = origItem;
            let targetIdx = Number(itemIdx);

            if (sellQty < totalQty) {
                // Venta parcial: conservar las unidades restantes en su línea original (y en el BOM si estaban marcadas)
                origItem.qty = totalQty - sellQty;
                const splitItem = {
                    ...origItem,
                    qty: sellQty
                };
                if (origItem.lineTotal !== undefined && origItem.lineTotal !== null && Number.isFinite(Number(origItem.lineTotal)) && Number(origItem.lineTotal) > 0) {
                    const origLt = Math.round(Number(origItem.lineTotal) * 100) / 100;
                    const splitLt = Math.round(origLt * (sellQty / totalQty) * 100) / 100;
                    const remLt = Math.round((origLt - splitLt) * 100) / 100;
                    origItem.lineTotal = remLt;
                    splitItem.lineTotal = splitLt;
                }
                if (wasRejectedFin) {
                    delete origItem.b2bStatus;
                    delete origItem.b2bProposedPrice;
                    delete origItem.b2bSuggestedPrice;
                    delete origItem.b2bRejectReason;
                    delete origItem.b2bBuyerCoId;
                    delete origItem.b2bBuyerName;
                }
                delete splitItem.b2bStatus;
                delete splitItem.b2bProposedPrice;
                delete splitItem.b2bSuggestedPrice;
                delete splitItem.b2bRejectReason;
                delete splitItem.b2bBuyerCoId;
                delete splitItem.b2bBuyerName;
                ord.items.push(splitItem);
                targetIdx = ord.items.length - 1;
                targetItem = splitItem;
            }

            const itemKey = `${orderId}-${targetIdx}`;
            if (sellQty === totalQty) {
                co.bom = (co.bom || []).filter(k => k !== itemKey);
                co.bomUpdatedAt = Math.max(Date.now(), Number(co.bomUpdatedAt || 0) + 1);
            }
            targetItem.b2bStatus = 'PENDIENTE_FINANZAS';
            targetItem.b2bProposedPrice = price;
            targetItem.b2bSellReason = sellReason;
            targetItem.b2bDriveUrl = '';
            delete targetItem.b2bRejectReason;

            const rawTargetItemId = String(targetItem.catalogItemId || targetItem.id || '').trim();
            const targetItemId = (rawTargetItemId && rawTargetItemId.toUpperCase() !== 'B2B-ITEM') ? rawTargetItemId : '';

            let offer = existingOffer;
            if (!offer) {
                offer = {
                    id: createdNewOfferId,
                    sellerCoId: state.user.coId,
                    sellerName: co.name,
                    itemId: targetItemId,
                    itemName: targetItem.name,
                    category: targetItem.category || 'Componente',
                    qty: sellQty,
                    price: price,
                    driveUrl: '',
                    sellReason: sellReason,
                    obs: sellReason,
                    notes: sellReason,
                    status: 'PENDIENTE_FINANZAS',
                    sourceOrderKey: itemKey,
                    date: new Date().toLocaleDateString(),
                    timestamp: Date.now(),
                    updatedAt: Date.now()
                };
                state.data.b2bMarket.unshift(offer);
            } else {
                offer.itemId = targetItemId;
                offer.sourceOrderKey = itemKey;
                offer.qty = sellQty;
                offer.price = price;
                offer.driveUrl = '';
                offer.sellReason = sellReason;
                offer.obs = sellReason;
                offer.notes = sellReason;
                offer.status = 'PENDIENTE_FINANZAS';
                offer.rejectReason = null;
                offer.updatedAt = Date.now();
            }

            const nowSell = Date.now();
            ord.updatedAt = nowSell;
            co.updatedAt = nowSell;
            if (typeof state.saveLocalOnly === 'function') state.saveLocalOnly();

            const ok = (typeof state.pushToCloud === 'function') ? await state.pushToCloud(false) : true;
            if (ok === false) {
                ord.items = prevItems;
                co.bom = prevBom;
                co.bomUpdatedAt = prevBomUpdatedAt;
                ord.updatedAt = prevOrdUpdatedAt;
                co.updatedAt = prevCoUpdatedAt;
                if (createdNewOfferId) {
                    state.data.b2bMarket = (state.data.b2bMarket || []).filter(o => o.id !== createdNewOfferId);
                } else if (prevOfferSnap && existingOffer) {
                    Object.assign(existingOffer, prevOfferSnap);
                }
                if (typeof state.saveLocalOnly === 'function') state.saveLocalOnly();
                return this.notify("❌ No se pudo enviar la propuesta B2B al servidor. Revisa tu conexión e inténtalo de nuevo.", "error");
            }

            ui.pushNotification(state.user.coId, 'FINANZAS', `I+D propone venta B2B de "${targetItem.name}" (x${sellQty}) por ${price.toFixed(2)} €v. Revisa la propuesta en Órdenes.`, 'info', { view: 'finance' });
            telemetry.log("PROPUESTA B2B", `I+D propone venta B2B: ${targetItem.name} (x${sellQty}) por ${price}€v`);
            state.save(state.user.coId);
            if (sellQty === totalQty && typeof state.syncBomAtomic === 'function') {
                state.syncBomAtomic(state.user.coId);
            }
            this.closeModal();
            this.notify(`✅ Propuesta de venta de "${targetItem.name}" (x${sellQty}) enviada a Finanzas por ${price.toFixed(2)} €v.`, "success");
            this.render();
        };

        if (!skipConfirm && typeof this.confirmAction === 'function') {
            return this.confirmAction(
                '🤝 Confirmar venta de 2.ª mano',
                `Vas a proponer a Finanzas vender ${sellQty} ud de "${origItem.name || 'Pieza'}" por ${price.toFixed(2)} €v.\n${removesFromRocket ? '⚠️ Al vender todas las unidades, esta pieza se retirará de la lista de piezas del cohete.' : 'El lote quedará pendiente de aprobación por Finanzas antes de publicarse.'}`,
                doExecuteSellB2B,
                'Sí, Enviar a Finanzas'
            );
        }
        return doExecuteSellB2B();
    },

    async cancelRejectedB2BSell(orderId, itemIdx) {
        if (!state.user || state.user.admin) return;
        const co = state.data.companies?.[state.user.coId];
        if (!co || !co.orders) return;
        if (this.getEffectiveRole(co) !== 'TECNICO') {
            return this.notify("Solo el Departamento Técnico (I+D) o su Auxiliar vinculado puede devolver esta pieza a stock.", "warning");
        }
        const ord = co.orders.find(o => String(o.id) === String(orderId));
        const item = ord?.items?.[itemIdx];
        if (!ord || !item || item.b2bStatus !== 'RECHAZADO_FINANZAS') return;
        if (this.acquireActionLock && !this.acquireActionLock(`cancel-rej-b2b-${orderId}-${itemIdx}`, 1000)) return;

        if (typeof state.executeB2BAction === 'function') {
            const res = await state.executeB2BAction('CANCEL_REJECTED_B2B_OFFER', {
                orderId: String(orderId),
                itemIdx: Number(itemIdx)
            });
            if (!res || !res.ok) {
                this.render();
                return this.notify(`❌ ${res?.error || 'No se pudo devolver la pieza a stock en el servidor.'}`, "error");
            }
            this.notify(`↩ "${item.name}" devuelto a stock. Ya puedes usarlo en el BOM o separarlo.`, "success");
            this.render();
            return;
        }

        const prevSnap = {
            b2bStatus: item.b2bStatus,
            b2bProposedPrice: item.b2bProposedPrice,
            b2bSuggestedPrice: item.b2bSuggestedPrice,
            b2bRejectReason: item.b2bRejectReason,
            ordUpdatedAt: ord.updatedAt,
            coUpdatedAt: co.updatedAt
        };
        const nowTs = Date.now();
        const itemKey = `${orderId}-${itemIdx}`;
        delete item.b2bStatus;
        delete item.b2bProposedPrice;
        delete item.b2bSuggestedPrice;
        delete item.b2bRejectReason;

        const touchedOffers = [];
        (state.data.b2bMarket || []).forEach(off => {
            if (off && off.sellerCoId === state.user.coId && off.sourceOrderKey === itemKey && off.status === 'RECHAZADO_FINANZAS') {
                touchedOffers.push({ off, status: off.status, updatedAt: off.updatedAt });
                off.status = 'RETIRADO';
                off.updatedAt = nowTs;
            }
        });

        ord.updatedAt = nowTs;
        co.updatedAt = nowTs;
        state.saveLocalOnly();
        const ok = (typeof state.pushToCloud === 'function') ? await state.pushToCloud(false) : true;
        if (ok === false) {
            item.b2bStatus = prevSnap.b2bStatus;
            if (prevSnap.b2bProposedPrice !== undefined) item.b2bProposedPrice = prevSnap.b2bProposedPrice;
            if (prevSnap.b2bSuggestedPrice !== undefined) item.b2bSuggestedPrice = prevSnap.b2bSuggestedPrice;
            if (prevSnap.b2bRejectReason !== undefined) item.b2bRejectReason = prevSnap.b2bRejectReason;
            ord.updatedAt = prevSnap.ordUpdatedAt;
            co.updatedAt = prevSnap.coUpdatedAt;
            touchedOffers.forEach(t => { t.off.status = t.status; t.off.updatedAt = t.updatedAt; });
            state.saveLocalOnly();
            return this.notify("❌ No se pudo sincronizar la devolución a stock con el servidor.", "error");
        }
        state.save(state.user.coId);
        this.notify(`↩ "${item.name}" devuelto a stock. Ya puedes usarlo en el BOM o separarlo.`, "success");
        this.render();
    },

    modalNewFlightTest() {
        if (!state.user) return;
        const co = state.data.companies?.[state.user.coId];
        if (!co) return;
        if (this.getEffectiveRole(co) !== 'TECNICO' && !state.user.admin) {
            return this.notify("Solo el Departamento Técnico (I+D) o su Auxiliar vinculado puede registrar ensayos de vuelo.", "warning");
        }
        const canFlyNow = Boolean(state.user?.admin || (co.launchLicense && co.launchLicense.status === 'APROBADA'));
        if (!canFlyNow) {
            return this.notify("⛔ Banco bloqueado: Requiere Licencia de Lanzamiento AESA tramitada por el CEO y aprobada por Coordinación.", "error");
        }
        const currentBomCost = state.calculateBomCost ? state.calculateBomCost(co) : 0;
        if (!state.user?.admin && currentBomCost <= 0) {
            return this.notify("🔧 Monta tu cohete primero en Taller para fijar el coste base antes de registrar ensayos.", "warning");
        }
        const bottles = (typeof BOTTLE_TYPES_DEF !== 'undefined' ? BOTTLE_TYPES_DEF : [
            "PET 1.5L Lisa Cilíndrica",
            "PET 1.5L Acanalada Reforzada",
            "PET 2.0L Alta Capacidad",
            "PET 1.0L Estándar",
            "PET 0.5L Ligera Suborbital",
            "Fuselaje Bietapa / Empalmado"
        ]);
        const dt = this.renderDriveTestBtnHtml ? this.renderDriveTestBtnHtml('ft-video-url', 'ft-video-perm-check') : { btn: '', checkbox: '' };
        const hasPrevFlights = Array.isArray(co.flightTests) && co.flightTests.length > 0;
        const fIco = (k, c = 'w-4 h-4') => (typeof marsIcon === 'function' ? marsIcon(k, c) : '');
        const html = `
            <div class="space-y-4 text-xs">
                ${hasPrevFlights ? `
                <div class="flex justify-end">
                    <button type="button" onclick="ui.prefillLastFlightTest()" class="min-h-[44px] px-3 py-1.5 bg-slate-900 border border-mars-cyan/60 text-mars-cyan hover:bg-mars-cyan hover:text-black font-bold uppercase text-xs rounded transition-colors inline-flex items-center gap-1.5">${fIco('zap', 'w-4 h-4')}<span>Repetir último vuelo</span></button>
                </div>` : ''}

                <div class="space-y-2.5">
                    <p class="font-orbitron text-mars-yellow text-xs font-bold uppercase">1. Cohete y mezcla</p>
                    <div>
                        <label for="ft-bottle" class="text-xs text-slate-300 uppercase block mb-1">Fuselaje / Botella</label>
                        <select id="ft-bottle" class="min-h-[44px] bg-slate-900 border border-slate-700 p-2.5 text-base sm:text-xs text-white outline-none focus:border-mars-yellow w-full rounded">
                            ${bottles.map(b => `<option value="${this.escapeHTML(b)}">${this.escapeHTML(b)}</option>`).join('')}
                        </select>
                    </div>
                    <div class="grid grid-cols-1 sm:grid-cols-3 gap-2.5 items-end">
                        <div>
                            <label for="ft-nahco3" class="text-xs text-slate-300 uppercase block mb-1">Bicarbonato (g)</label>
                            <input type="text" inputmode="decimal" id="ft-nahco3" oninput="ui.previewFlightEfficiency()" placeholder="Ej: 15,0" onfocus="this.scrollIntoView({ behavior: 'smooth', block: 'center' })" class="min-h-[44px] bg-slate-900 border border-slate-700 p-2.5 text-base sm:text-xs text-white outline-none focus:border-mars-cyan w-full rounded">
                        </div>
                        <div>
                            <label for="ft-vinegar" class="text-xs text-slate-300 uppercase block mb-1">Vinagre (ml)</label>
                            <input type="number" inputmode="numeric" min="1" step="1" id="ft-vinegar" oninput="ui.previewFlightEfficiency()" placeholder="Ej: 150" onfocus="this.scrollIntoView({ behavior: 'smooth', block: 'center' })" class="min-h-[44px] bg-slate-900 border border-slate-700 p-2.5 text-base sm:text-xs text-white outline-none focus:border-mars-cyan w-full rounded">
                        </div>
                        <div>
                            <label for="ft-acid-conc" title="Ver etiqueta del vinagre, ej. 5" class="text-xs text-slate-300 uppercase block mb-1">% Ácido vinagre (ej. 5)</label>
                            <input type="text" inputmode="decimal" value="5" id="ft-acid-conc" oninput="ui.previewFlightEfficiency()" placeholder="Ej: 5" onfocus="this.scrollIntoView({ behavior: 'smooth', block: 'center' })" class="min-h-[44px] bg-slate-900 border border-slate-700 p-2.5 text-base sm:text-xs text-white outline-none focus:border-mars-cyan w-full rounded">
                        </div>
                    </div>
                </div>

                <div class="space-y-2.5 border-t border-slate-800 pt-3">
                    <p class="font-orbitron text-mars-green text-xs font-bold uppercase">2. Altura y coste</p>
                    <div class="grid grid-cols-1 sm:grid-cols-2 gap-2.5 items-end">
                        <div>
                            <label for="ft-height-mm" class="text-xs text-slate-300 uppercase block mb-1">Altura H (mm)</label>
                            <input type="number" inputmode="numeric" min="1" step="1" id="ft-height-mm" oninput="ui.previewFlightEfficiency()" placeholder="Ej: 5850" onfocus="this.scrollIntoView({ behavior: 'smooth', block: 'center' })" class="min-h-[44px] bg-slate-900 border border-mars-green/60 p-2.5 text-base sm:text-xs text-white outline-none focus:border-mars-green font-bold w-full rounded">
                        </div>
                        <div>
                            <label for="ft-cost" class="text-xs text-slate-300 uppercase block mb-1">Coste (€v) ${currentBomCost > 0 ? `<span class="text-cyan-300">(mín. ${currentBomCost.toFixed(2)})</span>` : ''}</label>
                            <input id="ft-cost" type="text" inputmode="decimal" value="${currentBomCost > 0 ? currentBomCost.toFixed(2) : ''}" oninput="ui.previewFlightEfficiency()" placeholder="Coste (€v)" onfocus="this.scrollIntoView({ behavior: 'smooth', block: 'center' })" class="min-h-[44px] bg-slate-900 border border-slate-700 p-2.5 text-base sm:text-xs text-white outline-none focus:border-mars-magenta w-full rounded">
                        </div>
                    </div>
                    ${currentBomCost > 0 ? `<button type="button" onclick="const el=document.getElementById('ft-cost'); if(el){el.value='${currentBomCost.toFixed(2)}'; ui.previewFlightEfficiency();}" class="min-h-[44px] w-full text-xs font-mono px-2.5 py-1.5 bg-cyan-950/60 border border-mars-cyan/50 text-mars-cyan hover:bg-mars-cyan hover:text-black rounded font-bold transition-colors inline-flex items-center justify-center gap-1.5">${fIco('zap', 'w-4 h-4')}<span>Usar coste del cohete (${currentBomCost.toFixed(2)} €v)</span></button>` : ''}
                    <p class="text-xs text-slate-400">Solo calcula E = H / C · No descuenta saldo.</p>
                    <details class="bg-slate-950 border border-slate-800 rounded">
                        <summary class="min-h-[44px] px-3 py-2 cursor-pointer flex items-center justify-between text-xs font-mono text-mars-pink-soft hover:text-white select-none">
                            <span class="inline-flex items-center gap-1.5">${fIco('ruler', 'w-4 h-4')}<span>Mediciones h1 / h2 (opcional)</span></span>
                            <span>▼</span>
                        </summary>
                        <div class="p-3 pt-1 grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                            <div>
                                <label for="ft-trig-h1" class="text-xs text-slate-300 uppercase block mb-1">h1 (mm)</label>
                                <input type="number" inputmode="numeric" min="1" step="1" id="ft-trig-h1" oninput="ui.previewFlightEfficiency()" placeholder="Opcional" onfocus="this.scrollIntoView({ behavior: 'smooth', block: 'center' })" class="min-h-[44px] bg-slate-900 border border-slate-700 p-2 text-base sm:text-xs text-white outline-none focus:border-mars-pink/60 w-full rounded">
                            </div>
                            <div>
                                <label for="ft-trig-h2" class="text-xs text-slate-300 uppercase block mb-1">h2 (mm)</label>
                                <input type="number" inputmode="numeric" min="1" step="1" id="ft-trig-h2" oninput="ui.previewFlightEfficiency()" placeholder="Opcional" onfocus="this.scrollIntoView({ behavior: 'smooth', block: 'center' })" class="min-h-[44px] bg-slate-900 border border-slate-700 p-2 text-base sm:text-xs text-white outline-none focus:border-mars-pink/60 w-full rounded">
                            </div>
                        </div>
                    </details>
                </div>

                <div class="space-y-2 border-t border-slate-800 pt-3">
                    <p class="font-orbitron text-mars-cyan text-xs font-bold uppercase">3. Vídeo en Drive (opcional ahora)</p>
                    <div class="flex flex-col sm:flex-row gap-2">
                        <input aria-label="Enlace de vídeo del ensayo en Google Drive" type="url" id="ft-video-url" onfocus="this.scrollIntoView({ behavior: 'smooth', block: 'center' })" placeholder="https://drive.google.com/..." class="min-h-[44px] flex-1 bg-slate-900 border border-slate-700 p-2.5 text-base sm:text-xs text-white font-mono outline-none focus:border-mars-cyan w-full rounded">
                        ${dt.btn || ''}
                    </div>
                    ${dt.checkbox ? `<div>${dt.checkbox}</div>` : ''}
                    <p class="text-xs text-slate-400">Obligatorio para verificar E en Liga y medallas.</p>
                </div>

                <div id="ft-live-preview" class="text-xs font-mono text-slate-300 bg-slate-950 border border-slate-800 px-3 py-2.5 rounded">
                    <span class="inline-flex items-center gap-1.5 align-middle">${fIco('zap', 'w-4 h-4 text-mars-cyan')}<span>Pre-cálculo en vivo:</span></span> <span class="text-slate-400">Introduce Coste (&gt; 0) y Altura (mm) para estimar E = H / C</span>
                </div>
            </div>`;
        const actions = `<button type="button" id="btn-submit-flight-test" onclick="ui.submitFlightTest()" class="min-h-[44px] bg-mars-cyan text-black px-5 py-2.5 text-xs font-black uppercase hover:bg-white transition-colors rounded inline-flex items-center justify-center gap-1.5">${fIco('rocket', 'w-4 h-4')}<span>Registrar Vuelo</span></button>`;
        this.showModal("Registrar Nuevo Vuelo", html, actions);
    },

    prefillLastFlightTest() {
        if (!state.user) return;
        const co = state.data.companies?.[state.user.coId];
        if (!co || !Array.isArray(co.flightTests) || co.flightTests.length === 0) {
            return this.notify("No hay ningún ensayo previo que repetir.", "info");
        }
        const last = co.flightTests[0];
        const elBottle = document.getElementById('ft-bottle');
        const elNahco3 = document.getElementById('ft-nahco3');
        const elVinegar = document.getElementById('ft-vinegar');
        const elConc = document.getElementById('ft-acid-conc');
        const elCost = document.getElementById('ft-cost');
        const elHeight = document.getElementById('ft-height-mm');
        if (elBottle && last.bottle) {
            const hasOpt = Array.from(elBottle.options || []).some(o => o.value === last.bottle);
            if (hasOpt) elBottle.value = last.bottle;
        }
        if (elNahco3) elNahco3.value = Number(last.naHCO3 || last.nahco3 || last.weightG || 0) || '';
        if (elVinegar) elVinegar.value = Number(last.vinegar || last.waterMl || 0) || '';
        if (elConc && last.acidConcPct !== undefined && last.acidConcPct !== null && Number(last.acidConcPct) > 0) {
            elConc.value = Number(last.acidConcPct);
        }
        const bomFloor = state.calculateBomCost ? state.calculateBomCost(co) : 0;
        const loadedCost = Math.max(Number(last.costEurV || 0), bomFloor);
        if (elCost) elCost.value = loadedCost > 0 ? loadedCost.toFixed(2) : '';
        if (this.previewFlightEfficiency) this.previewFlightEfficiency();
        if (elHeight) elHeight.focus();
        this.notify("⚡ Último ensayo cargado. Introduce la nueva Altura H (mm).", "success");
    },

    modalEditFlightTest(flightId) {
        if (!state.user) return;
        const co = state.data.companies?.[state.user.coId];
        if (!co || !Array.isArray(co.flightTests)) return;
        if (this.getEffectiveRole(co) !== 'TECNICO' && !state.user.admin) {
            return this.notify("Solo el Departamento Técnico (I+D) o su Auxiliar vinculado puede editar ensayos de vuelo.", "warning");
        }
        const f = co.flightTests.find(x => String(x.id) === String(flightId));
        if (!f) return this.notify("Ensayo de vuelo no localizado.", "error");
        if (f.verified && !state.user?.admin) {
            return this.notify("🔒 Este ensayo ya fue verificado por el docente y es inmutable.", "warning");
        }
        const bottles = (typeof BOTTLE_TYPES_DEF !== 'undefined' ? BOTTLE_TYPES_DEF : [
            "PET 1.5L Lisa Cilíndrica",
            "PET 1.5L Acanalada Reforzada",
            "PET 2.0L Alta Capacidad",
            "PET 1.0L Estándar",
            "PET 0.5L Ligera Suborbital",
            "Fuselaje Bietapa / Empalmado"
        ]);
        const curBottle = f.bottle || bottles[0];
        const naVal = !isNaN(Number(f.naHCO3)) ? Number(f.naHCO3) : (!isNaN(Number(f.nahco3)) ? Number(f.nahco3) : (!isNaN(Number(f.weightG)) ? Number(f.weightG) : 15));
        const vinVal = !isNaN(Number(f.vinegar)) ? Number(f.vinegar) : (!isNaN(Number(f.waterMl)) ? Number(f.waterMl) : 150);
        const costVal = !isNaN(Number(f.costEurV)) ? Number(f.costEurV) : 1;
        const hMm = !isNaN(Number(f.heightMm)) ? Number(f.heightMm) : (!isNaN(Number(f.heightM)) ? Number(f.heightM) * 1000 : 100);
        const bomFloor = state.calculateBomCost ? state.calculateBomCost(co) : 0;
        const bottleOpts = bottles.includes(curBottle) ? bottles : [curBottle, ...bottles];
        const fIco = (k, c = 'w-4 h-4') => (typeof marsIcon === 'function' ? marsIcon(k, c) : '');
        const html = `
            <div class="space-y-3 font-sans text-xs">
                <div>
                    <label for="edit-ft-bottle" class="text-slate-300 uppercase font-bold block mb-1">Fuselaje / Botella</label>
                    <select id="edit-ft-bottle" class="w-full min-h-[44px] bg-slate-900 border border-slate-700 p-2.5 text-base sm:text-xs text-white outline-none focus:border-mars-yellow">
                        ${bottleOpts.map(b => `<option value="${this.escapeHTML(b)}" ${b === curBottle ? 'selected' : ''}>${this.escapeHTML(b)}</option>`).join('')}
                    </select>
                </div>
                <div class="grid grid-cols-1 sm:grid-cols-2 gap-3 items-end">
                    <div>
                        <label for="edit-ft-nahco3" class="text-slate-300 uppercase font-bold block mb-1">Bicarbonato (g)</label>
                        <input type="text" id="edit-ft-nahco3" inputmode="decimal" value="${naVal}" onfocus="this.scrollIntoView({ behavior: 'smooth', block: 'center' })" class="w-full min-h-[44px] bg-slate-900 border border-slate-700 p-2.5 text-base sm:text-xs text-white outline-none focus:border-mars-cyan">
                    </div>
                    <div>
                        <label for="edit-ft-vinegar" class="text-slate-300 uppercase font-bold block mb-1">Vinagre (ml)</label>
                        <input type="number" id="edit-ft-vinegar" inputmode="numeric" min="1" step="1" value="${vinVal}" onfocus="this.scrollIntoView({ behavior: 'smooth', block: 'center' })" class="w-full min-h-[44px] bg-slate-900 border border-slate-700 p-2.5 text-base sm:text-xs text-white outline-none focus:border-mars-cyan">
                    </div>
                    <div>
                        <label for="edit-ft-cost" class="text-slate-300 uppercase font-bold block mb-1">Coste (€v) ${bomFloor > 0 ? `<span class="text-cyan-300">(mín. cohete ${bomFloor.toFixed(2)})</span>` : ''}</label>
                        <input type="text" id="edit-ft-cost" inputmode="decimal" value="${costVal}" onfocus="this.scrollIntoView({ behavior: 'smooth', block: 'center' })" oninput="const w=document.getElementById('edit-ft-cost-warn'); if(w){const v=parseFloat(String(this.value||'').replace(',','.')); w.classList.toggle('hidden', !(${bomFloor > 0 && !state.user?.admin ? 'true' : 'false'} && Number.isFinite(v) && v < ${bomFloor.toFixed(2)}));}" class="w-full min-h-[44px] bg-slate-900 border border-slate-700 p-2.5 text-base sm:text-xs text-white outline-none focus:border-mars-magenta">
                    </div>
                    <div>
                        <label for="edit-ft-height" class="text-slate-300 uppercase font-bold block mb-1">Altura H (mm)</label>
                        <input type="number" id="edit-ft-height" inputmode="numeric" min="1" step="1" value="${hMm.toFixed(0)}" onfocus="this.scrollIntoView({ behavior: 'smooth', block: 'center' })" class="w-full min-h-[44px] bg-slate-900 border border-slate-700 p-2.5 text-base sm:text-xs text-white outline-none focus:border-mars-green">
                    </div>
                    <div>
                        <label for="edit-ft-acid-conc" title="Ver etiqueta del vinagre, ej. 5" class="text-slate-300 uppercase font-bold block mb-1">% Ácido vinagre (ej. 5)</label>
                        <input type="text" id="edit-ft-acid-conc" inputmode="decimal" value="${Number(f.acidConcPct || 5)}" onfocus="this.scrollIntoView({ behavior: 'smooth', block: 'center' })" class="w-full min-h-[44px] bg-slate-900 border border-slate-700 p-2.5 text-base sm:text-xs text-white outline-none focus:border-mars-cyan">
                    </div>
                </div>
                <p id="edit-ft-cost-warn" class="${(bomFloor > 0 && !state.user?.admin && costVal < bomFloor) ? '' : 'hidden '}text-[11px] text-red-300 font-sans">⛔ No puede ser inferior al coste de tus piezas (${bomFloor.toFixed(2)} €v).</p>
                ${bomFloor > 0 ? `<button type="button" onclick="const el=document.getElementById('edit-ft-cost'); if(el){el.value='${bomFloor.toFixed(2)}'; el.dispatchEvent(new Event('input'));}" class="min-h-[44px] w-full text-xs font-mono px-2.5 py-1.5 bg-cyan-950/60 border border-mars-cyan/50 text-mars-cyan hover:bg-mars-cyan hover:text-black rounded font-bold transition-colors inline-flex items-center justify-center gap-1.5">${fIco('zap', 'w-4 h-4')}<span>Usar coste del cohete (${bomFloor.toFixed(2)} €v)</span></button>` : ''}
                <details class="bg-slate-950 border border-slate-800 rounded">
                    <summary class="min-h-[44px] px-3 py-2 cursor-pointer flex items-center justify-between text-xs font-mono text-mars-pink-soft hover:text-white select-none">
                        <span class="inline-flex items-center gap-1.5">${fIco('ruler', 'w-4 h-4')}<span>Mediciones h1 / h2 (opcional)</span></span>
                        <span>▼</span>
                    </summary>
                    <div class="p-3 pt-1 space-y-2">
                        <p class="text-[11px] font-sans text-slate-400">Dos mediciones de altura del mismo vuelo en mm, opcional.</p>
                        <div class="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                            <div>
                                <label for="edit-ft-trig-h1" class="text-slate-300 uppercase font-bold block mb-1">h1 (mm)</label>
                                <input type="number" id="edit-ft-trig-h1" inputmode="numeric" min="1" step="1" value="${f.trigH1Mm ? Number(f.trigH1Mm).toFixed(0) : ''}" onfocus="this.scrollIntoView({ behavior: 'smooth', block: 'center' })" placeholder="Opcional" class="w-full min-h-[44px] bg-slate-900 border border-slate-700 p-2.5 text-base sm:text-xs text-white outline-none focus:border-mars-pink/60">
                            </div>
                            <div>
                                <label for="edit-ft-trig-h2" class="text-slate-300 uppercase font-bold block mb-1">h2 (mm)</label>
                                <input type="number" id="edit-ft-trig-h2" inputmode="numeric" min="1" step="1" value="${f.trigH2Mm ? Number(f.trigH2Mm).toFixed(0) : ''}" onfocus="this.scrollIntoView({ behavior: 'smooth', block: 'center' })" placeholder="Opcional" class="w-full min-h-[44px] bg-slate-900 border border-slate-700 p-2.5 text-base sm:text-xs text-white outline-none focus:border-mars-pink/60">
                            </div>
                        </div>
                    </div>
                </details>
            </div>`;
        const actions = `<button type="button" onclick="ui.saveEditedFlightTest('${this.escapeJsArg(String(f.id))}')" class="min-h-[44px] bg-mars-yellow text-black px-5 py-2.5 text-xs font-black uppercase hover:bg-white transition-colors inline-flex items-center justify-center gap-1.5">${fIco('save', 'w-4 h-4')}<span>Guardar Cambios</span></button>`;
        this.showModal("Editar Ensayo de Vuelo", html, actions);
    },

    async saveEditedFlightTest(flightId) {
        if (!state.user) return;
        const co = state.data.companies?.[state.user.coId];
        if (!co || (this.getEffectiveRole(co) !== 'TECNICO' && !state.user.admin)) return;
        const fPrev = (co.flightTests || []).find(x => String(x.id) === String(flightId));
        if (fPrev && fPrev.verified && !state.user?.admin) {
            return this.notify("🔒 Este ensayo ya fue verificado por el docente y es inmutable.", "warning");
        }
        const elBottle = document.getElementById('edit-ft-bottle');
        const elNa = document.getElementById('edit-ft-nahco3');
        const elVin = document.getElementById('edit-ft-vinegar');
        const elCost = document.getElementById('edit-ft-cost');
        const elH = document.getElementById('edit-ft-height');
        if (!elBottle || !elNa || !elVin || !elCost || !elH) return;
        const rawNaE = String(elNa.value || '').trim().replace(',', '.');
        const rawVinE = String(elVin.value || '').trim().replace(',', '.');
        const rawCostE = String(elCost.value || '').trim().replace(',', '.');
        const rawHE = String(elH.value || '').trim().replace(',', '.');
        const strictEditNum = /^[0-9]+(\.[0-9]+)?$/;
        if (!strictEditNum.test(rawNaE) || !strictEditNum.test(rawVinE)) {
            return this.notify("Masa (bicarbonato) y volumen (vinagre) deben ser números positivos (puedes usar punto o coma).", "error");
        }
        if (!strictEditNum.test(rawCostE) || !strictEditNum.test(rawHE)) {
            return this.notify("Coste y altura deben ser números positivos (sin texto ni notación científica).", "error");
        }
        const na = parseFloat(rawNaE);
        const vin = parseFloat(rawVinE);
        const cost = parseFloat(rawCostE);
        const hMm = parseFloat(rawHE);
        const bomFloor = state.calculateBomCost ? state.calculateBomCost(co) : 0;
        if (!state.user?.admin && bomFloor <= 0) {
            return this.notify("Debes tener tu prototipo (piezas del cohete > 0 €v) marcado en Taller antes de editar un ensayo de vuelo.", "warning");
        }
        if (!Number.isFinite(na) || na <= 0 || !Number.isFinite(vin) || vin <= 0) {
            return this.notify("Masa (NaHCO3) y volumen (vinagre) deben ser mayores que cero.", "error");
        }
        if (!Number.isFinite(cost) || cost < 0.01 || cost > 1000000) {
            return this.notify("El coste del ensayo debe estar entre 0.01 y 1.000.000 €v.", "error");
        }
        if (bomFloor > 0 && !state.user?.admin && cost < bomFloor) {
            return this.notify(`El coste del ensayo (${cost.toFixed(2)} €v) no puede ser inferior al coste de tu lista de piezas (${bomFloor.toFixed(2)} €v).`, "warning");
        }
        if (!Number.isFinite(hMm) || hMm <= 0 || hMm > 500000) {
            return this.notify("La altura debe estar entre 1 y 500.000 mm.", "error");
        }
        const elConcE = document.getElementById('edit-ft-acid-conc');
        const rawConcE = elConcE ? String(elConcE.value || '').trim().replace(',', '.') : '';
        if (rawConcE && !strictEditNum.test(rawConcE)) {
            return this.notify("El % de ácido del vinagre debe ser un número positivo (ej. 5).", "warning");
        }
        if (this.acquireActionLock && !this.acquireActionLock('edit-ft-' + flightId, 1000)) return;
        const elH1E = document.getElementById('edit-ft-trig-h1');
        const elH2E = document.getElementById('edit-ft-trig-h2');
        const concE = elConcE ? parseFloat(String(elConcE.value || '').replace(',', '.')) : NaN;
        const h1E = elH1E ? parseFloat(String(elH1E.value || '').replace(',', '.')) : NaN;
        const h2E = elH2E ? parseFloat(String(elH2E.value || '').replace(',', '.')) : NaN;
        const acidConcPct = (Number.isFinite(concE) && concE > 0 && concE <= 100) ? concE : null;
        const stoichDevPct = (acidConcPct !== null && typeof gamification !== 'undefined' && gamification.calcStoichiometryDeviationPct)
            ? gamification.calcStoichiometryDeviationPct(na, vin, acidConcPct)
            : null;
        const trigH1Mm = (Number.isFinite(h1E) && h1E > 0) ? h1E : null;
        const trigH2Mm = (Number.isFinite(h2E) && h2E > 0) ? h2E : null;
        const trigDevPct = (trigH1Mm !== null && trigH2Mm !== null && typeof gamification !== 'undefined' && gamification.calcTrigDeviationPct)
            ? gamification.calcTrigDeviationPct(trigH1Mm, trigH2Mm)
            : null;
        const prevFlights = JSON.parse(JSON.stringify(co.flightTests || []));
        const prevUpdatedAt = co.updatedAt;
        const updated = state.updateFlightTest(state.user.coId, flightId, {
            bottle: this.cleanInput(elBottle.value),
            naHCO3: na,
            vinegar: vin,
            costEurV: cost,
            heightMm: hMm,
            acidConcPct,
            stoichDevPct,
            trigH1Mm,
            trigH2Mm,
            trigDevPct
        }, { skipPush: true });
        if (!updated) return this.notify("No se pudo actualizar el ensayo.", "error");
        const coId = state.user.coId;
        const synced = (typeof state.pushToCloud === 'function') ? await state.pushToCloud(false) : true;
        if (synced === false) {
            const coFresh = state.data.companies?.[coId];
            if (coFresh) {
                coFresh.flightTests = prevFlights;
                coFresh.updatedAt = prevUpdatedAt;
            }
            if (typeof state._markUnsyncedDirty === 'function') state._markUnsyncedDirty(false);
            state.saveLocalOnly();
            this.render();
            return this.notify("❌ No se pudo guardar el ensayo editado en el servidor. Comprueba tu conexión.", "error");
        }
        telemetry.log("EDICION VUELO", `Ensayo ${flightId} actualizado: H=${hMm}mm, E=${updated.efficiency.toFixed(2)}`);
        this.closeModal();
        this.notify("✅ Ensayo actualizado y eficiencia E recalculada.", "success");
        this.render();
    },

    deleteFlightTest(flightId) {
        if (!state.user) return;
        const coId = state.user.coId;
        const co = state.data.companies?.[coId];
        if (!co || (this.getEffectiveRole(co) !== 'TECNICO' && !state.user.admin)) return;
        const f = (co.flightTests || []).find(x => String(x.id) === String(flightId));
        if (!f) return;
        if (f.verified && !state.user?.admin) {
            return this.notify("🔒 No puedes eliminar un ensayo ya verificado por el profesorado.", "warning");
        }
        const doDelete = async () => {
            if (this.acquireActionLock && !this.acquireActionLock('del-ft-' + flightId, 1000)) return;
            const coCur = state.data.companies?.[coId];
            if (!coCur) return;
            const prevFlights = JSON.parse(JSON.stringify(coCur.flightTests || []));
            const prevDelIds = Array.isArray(coCur.deletedFlightTestIds) ? [...coCur.deletedFlightTestIds] : [];
            const prevUpdatedAt = coCur.updatedAt;
            if (state.deleteFlightTest(coId, flightId, { skipPush: true })) {
                const synced = (typeof state.pushToCloud === 'function') ? await state.pushToCloud(false) : true;
                if (synced === false) {
                    const coFresh = state.data.companies?.[coId];
                    if (coFresh) {
                        coFresh.flightTests = prevFlights;
                        coFresh.deletedFlightTestIds = prevDelIds;
                        coFresh.updatedAt = prevUpdatedAt;
                    }
                    if (typeof state._markUnsyncedDirty === 'function') state._markUnsyncedDirty(false);
                    state.saveLocalOnly();
                    this.render();
                    return this.notify("❌ No se pudo eliminar el ensayo en el servidor. Comprueba tu conexión.", "error");
                }
                telemetry.log("BAJA VUELO", `Eliminado ensayo ${f.bottle || ''} (${flightId})`);
                this.notify("🗑️ Ensayo eliminado del banco de pruebas.", "info");
                this.render();
            }
        };
        if (this.confirmAction) {
            this.confirmAction("Eliminar Ensayo de Vuelo", `¿Seguro que deseas borrar el ensayo "${f.bottle || 'Prototipo'}" (${Number(f.heightMm || 0).toFixed(0)} mm)?`, doDelete, "🗑️ Eliminar Ensayo", true);
        } else {
            doDelete();
        }
    },

    async submitFlightTest() {
        if (!state.user) return;
        const co = state.data.companies[state.user.coId];
        if (!co) return auth.logout();
        if (this.getEffectiveRole(co) !== 'TECNICO' && !state.user.admin) {
            return this.notify("Solo el Departamento Técnico (I+D) o su Auxiliar vinculado puede registrar ensayos de vuelo.", "warning");
        }

        if (!state.user?.admin && (!co.launchLicense || co.launchLicense.status !== 'APROBADA')) {
            return this.notify("⛔ Lanzamiento bloqueado: Se requiere el Permiso de Vuelo (AESA) tramitado por el CEO y validado por Coordinación.", "error");
        }
        const currentBomCost = state.calculateBomCost ? state.calculateBomCost(co) : 0;
        if (!state.user?.admin && currentBomCost <= 0) {
            return this.notify("🔧 Antes de registrar un vuelo debes montar la lista de piezas del cohete en Taller.", "warning");
        }

        const elBottle = document.getElementById('ft-bottle');
        const elNahco3 = document.getElementById('ft-nahco3');
        const elVinegar = document.getElementById('ft-vinegar');
        const elCost = document.getElementById('ft-cost');
        const elHeightMm = document.getElementById('ft-height-mm');
        const elVideoUrl = document.getElementById('ft-video-url');
        
        if (!elBottle || !elNahco3 || !elVinegar || !elCost || !elHeightMm) return; 

        const focusInvalid = (fieldEl) => {
            if (!fieldEl) return;
            if (this.highlightInvalidField) this.highlightInvalidField('', fieldEl);
            if (typeof fieldEl.scrollIntoView === 'function') fieldEl.scrollIntoView({ behavior: 'smooth', block: 'center' });
            if (typeof fieldEl.focus === 'function') fieldEl.focus();
        };

        const bottle = this.cleanInput(elBottle.value);
        const rawNahco3 = String(elNahco3.value || '').trim().replace(',', '.');
        const rawVinegar = String(elVinegar.value || '').trim().replace(',', '.');
        const rawCost = String(elCost.value || '').trim().replace(',', '.');
        const rawHeight = String(elHeightMm.value || '').trim().replace(',', '.');
        const rawVideoUrl = elVideoUrl ? this.cleanInput(elVideoUrl.value).trim() : '';

        // Controlar que las entradas de masa (NaHCO3) y volumen (CH3COOH) rechacen números negativos o cadenas con caracteres alfanuméricos no numéricos
        const strictNumPattern = /^[0-9]+(\.[0-9]+)?$/;
        if (!strictNumPattern.test(rawNahco3)) {
            focusInvalid(elNahco3);
            return this.notify("La masa de NaHCO3 debe ser un valor numérico estrictamente positivo (puedes usar punto o coma decimal).", "error");
        }
        if (!strictNumPattern.test(rawVinegar)) {
            focusInvalid(elVinegar);
            return this.notify("El volumen de vinagre (CH3COOH) debe ser un valor numérico estrictamente positivo (punto o coma decimal).", "error");
        }

        if (!strictNumPattern.test(rawCost)) {
            focusInvalid(elCost);
            return this.notify("El coste del ensayo debe ser un valor numérico positivo (sin notación científica).", "error");
        }
        if (!strictNumPattern.test(rawHeight)) {
            focusInvalid(elHeightMm);
            return this.notify("La altura alcanzada debe ser un valor numérico positivo en milímetros.", "error");
        }

        const elConc = document.getElementById('ft-acid-conc');
        const rawConcCheck = elConc ? String(elConc.value || '').trim().replace(',', '.') : '';
        if (rawConcCheck && !strictNumPattern.test(rawConcCheck)) {
            focusInvalid(elConc);
            return this.notify("El % de ácido del vinagre debe ser un número positivo (ej. 5).", "error");
        }

        const naHCO3 = parseFloat(rawNahco3);
        const vinegar = parseFloat(rawVinegar);
        const costEurV = parseFloat(rawCost);
        const heightMm = parseFloat(rawHeight); // <--- v1.0.16: Se registra en milímetros

        if(!bottle || !Number.isFinite(naHCO3) || !Number.isFinite(vinegar) || !Number.isFinite(costEurV) || !Number.isFinite(heightMm)) return this.notify("Rellene todos los datos numéricos del ensayo.", "warning");
        if(naHCO3 <= 0 || vinegar <= 0) return this.notify("La masa y el volumen de reactivos deben ser mayores a cero.", "warning");
        if(this.hasForbiddenWords(bottle, 'Banco de Pruebas (Fuselaje)', elBottle)) return;
        if(costEurV < 0.01 || costEurV > 1000000) {
            focusInvalid(elCost);
            return this.notify("El coste del ensayo debe estar entre 0.01 y 1.000.000 €v.", "warning");
        }
        if (currentBomCost > 0 && !state.user?.admin && costEurV < currentBomCost) {
            focusInvalid(elCost);
            return this.notify(`El coste del ensayo (${costEurV.toFixed(2)} €v) no puede ser inferior al coste actual de tu BOM (${currentBomCost.toFixed(2)} €v).`, "warning");
        }
        if(heightMm <= 0 || heightMm > 500000) {
            focusInvalid(elHeightMm);
            return this.notify("La altura alcanzada debe ser mayor que 0 mm y como máximo 500.000 mm.", "warning");
        }

        if (rawVideoUrl) {
            const videoCheck = this.validateStudentDriveUrl
                ? this.validateStudentDriveUrl(rawVideoUrl, elVideoUrl, { required: false, label: 'el vídeo de cálculo E' })
                : { valid: (typeof GOOGLE_DRIVE_REGEX !== 'undefined' && GOOGLE_DRIVE_REGEX.test(rawVideoUrl)) };
            if (!videoCheck.valid) return;
            if (this.requireDrivePermCheck && !this.requireDrivePermCheck('ft-video-perm-check')) return;
        }

        // Eficiencia: Milímetros por cada € virtual gastado
        const efficiency = heightMm / costEurV;

        // Capturar campos opcionales ANTES de abrir confirmAction (que reemplaza #modal-body)
        const elTrigH1 = document.getElementById('ft-trig-h1');
        const elTrigH2 = document.getElementById('ft-trig-h2');
        const concRaw = rawConcCheck ? parseFloat(rawConcCheck) : NaN;
        const h1Raw = elTrigH1 ? parseFloat(String(elTrigH1.value || '').replace(',', '.')) : NaN;
        const h2Raw = elTrigH2 ? parseFloat(String(elTrigH2.value || '').replace(',', '.')) : NaN;
        const acidConcPct = (Number.isFinite(concRaw) && concRaw > 0 && concRaw <= 100) ? concRaw : null;
        const stoichDevPct = (typeof gamification !== 'undefined' && gamification.calcStoichiometryDeviationPct)
            ? gamification.calcStoichiometryDeviationPct(naHCO3, vinegar, acidConcPct)
            : null;
        const trigH1Mm = (Number.isFinite(h1Raw) && h1Raw > 0) ? h1Raw : null;
        const trigH2Mm = (Number.isFinite(h2Raw) && h2Raw > 0) ? h2Raw : null;
        const trigDevPct = (trigH1Mm !== null && trigH2Mm !== null && typeof gamification !== 'undefined' && gamification.calcTrigDeviationPct)
            ? gamification.calcTrigDeviationPct(trigH1Mm, trigH2Mm)
            : null;

        const doSaveFlight = async () => {
            if (this.acquireActionLock && !this.acquireActionLock('flight-test-' + (state.user.coId || 'co'), 1200)) return;
            const nowTs = Date.now();
            const curPhaseKey = (typeof this.getCurrentPhaseKey === 'function') ? this.getCurrentPhaseKey() : 'II';
            const flightPhase = ['III', 'IV'].includes(String(curPhaseKey || '').toUpperCase())
                ? String(curPhaseKey).toUpperCase()
                : 'II';
            
            const coId = state.user.coId;
            const prevFlights = JSON.parse(JSON.stringify(co.flightTests || []));
            const prevUpdatedAt = co.updatedAt;
            co.flightTests = co.flightTests || [];
            co.flightTests.unshift({
                id: 'FLT-' + nowTs + '-' + Math.random().toString(36).slice(2, 6),
                date: new Date().toLocaleDateString(),
                timestamp: nowTs,
                updatedAt: nowTs,
                phase: flightPhase,
                bottle,
                naHCO3,
                vinegar,
                acidConcPct,
                stoichDevPct,
                trigH1Mm,
                trigH2Mm,
                trigDevPct,
                costEurV,
                heightMm,
                efficiency,
                videoUrl: rawVideoUrl || ''
            });
            co.updatedAt = nowTs;
            state.saveLocalOnly();
            const synced = (typeof state.pushToCloud === 'function') ? await state.pushToCloud(false) : true;
            if (synced === false) {
                const coFresh = state.data.companies?.[coId];
                if (coFresh) {
                    coFresh.flightTests = prevFlights;
                    coFresh.updatedAt = prevUpdatedAt;
                }
                if (typeof state._markUnsyncedDirty === 'function') state._markUnsyncedDirty(false);
                state.saveLocalOnly();
                this.render();
                return this.notify("❌ No se pudo registrar el ensayo de vuelo en el servidor. Comprueba tu conexión.", "error");
            }

            telemetry.log("PRUEBA VUELO", `Registrado H=${heightMm}mm, E=${efficiency.toFixed(2)}${rawVideoUrl ? ' (+Vídeo E)' : ''}`);
            if (typeof this.closeModal === 'function') this.closeModal();
            this.notify(rawVideoUrl ? "✅ Vuelo registrado. Siguiente paso: espera la validación de FyQ / MAT para que cuente en la eficiencia oficial." : "✅ Ensayo de vuelo registrado en el banco de pruebas.", "success");
            this.render();
        };

        return this.runWithDriveAccessGate(rawVideoUrl || '', elVideoUrl, { label: 'el vídeo de vuelo', submitBtnId: 'btn-submit-flight-test' }, () => {
            if (typeof this.confirmAction === 'function') {
                return this.confirmAction(
                    '🚀 Confirmar registro de vuelo',
                    `Fuselaje: ${bottle} · Altura: ${heightMm.toFixed(0)} mm · Coste: ${costEurV.toFixed(2)} €v · E = ${efficiency.toFixed(2)} mm/€v.\nNo descuenta saldo. El profesorado validará las medidas.`,
                    doSaveFlight,
                    'Sí, Guardar Vuelo'
                );
            }
            return doSaveFlight();
        });
    },

    modalAttachFlightVideo(flightId) {
        if (!state.user) return;
        const co = state.data.companies?.[state.user.coId];
        if (!co || !Array.isArray(co.flightTests)) return;
        if (this.getEffectiveRole(co) !== 'TECNICO' && !state.user.admin) {
            return this.notify("Solo el Departamento Técnico (I+D) o su Auxiliar vinculado puede editar vídeos de ensayos.", "warning");
        }
        const f = co.flightTests.find(x => String(x.id) === String(flightId));
        if (!f) return this.notify("Ensayo de vuelo no localizado.", "error");
        if (f.verified && !state.user?.admin) {
            return this.notify("🔒 Este ensayo ya está verificado y su vídeo es inmutable.", "warning");
        }

        const h_mm = !isNaN(Number(f.heightMm)) ? Number(f.heightMm) : (!isNaN(Number(f.heightM)) ? Number(f.heightM) * 1000 : 0);
        const effVal = !isNaN(Number(f.efficiency)) ? Number(f.efficiency) : 0;
        const curVideo = typeof f.videoUrl === 'string' ? f.videoUrl : '';

        const html = `
            <div class="space-y-4 font-sans">
                <div class="bg-slate-900 border border-slate-700 p-3 text-xs space-y-1 rounded">
                    <p class="text-white font-bold uppercase">${this.escapeHTML(f.bottle || 'Prototipo')} (${this.escapeHTML(f.date || '--')})</p>
                    <p class="text-slate-300">Altura: <strong class="text-mars-green">${h_mm.toFixed(0)} mm</strong> | Coste: <strong class="text-mars-magenta">${Number(f.costEurV || 0).toFixed(2)} €v</strong> | Eficiencia E = <strong class="text-mars-yellow">${effVal.toFixed(2)}</strong></p>
                </div>
                <div>
                    <label for="attach-flight-video-url" class="text-xs text-mars-cyan uppercase font-bold block mb-1.5">
                        🎥 Vídeo del vuelo en Drive (opcional para tu diario · necesario para Liga y Medallas)
                    </label>
                    ${(() => {
                        const dt = this.renderDriveTestBtnHtml ? this.renderDriveTestBtnHtml('attach-flight-video-url', 'attach-flight-video-perm-check') : { btn: '', checkbox: '' };
                        return `
                        <div class="flex flex-col sm:flex-row gap-2">
                            <input type="url" id="attach-flight-video-url" value="${this.escapeHTML(curVideo)}" onfocus="this.scrollIntoView({ behavior: 'smooth', block: 'center' })" placeholder="https://drive.google.com/file/d/..." class="flex-1 min-h-[44px] bg-slate-900 border border-mars-cyan p-2.5 text-base sm:text-xs text-white font-mono outline-none focus:border-mars-yellow">
                            ${dt.btn || ''}
                        </div>
                        ${dt.checkbox ? `<div class="mt-2">${dt.checkbox}</div>` : ''}`;
                    })()}
                    <p class="text-[10px] text-slate-400 mt-1 font-sans">Asegúrate de configurar el Acceso general como <em>"Fomento centros de enseñanza (Lector)"</em>. Déjalo vacío si deseas quitar el vídeo.</p>
                </div>
            </div>
        `;
        const actions = `<button type="button" id="btn-save-flight-video" onclick="ui.saveFlightVideo('${this.escapeJsArg(String(f.id))}')" class="min-h-[44px] inline-flex items-center justify-center gap-1 bg-mars-cyan text-black px-5 py-2.5 text-xs font-black uppercase hover:bg-white transition-colors tracking-wider">${typeof marsIcon === 'function' ? marsIcon('save', 'w-4 h-4 shrink-0') : ''} Guardar Enlace de Vídeo</button>`;
        this.showModal("Vídeo Demostrativo del Cálculo de E", html, actions);
    },

    async saveFlightVideo(flightId) {
        if (!state.user) return;
        const co = state.data.companies?.[state.user.coId];
        if (!co || !Array.isArray(co.flightTests)) return;
        if (this.getEffectiveRole(co) !== 'TECNICO' && !state.user.admin) return;
        const f = co.flightTests.find(x => String(x.id) === String(flightId));
        if (!f) return this.notify("Ensayo de vuelo no localizado.", "error");
        if (f.verified && !state.user?.admin) {
            return this.notify("🔒 Este ensayo ya está verificado y su vídeo es inmutable.", "warning");
        }

        const elUrl = document.getElementById('attach-flight-video-url');
        if (!elUrl) return;
        const urlCheck = this.validateStudentDriveUrl
            ? this.validateStudentDriveUrl(elUrl.value, elUrl, { required: false, label: 'el vídeo de cálculo E' })
            : { valid: true, url: this.cleanInput(elUrl.value).trim() };
        if (!urlCheck.valid) return;
        const videoUrl = urlCheck.url;
        if (videoUrl && this.requireDrivePermCheck && !this.requireDrivePermCheck('attach-flight-video-perm-check')) return;

        return this.runWithDriveAccessGate(videoUrl, elUrl, { label: 'el vídeo de vuelo', submitBtnId: 'btn-save-flight-video' }, async () => {
        if (this.acquireActionLock && !this.acquireActionLock('save-flight-video-' + flightId, 1200)) return;
        const coId = state.user.coId;
        const prevVideo = f.videoUrl;
        const prevFUpd = f.updatedAt;
        const prevCoUpd = co.updatedAt;
        const nowTs = Date.now();
        f.videoUrl = videoUrl;
        f.updatedAt = nowTs;
        co.updatedAt = nowTs;
        state.saveLocalOnly();
        const synced = (typeof state.pushToCloud === 'function') ? await state.pushToCloud(false) : true;
        if (synced === false) {
            const coFresh = state.data.companies?.[coId];
            const fFresh = coFresh?.flightTests?.find(x => String(x.id) === String(flightId));
            if (fFresh) {
                fFresh.videoUrl = prevVideo;
                fFresh.updatedAt = prevFUpd;
            }
            if (coFresh) coFresh.updatedAt = prevCoUpd;
            if (typeof state._markUnsyncedDirty === 'function') state._markUnsyncedDirty(false);
            state.saveLocalOnly();
            this.render();
            return this.notify("❌ No se pudo guardar el vídeo en el servidor. Comprueba tu conexión.", "error");
        }
        this.closeModal();
        this.notify(videoUrl ? "✅ Enlace al vídeo de cálculo de E adjuntado al ensayo." : "🗑️ Enlace de vídeo retirado del ensayo.", "success");
        this.render();
        });
    },

    modalSpecialItem() {
        if (!state.user) return;
        const co = state.data.companies?.[state.user.coId];
        if (!co || (this.getEffectiveRole(co) !== 'TECNICO' && !state.user.admin)) {
            return this.notify("Solo el Departamento Técnico (I+D) o su Auxiliar vinculado puede solicitar material especial.", "warning");
        }
        if (!state.user.admin && this.isCompanyBankrupt && this.isCompanyBankrupt(co)) {
            return this.notifyBankruptcyLock();
        }
        const html = `
            <div class="space-y-4 font-sans">
                <div class="bg-black/60 border border-slate-800 p-3 rounded space-y-2">
                    <span class="text-[11px] text-mars-cyan font-bold uppercase block">Paso 1 — Plantilla Oficial de Solicitud de Material I+D:</span>
                    ${this.renderDocTemplateBtn('DOC_13_SOLICITUD_ID', '📄 Plantilla Solicitud Material I+D')}
                    <p class="text-[11px] text-slate-300 font-sans">Haz primero tu copia en Google Docs y describe ahí la pieza, planos y justificación técnica.</p>
                </div>
                <div>
                    <label for="special-item-category" class="text-xs text-mars-cyan uppercase font-bold block mb-1.5">
                        Paso 2 — Categoría del Material / Pieza Especial
                    </label>
                    <select id="special-item-category" class="w-full min-h-[44px] bg-slate-900 border border-mars-cyan p-2.5 text-base sm:text-xs text-white font-sans outline-none focus:border-mars-yellow">
                        <option value="">-- Selecciona categoría técnica --</option>
                        <option value="Propulsión / Reactivo">🧪 Propulsión / Reactivo</option>
                        <option value="Fuselaje / Estructura">🚀 Fuselaje / Estructura</option>
                        <option value="Estabilidad / Aletas">📐 Estabilidad / Aletas</option>
                        <option value="Recuperación / Paracaídas">🪂 Recuperación / Paracaídas</option>
                        <option value="Herramienta / Utillaje">🔧 Herramienta / Utillaje</option>
                    </select>
                </div>
                <div>
                    <label for="special-item-drive-url" class="text-xs text-mars-yellow uppercase font-bold block mb-1.5">
                        📄 Enlace a tu Solicitud en Google Drive / Docs <span class="text-slate-400 font-normal normal-case">(no /copy)</span>
                    </label>
                    ${(() => {
                        const dt = this.renderDriveTestBtnHtml ? this.renderDriveTestBtnHtml('special-item-drive-url', 'special-item-perm-check') : { btn: '', checkbox: '' };
                        return `
                        <div class="flex flex-col sm:flex-row gap-2">
                            <input type="url" id="special-item-drive-url" placeholder="https://docs.google.com/... o https://drive.google.com/..." onfocus="this.scrollIntoView({ behavior: 'smooth', block: 'center' })" required class="flex-1 min-h-[44px] bg-slate-900 border border-mars-cyan p-2.5 text-base sm:text-xs text-white font-mono outline-none focus:border-mars-yellow">
                            ${dt.btn || ''}
                        </div>
                        <div class="mt-2">${dt.checkbox || ''}</div>`;
                    })()}
                    <p class="text-[10px] text-slate-400 mt-1 font-sans">
                        Configura el Acceso general como <em>"Fomento centros de enseñanza (Lector)"</em> para que el CEO y el profesorado puedan revisarla.
                    </p>
                </div>
            </div>
        `;
        const actions = `<button type="button" id="btn-submit-special-item" onclick="ui.submitSpecialItem()" class="min-h-[44px] bg-mars-cyan text-black px-5 py-2.5 text-xs font-black uppercase hover:bg-white transition-colors tracking-wider">Enviar a CEO para Visado</button>`;
        this.showModal("Solicitar Material Especial I+D", html, actions);
    },

    async submitSpecialItem() {
        if (!state.user) return;
        const coId = state.user.coId;
        const co = state.data.companies?.[coId];
        if (!co) return auth.logout();
        if (this.getEffectiveRole(co) !== 'TECNICO' && !state.user.admin) {
            return this.notify("Solo el Departamento Técnico (I+D) o su Auxiliar vinculado puede solicitar material especial.", "warning");
        }
        const elCat = document.getElementById('special-item-category');
        const elUrl = document.getElementById('special-item-drive-url');
        if (!elUrl) return;
        const catVal = elCat ? this.cleanInput(elCat.value).trim() : '';
        if (!catVal) {
            if (this.highlightInvalidField && elCat) this.highlightInvalidField('', elCat);
            return this.notify("Selecciona primero la categoría técnica del material solicitado.", "warning");
        }
        const urlCheck = this.validateStudentDriveUrl
            ? this.validateStudentDriveUrl(elUrl.value, elUrl, { required: true, label: 'la solicitud de material I+D' })
            : { valid: Boolean(this.cleanInput(elUrl.value)), url: this.cleanInput(elUrl.value) };
        if (!urlCheck.valid) return;
        if (this.requireDrivePermCheck && !this.requireDrivePermCheck('special-item-perm-check')) return;
        const driveUrl = urlCheck.url;
        if (this.isCompanyBankrupt && this.isCompanyBankrupt(co)) {
            return this.notifyBankruptcyLock();
        }
        return this.runWithDriveAccessGate(driveUrl, elUrl, { label: 'la solicitud de material I+D', submitBtnId: 'btn-submit-special-item' }, async () => {
        if (this.acquireActionLock && !this.acquireActionLock('submit-special-' + state.user.coId, 1500)) return;
        const coName = co.name || 'STARTUP';
        co.specialItemRequests = co.specialItemRequests || [];
        const reqNum = co.specialItemRequests.length + 1;
        const defaultName = `[${catVal}] Solicitud I+D #${reqNum} (${coName})`;
        const nowTs = Date.now();
        const reqId = 'SP-' + nowTs;
        const newReq = { 
            id: reqId, 
            companyId: coId, 
            companyName: coName, 
            name: defaultName, 
            driveUrl: driveUrl, 
            date: new Date().toLocaleDateString(), 
            status: 'PENDIENTE_CEO',
            createdAt: nowTs,
            updatedAt: nowTs
        };
        const prevUpdatedAt = co.updatedAt;
        co.specialItemRequests.unshift(newReq);
        co.updatedAt = nowTs;
        state.saveLocalOnly();

        const ok = (typeof state.pushToCloud === 'function') ? await state.pushToCloud(false) : true;
        if (ok === false) {
            co.specialItemRequests = co.specialItemRequests.filter(r => r.id !== reqId);
            co.updatedAt = prevUpdatedAt;
            state.saveLocalOnly();
            return this.notify("❌ No se pudo enviar la solicitud al servidor. Revisa tu conexión e inténtalo de nuevo.", "error");
        }

        ui.pushNotification(coId, 'CEO', `🔬 Solicitud de Material I+D fuera de catálogo remitida por el Dpto. Técnico para visado.`, 'info', { view: 'dashboard', anchorId: 'ceo-special-items-panel' });
        state.save(coId);
        this.closeModal();
        this.notify("✅ Solicitud de material I+D enviada al CEO para su aprobación previa.", "success");
        this.render();
        });
    },

    modalResubmitSpecialItem(reqId) {
        if (!state.user) return;
        const co = state.data.companies?.[state.user.coId];
        if (!co || !Array.isArray(co.specialItemRequests)) return;
        if (this.getEffectiveRole(co) !== 'TECNICO' && !state.user.admin) {
            return this.notify("Solo el Departamento Técnico (I+D) o su Auxiliar vinculado puede subsanar solicitudes I+D.", "warning");
        }
        const req = co.specialItemRequests.find(r => r.id === reqId);
        if (!req) return;

        const html = `
            <div class="space-y-4 font-sans text-xs">
                <div class="bg-red-950/40 border border-mars-magenta/50 p-3 text-red-300 space-y-1">
                    <strong class="uppercase text-red-300 block">↩ Observación del CEO:</strong>
                    <p>${this.escapeHTML(req.returnReason || 'Revisión de memoria técnica solicitada por el CEO.')}</p>
                </div>
                <div class="bg-black/60 border border-slate-800 p-3 rounded space-y-2">
                    <span class="text-[11px] text-mars-cyan font-bold uppercase block">Paso 1 — Plantilla Oficial de Solicitud I+D:</span>
                    ${this.renderDocTemplateBtn('DOC_13_SOLICITUD_ID', '📄 Plantilla Solicitud Material I+D')}
                </div>
                <div>
                    <label for="resubmit-special-item-url" class="text-xs text-mars-yellow uppercase font-bold block mb-1.5">
                        Paso 2 — Enlace Actualizado en Google Drive / Docs <span class="text-slate-400 font-normal normal-case">(no /copy)</span>
                    </label>
                    ${(() => {
                        const dt = this.renderDriveTestBtnHtml ? this.renderDriveTestBtnHtml('resubmit-special-item-url', 'resubmit-special-perm-check') : { btn: '', checkbox: '' };
                        return `
                        <div class="flex flex-col sm:flex-row gap-2">
                            <input type="url" id="resubmit-special-item-url" value="${req.driveUrl ? this.escapeHTML(req.driveUrl) : ''}" placeholder="https://docs.google.com/... o https://drive.google.com/..." onfocus="this.scrollIntoView({ behavior: 'smooth', block: 'center' })" required class="flex-1 min-h-[44px] bg-slate-900 border border-mars-cyan p-2.5 text-base sm:text-xs text-white font-mono outline-none focus:border-mars-yellow">
                            ${dt.btn || ''}
                        </div>
                        <div class="mt-2">${dt.checkbox || ''}</div>`;
                    })()}
                    <p class="text-[10px] text-slate-400 mt-1 font-sans">Asegúrate de haber corregido el documento y mantenido el acceso en «Fomento centros de enseñanza (Lector)».</p>
                </div>
            </div>
        `;
        const actions = `<button type="button" id="btn-resubmit-special-item" onclick="ui.resubmitSpecialItem('${this.escapeJsArg(reqId)}')" class="min-h-[44px] inline-flex items-center justify-center gap-1 bg-mars-yellow text-black px-5 py-2.5 text-xs font-black uppercase hover:bg-white transition-colors tracking-wider">[ ${typeof marsIcon === 'function' ? marsIcon('refresh', 'w-4 h-4 shrink-0') : ''} Reenviar al CEO para Visado ]</button>`;
        this.showModal("Subsanar Solicitud de Material I+D", html, actions);
    },

    async resubmitSpecialItem(reqId) {
        if (!state.user) return;
        const coId = state.user.coId;
        const co = state.data.companies?.[coId];
        if (!co || !Array.isArray(co.specialItemRequests)) return;
        if (this.getEffectiveRole(co) !== 'TECNICO' && !state.user.admin) {
            return this.notify("Solo el Departamento Técnico (I+D) o su Auxiliar vinculado puede subsanar solicitudes I+D.", "warning");
        }
        const elUrl = document.getElementById('resubmit-special-item-url');
        if (!elUrl) return;
        const urlCheck = this.validateStudentDriveUrl
            ? this.validateStudentDriveUrl(elUrl.value, elUrl, { required: true, label: 'la subsanación de material I+D' })
            : { valid: Boolean(this.cleanInput(elUrl.value)), url: this.cleanInput(elUrl.value) };
        if (!urlCheck.valid) return;
        if (this.requireDrivePermCheck && !this.requireDrivePermCheck('resubmit-special-perm-check')) return;
        const driveUrl = urlCheck.url;
        if (this.isCompanyBankrupt && this.isCompanyBankrupt(co)) {
            return this.notifyBankruptcyLock();
        }
        const req = co.specialItemRequests.find(r => r.id === reqId);
        if (!req) return;
        return this.runWithDriveAccessGate(driveUrl, elUrl, { label: 'la subsanación de material I+D', submitBtnId: 'btn-resubmit-special-item' }, async () => {
        if (this.acquireActionLock && !this.acquireActionLock('resubmit-special-' + reqId, 1500)) return;
        const prevSnap = { ...req, coUpdatedAt: co.updatedAt };
        const nowTs = Date.now();
        req.driveUrl = driveUrl;
        req.status = 'PENDIENTE_CEO';
        req.returnReason = null;
        req.rejectedAt = null;
        req.resubmittedAt = nowTs;
        req.updatedAt = nowTs;
        co.updatedAt = nowTs;
        state.saveLocalOnly();

        const ok = (typeof state.pushToCloud === 'function') ? await state.pushToCloud(false) : true;
        if (ok === false) {
            Object.assign(req, { driveUrl: prevSnap.driveUrl, status: prevSnap.status, returnReason: prevSnap.returnReason, rejectedAt: prevSnap.rejectedAt, resubmittedAt: prevSnap.resubmittedAt, updatedAt: prevSnap.updatedAt });
            co.updatedAt = prevSnap.coUpdatedAt;
            state.saveLocalOnly();
            return this.notify("❌ No se pudo reenviar la subsanación al servidor. Inténtalo de nuevo.", "error");
        }

        ui.pushNotification(coId, 'CEO', `🔬 El Dpto. Técnico ha subsanado y reenviado la solicitud de Material I+D "${req.name || 'Componente'}" para visado.`, 'info', { view: 'dashboard', anchorId: 'ceo-special-items-panel' });
        state.save(coId);
        this.closeModal();
        this.notify("✅ Solicitud subsanada y reenviada al CEO.", "success");
        this.render();
        });
    },

    goToApprovedSpecialInCatalog(searchQuery = '[ESP]') {
        this.catalogCategoryFilter = 'ALL';
        this.catalogSearchQuery = searchQuery || '[ESP]';
        this.marketTab = 'B2C';
        this.engineeringSubTab = 'market';
        this.navigate('engineering');
    },

    async withdrawPendingB2BSell(offerId) {
        if (!state.user || state.user.admin) return;
        const co = state.data.companies?.[state.user.coId];
        if (!co) return;
        if (this.getEffectiveRole(co) !== 'TECNICO') {
            return this.notify("Solo el Dpto. Técnico (I+D) o su Auxiliar vinculado puede cancelar una propuesta pendiente de Finanzas.", "warning");
        }
        const offer = (state.data.b2bMarket || []).find(o => o && o.id === offerId && o.sellerCoId === state.user.coId);
        if (!offer || offer.status !== 'PENDIENTE_FINANZAS') {
            return this.notify("Esta propuesta ya no está pendiente de Finanzas.", "warning");
        }
        const doCancel = async () => {
            if (this.acquireActionLock && !this.acquireActionLock('withdraw-pending-b2b-' + offerId, 1200)) return;
            if (typeof state.executeB2BAction === 'function') {
                const res = await state.executeB2BAction('WITHDRAW_B2B_OFFER', { offerId: String(offerId) });
                if (!res || !res.ok) {
                    this.render();
                    return this.notify(`❌ ${res?.error || 'No se pudo cancelar la propuesta B2B en el servidor.'}`, "error");
                }
                this.notify(`↩ Propuesta B2B de "${offer.itemName}" cancelada y devuelta a tu stock de taller.`, "success");
                this.render();
            }
        };
        if (typeof this.confirmHUD === 'function') {
            return this.confirmHUD(
                'Cancelar Propuesta B2B',
                `¿Cancelar la propuesta de venta de "${offer.itemName}" antes de que la revise Finanzas? La pieza volverá al stock del taller.`,
                doCancel,
                'Sí, Cancelar Propuesta',
                false
            );
        }
        return doCancel();
    }
});
