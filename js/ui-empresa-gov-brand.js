// js/ui-empresa-gov-brand.js
// --- MÓDULO GOBERNANZA Y MARCA: MOCIONES, HR, REGISTRO MERCANTIL Y PAQUETES MARKETING (v1.1.28) ---

Object.assign(ui, {
    brandChangeType: 'AMBOS',
    _brandDraftUrl: null,
    _brandDraftCoId: null,
    _brandDraftPermChecked: false,
    resolutionsSubTab: 'decisiones',

    async _withModalSubmitBusy(btnId, asyncFn) {
        const btn = btnId && typeof document !== 'undefined' ? document.getElementById(btnId) : null;
        const prevText = btn ? btn.textContent : '';
        const prevDisabled = btn ? Boolean(btn.disabled) : false;
        if (btn) {
            btn.disabled = true;
            btn.textContent = '⏳ Enviando...';
        }
        try {
            return await asyncFn();
        } finally {
            if (btn && btn.isConnected !== false) {
                btn.disabled = prevDisabled;
                btn.textContent = prevText;
            }
        }
    },

    setResolutionsSubTab(tab) {
        const norm = ['decisiones', 'gestiones', 'normas'].includes(tab) ? tab : 'decisiones';
        this.resolutionsSubTab = norm;
        this._resetScrollOnNextRender = true;
        this.render();
    },

    selectBrandChangeType(type) {
        const elDrive = document.getElementById('brand-slogan-drive-url');
        if (elDrive && state.user?.coId) {
            this._brandDraftUrl = elDrive.value;
            this._brandDraftCoId = state.user.coId;
        }
        const elPerm = document.getElementById('brand-slogan-perm-check');
        if (elPerm && state.user?.coId) {
            this._brandDraftPermChecked = Boolean(elPerm.checked);
            this._brandDraftCoId = state.user.coId;
        }
        const norm = String(type || '').toUpperCase();
        this.brandChangeType = ['SLOGAN', 'LOGO', 'AMBOS'].includes(norm) ? norm : 'AMBOS';
        this.render();
    },

    modalCreateAuxRole() {
        if (!state.user) return;
        if (state.user.role !== 'CEO' && !state.user.admin) {
            return this.notify("Solo el CEO titular puede gestionar el alta o asignación del Socio Auxiliar.", "warning");
        }
        const co = state.data.companies[state.user.coId];
        if (!co) return auth.logout();
        
        co.roles = co.roles || {};
        const auxPinVal = state.getRolePin(co, 'AUXILIAR') || '';
        co.auxRoleRequest = co.auxRoleRequest || { status: co.roles['AUXILIAR'] ? 'APROBADO' : 'INACTIVO', dept: co.auxRoleDept || '', pin: auxPinVal };
        
        const req = co.auxRoleRequest;
        const hasAssignedAuxDept = Boolean(co.auxRoleDept || (req.status === 'APROBADO' && req.dept));
        const isAuxActive = hasAssignedAuxDept;
        const currentPin = auxPinVal || (req.pin && req.pin !== 'PROTECTED' ? req.pin : 'PIN protegido (oculto por seguridad)');
        const deptDisplay = (d) => this.getDeptDisplayName ? this.getDeptDisplayName(d) : String(d || '').replace(/_/g, ' ');
        const currentDept = co.auxRoleDept || req.dept ? deptDisplay(co.auxRoleDept || req.dept) : 'Socio Auxiliar · Apoyo General';

        let statusBanner = '';
        if (req.status === 'PENDIENTE') {
            const auxPinTxt = (req.pin && req.pin !== 'PROTECTED') ? ` con el PIN propuesto <strong>${this.escapeHTML(req.pin)}</strong>` : '';
            statusBanner = `
            <div class="bg-mars-yellow/15 border border-mars-yellow p-3 mb-4 text-xs">
                <span class="text-mars-yellow font-black uppercase flex items-center gap-1.5 mb-1">${typeof marsIcon === 'function' ? marsIcon('clock', 'w-4 h-4 shrink-0') : ''}<span>Solicitud Pendiente en Coordinación</span></span>
                <p class="text-slate-200">Has solicitado vincular el Rol Auxiliar a <strong>${this.escapeHTML(deptDisplay(req.dept))}</strong>${auxPinTxt}. Coordinación debe autorizarlo para que sea operativo.</p>
            </div>`;
        } else if (req.status === 'RECHAZADO') {
            statusBanner = `
            <div class="bg-mars-magenta/15 border border-mars-magenta p-3 mb-4 text-xs">
                <span class="text-mars-magenta font-black uppercase flex items-center gap-1.5 mb-1">${typeof marsIcon === 'function' ? marsIcon('x-circle', 'w-4 h-4 shrink-0') : ''}<span>Solicitud Denegada por Coordinación</span></span>
                <p class="text-slate-200">La última solicitud de Rol Auxiliar fue rechazada. Puedes enviar una nueva propuesta corregida.</p>
            </div>`;
        } else if (isAuxActive) {
            statusBanner = `
            <div class="bg-mars-green/15 border border-mars-green p-3 mb-4 text-xs space-y-1.5">
                <span class="text-mars-green font-black uppercase block">✓ Socio Auxiliar Activo y Autorizado</span>
                <p class="text-slate-200">PIN Operativo: <strong class="text-white font-mono">${this.escapeHTML(currentPin)}</strong> | Vinculado a: <strong class="text-mars-cyan">${this.escapeHTML(currentDept)}</strong></p>
                <p class="text-[11px] text-slate-300 font-sans pt-1 border-t border-emerald-500/30 flex items-start gap-1.5">${typeof marsIcon === 'function' ? marsIcon('check-circle', 'w-3.5 h-3.5 shrink-0 mt-0.5') : ''}<span>El Socio Auxiliar ya está activo. Cualquier cambio de departamento o consulta de PIN debe solicitarse directamente a <strong>Coordinación Docente</strong> en el aula.</span></p>
            </div>`;
        }
        
        const html = isAuxActive ? `
            <p class="text-xs text-slate-300 mb-3 leading-relaxed">El Rol Socio Auxiliar ya se encuentra operativo en tu startup con su propio acceso y voto independiente como 6.º socio.</p>
            ${statusBanner}
        ` : `
            <p class="text-xs text-slate-300 mb-3 leading-relaxed">El Rol Socio Auxiliar requiere autorización previa de Coordinación Docente. Propón el departamento al que prestará apoyo y el PIN de 4 dígitos deseado.</p>
            ${statusBanner}
            <div class="bg-slate-900 p-4 border border-mars-cyan mb-2">
                <label for="aux-pin-input" class="text-xs text-mars-cyan uppercase font-bold block mb-1.5">PIN Propuesto (4 dígitos)</label>
                <input type="text" inputmode="numeric" pattern="[0-9]{4}" id="aux-pin-input" maxlength="4" value="${this.escapeHTML((req.pin && req.pin !== 'PROTECTED') ? req.pin : auxPinVal)}" placeholder="Ej: 5555" class="w-full min-h-[44px] bg-black border border-mars-border p-3 text-base sm:text-sm text-center text-white font-bold tracking-widest outline-none focus:border-mars-cyan mb-3">
                <label for="aux-dept-select" class="text-xs text-mars-cyan uppercase font-bold block mb-1.5">Departamento Vinculado</label>
                <select id="aux-dept-select" class="w-full min-h-[44px] bg-black border border-mars-border p-3 text-base sm:text-xs text-white uppercase outline-none focus:border-mars-cyan">
                    <option value="">-- Selecciona Departamento Vinculado --</option>
                    <option value="CEO" ${req.dept==='CEO'?'selected':''}>Dirección General (CEO)</option>
                    <option value="TECNICO" ${req.dept==='TECNICO'?'selected':''}>Dpto. Técnico (I+D)</option>
                    <option value="FINANZAS" ${req.dept==='FINANZAS'?'selected':''}>Dpto. Financiero</option>
                    <option value="MARKETING" ${req.dept==='MARKETING'?'selected':''}>Dpto. Marketing</option>
                    <option value="OPERACIONES_IA" ${req.dept==='OPERACIONES_IA'?'selected':''}>Dpto. Operaciones e IA</option>
                </select>
            </div>
        `;
        const actions = isAuxActive
            ? ''
            : `<button type="button" id="btn-submit-aux" onclick="ui.submitAuxRole()" class="min-h-[44px] bg-mars-cyan text-black px-6 py-2.5 text-xs font-black uppercase hover:bg-white transition-colors">Solicitar Alta a Coordinación</button>`;
        this.showModal("Gestión de Socio Auxiliar", html, actions);
    },

    async submitAuxRole(skipConfirm = false) {
        if (!state.user) return;
        if (state.user.role !== 'CEO' && !state.user.admin) {
            return this.notify("Solo el CEO titular puede enviar solicitudes de Socio Auxiliar.", "warning");
        }
        const coCheck = state.data.companies?.[state.user.coId];
        if (coCheck && (Boolean(coCheck.auxRoleDept) || (coCheck.auxRoleRequest?.status === 'APROBADO' && Boolean(coCheck.auxRoleRequest?.dept)))) {
            return this.notify("ℹ️ El Socio Auxiliar ya está activo. Solicita cambios directamente a Coordinación Docente.", "info");
        }
        const elPin = document.getElementById('aux-pin-input');
        const elDept = document.getElementById('aux-dept-select');
        if (!elPin || !elDept) return;
        
        const pin = this.cleanInput(elPin.value);
        const dept = elDept.value;
        
        if (!/^\d{4}$/.test(pin)) return this.notify("El PIN propuesto debe tener exactamente 4 dígitos numéricos.", "warning");
        if (!dept) return this.notify("Debes seleccionar un departamento vinculado.", "warning");
        const deptName = this.getDeptDisplayName ? this.getDeptDisplayName(dept) : dept.replace(/_/g, ' ');
        const doSendAux = async () => {
            if (this.acquireActionLock && !this.acquireActionLock('submit-aux-role-' + (state.user.coId || ''), 1500)) return;
            return this._withModalSubmitBusy('btn-submit-aux', async () => {
        
        const coId = state.user.coId;
        const co = state.data.companies[coId];
        if (!co) return auth.logout();
        
        const nowTs = Date.now();
        const reqObj = {
            status: 'PENDIENTE',
            dept: dept,
            pin: pin,
            date: new Date().toLocaleString(),
            updatedAt: nowTs
        };

        let synced = false;
        const token = state.getAuthToken(state.user, state.data);
        if (token) {
            try {
                const actRes = await (typeof state !== 'undefined' && typeof state.fetchWithTimeout === 'function' ? state.fetchWithTimeout.bind(state) : fetch)(`/api/company/${encodeURIComponent(coId)}/action`, {
                    method: 'POST',
                    headers: {
                        'Content-Type': 'application/json',
                        'X-Marsket-Auth': token
                    },
                    body: JSON.stringify({
                        action: 'REQUEST_AUX_ROLE',
                        payload: reqObj
                    })
                });
                const json = await actRes.json().catch(() => null);
                if (!actRes.ok || (json && json.ok === false)) {
                    return this.notify("❌ " + (json?.message || json?.error || "No se pudo enviar la solicitud de Socio Auxiliar (verifica que el PIN no coincida con otro rol)."), "error");
                }
                synced = true;
            } catch (e) {
                return this.notify("❌ Error de conexión al enviar la solicitud de Socio Auxiliar. Inténtalo de nuevo.", "error");
            }
        }

        co.auxRoleRequest = reqObj;
        co.updatedAt = nowTs;
        state.data.lastUpdated = nowTs;
        state.saveLocalOnly();

        if (!synced && typeof state.pushToCloud === 'function') {
            const ok = await state.pushToCloud(false);
            if (ok === false) {
                delete co.auxRoleRequest;
                state.saveLocalOnly();
                return this.notify("❌ No se pudo sincronizar la solicitud con el servidor. Revisa tu conexión e inténtalo de nuevo.", "error");
            }
        } else if (synced && typeof state.fetchFromCloud === 'function') {
            await state.fetchFromCloud(true).catch(() => {});
        }

        try { if (typeof ui.updateHUD === 'function') ui.updateHUD(); } catch(e) {}
        this.closeModal();
        this.notify(`⏳ Solicitud enviada a Coordinación Docente. Una vez aprobada, el PIN quedará habilitado.`, "success");
        this.render();
            });
        };
        if (!skipConfirm && typeof this.confirmAction === 'function') {
            return this.confirmAction(
                '🤝 Confirmar solicitud de Auxiliar',
                `Departamento vinculado: ${deptName} · PIN propuesto: ${pin}.\nRequiere aprobación de Coordinación antes de activarse.`,
                doSendAux,
                'Sí, Solicitar Alta'
            );
        }
        return doSendAux();
    },

    viewResolutions(el) {
        if (!el || !state.user) return;
        const co = state.data.companies[state.user.coId];
        if (!co) return auth.logout();
        
        co.votingMotions = co.votingMotions || [];
        const isCEO = this.getEffectiveRole(co) === 'CEO';
        
        const wrapper = document.createElement('div');
        
        let headerActions = `
        <div class="flex flex-wrap gap-2">
            <button type="button" onclick="ui.modalMotion()" class="min-h-[44px] bg-mars-yellow/20 border border-mars-yellow text-mars-yellow px-4 py-2 text-xs uppercase font-bold hover:bg-mars-yellow hover:text-black transition-all rounded-sm">+ Proponer votación</button>
        </div>`;

        let nameChangeHtml = '';
        if (isCEO) {
            const ncrObj = co.nameChangeRequest || null;
            const ncrStUpper = String(ncrObj?.status || '').toUpperCase();
            const legacyDeniedNcr = Boolean(ncrObj && ncrObj.hasDeniedBefore === undefined && (ncrStUpper === 'ARCHIVADO' || Boolean(ncrObj.rejectReason || ncrObj.rejectionReason)));
            const isNameResub = Boolean(ncrObj && (ncrObj.hasDeniedBefore || ['RECHAZADO', 'DENEGADO', 'DENEGADA'].includes(ncrStUpper) || legacyDeniedNcr));
            const currentNameFee = isNameResub ? 10 : 50;
            const hasPendingName = ncrStUpper === 'PENDIENTE';
            const hasRejectedName = (ncrStUpper === 'RECHAZADO' || ncrStUpper === 'DENEGADO');
            const pendingPaidFee = Number(ncrObj?.lastFeePaid ?? ncrObj?.feePaid ?? 50);
            const nameChangeCardInner = `
                <div class="flex flex-col gap-3">
                    <div class="min-w-0">
                        <div class="flex items-center gap-2 mb-1.5 flex-wrap">
                            <span class="px-2 py-0.5 text-xs font-black uppercase bg-amber-950/40 border border-amber-500 text-amber-400">Nombre de la startup</span>
                            <span class="text-xs text-slate-400 font-mono">Coste: ${currentNameFee} €v${isNameResub ? ' (corrección)' : ''}</span>
                        </div>
                        <h3 class="font-orbitron text-amber-400 text-sm sm:text-base uppercase tracking-tight font-black">
                            🏛️ Cambiar nombre de la startup
                        </h3>
                        <p class="text-xs text-slate-300 mt-1 leading-relaxed">
                            Nombre actual: <strong class="text-white">${this.escapeHTML(co.name)}</strong>. Tramitar un cambio de nombre cuesta <strong>${currentNameFee} €v</strong>. Si retiras la solicitud mientras sigue pendiente se reembolsa; si Coordinación la deniega no se reembolsa y volver a presentarla cuesta <strong>10 €v</strong>.
                        </p>
                    </div>
                    <div class="w-full pt-2 border-t border-slate-800/80">
                        ${hasPendingName
                            ? `<button type="button" disabled class="min-h-[44px] w-full bg-slate-900 border border-amber-500/40 text-amber-300 font-black uppercase text-xs px-4 py-2.5 text-center cursor-not-allowed inline-flex items-center justify-center gap-1">${typeof marsIcon === 'function' ? marsIcon('clock', 'w-4 h-4 shrink-0') : ''}<span>Cambio de nombre en revisión</span></button>`
                            : ((this.isCompanyBankrupt && this.isCompanyBankrupt(co))
                                ? `<button type="button" onclick="ui.notifyBankruptcyLock()" class="min-h-[44px] inline-flex items-center justify-center gap-1 w-full bg-slate-800 border border-mars-magenta/60 text-red-300 font-black uppercase text-xs px-4 py-2.5 text-center cursor-not-allowed">${typeof marsIcon === 'function' ? marsIcon('lock', 'w-4 h-4 shrink-0') : ''} Bloqueado: Saldo ≤ 0 €v</button>`
                                : `<button type="button" onclick="ui.modalStatutoryNameChange()" class="min-h-[44px] inline-flex items-center justify-center gap-1 w-full bg-amber-400 text-black font-black uppercase text-xs px-4 py-2.5 hover:bg-white transition-all text-center shadow-[0_0_10px_rgba(255,204,0,0.3)]">${typeof marsIcon === 'function' ? marsIcon('building', 'w-4 h-4 shrink-0') : ''} ${isNameResub ? 'Volver a solicitar (-10 €v)' : 'Solicitar cambio (-50 €v)'}</button>`)}
                    </div>
                </div>
                ${hasPendingName ? `
                    <div class="mt-3 p-3 bg-amber-950/30 border border-amber-500/50 rounded flex flex-col gap-2.5">
                        <div class="min-w-0">
                            <span class="text-xs font-bold text-amber-400 uppercase tracking-wide flex items-center gap-1">${typeof marsIcon === 'function' ? marsIcon('clock', 'w-4 h-4 shrink-0') : ''}<span>Solicitud de cambio de nombre en revisión</span></span>
                            <p class="text-[11px] text-slate-300 font-sans mt-0.5 leading-relaxed">Motivo: <em>${this.escapeHTML(co.nameChangeRequest.reason || 'Rebranding')}</em>. Importe de ${pendingPaidFee.toFixed(2)} €v abonado (reembolsable si la retiras antes de que Coordinación decida).</p>
                        </div>
                        <div class="flex flex-col sm:flex-row gap-2">
                            ${(() => {
                                const safeNameUrl = co.nameChangeRequest.driveUrl ? (this.sanitizeDriveUrl ? this.sanitizeDriveUrl(co.nameChangeRequest.driveUrl) : encodeURI(co.nameChangeRequest.driveUrl).replace(/"/g, '&quot;')) : '';
                                return safeNameUrl ? `<a href="${safeNameUrl}" target="_blank" rel="noopener noreferrer" class="min-h-[44px] flex-1 inline-flex items-center justify-center gap-1 px-3 py-1.5 text-xs bg-cyan-950/40 text-cyan-400 border border-cyan-500/30 rounded font-mono hover:bg-cyan-900/60 transition-colors">${typeof marsIcon === 'function' ? marsIcon('file-text', 'w-4 h-4 shrink-0') : ''}<span>Ver Solicitud en Docs ↗</span></a>` : '';
                            })()}
                            <button type="button" onclick="ui.cancelNameChangeRequest()" class="min-h-[44px] px-3 py-1.5 text-xs bg-slate-900 border border-amber-400/60 text-amber-300 hover:bg-amber-400 hover:text-black font-bold uppercase rounded transition-colors">↩ Retirar Solicitud</button>
                        </div>
                    </div>
                ` : ''}
                ${hasRejectedName ? `
                    <div class="mt-3 p-3 bg-red-950/40 border border-red-500/50 rounded flex flex-col gap-2.5">
                        <div class="min-w-0">
                            <span class="text-xs font-bold text-red-400 uppercase tracking-wide flex items-center gap-1">${typeof marsIcon === 'function' ? marsIcon('x-circle', 'w-4 h-4 shrink-0') : ''}<span>Cambio de nombre denegado por Coordinación</span></span>
                            <p class="text-[11px] text-slate-200 font-sans mt-0.5 leading-relaxed">Motivo: <em>${this.escapeHTML(co.nameChangeRequest.rejectReason || co.nameChangeRequest.rejectionReason || co.nameChangeRequest.feedback || 'La solicitud no cumple con los criterios oficiales.')}</em></p>
                            <p class="text-[11px] text-amber-300 font-sans mt-1">El coste abonado no es reembolsable tras denegación. Puedes presentar una nueva solicitud abonando <strong>10 €v</strong>.</p>
                        </div>
                        <div class="flex flex-wrap gap-2">
                            ${(() => { const safeRetNameUrl = (co.nameChangeRequest.returnDriveUrl && typeof GOOGLE_DRIVE_REGEX !== 'undefined' && GOOGLE_DRIVE_REGEX.test(co.nameChangeRequest.returnDriveUrl)) ? this.sanitizeDriveUrl(co.nameChangeRequest.returnDriveUrl) : ''; return safeRetNameUrl ? `<a href="${safeRetNameUrl}" target="_blank" rel="noopener noreferrer" class="min-h-[44px] inline-flex items-center justify-center gap-1 px-3 py-1.5 text-xs bg-cyan-950/40 text-cyan-400 border border-cyan-500/30 rounded font-mono hover:bg-cyan-900/60 transition-colors">${typeof marsIcon === 'function' ? marsIcon('file-text', 'w-4 h-4 shrink-0') : ''}<span>Ver respuesta ↗</span></a>` : ''; })()}
                            <button type="button" onclick="ui.dismissNameChangeRejection()" class="min-h-[44px] px-3 py-1.5 text-xs bg-slate-900 border border-red-400/50 text-red-200 hover:bg-red-800 font-bold uppercase rounded">Entendido / Archivar</button>
                        </div>
                    </div>
                ` : ''}
                ${Array.isArray(co.previousNames) && co.previousNames.length > 0 ? `
                    <div class="mt-3 pt-2.5 border-t border-slate-800 text-[11px] text-slate-400">
                        <span class="font-mono text-amber-300 font-bold uppercase">Histórico de Nombres:</span>
                        ${co.previousNames.map(p => `<span class="inline-block ml-2 px-1.5 py-0.5 bg-black/50 border border-slate-700 font-mono">${this.escapeHTML(p.oldName)} ➔ ${this.escapeHTML(p.newName)} (${this.escapeHTML(p.date)})</span>`).join('')}
                    </div>
                ` : ''}`;
            nameChangeHtml = (!hasPendingName && !hasRejectedName) ? `
            <details class="terminal-border bg-mars-card/85 border border-amber-500/30 rounded overflow-hidden">
                <summary class="min-h-[44px] px-4 py-3 flex items-center justify-between gap-2 cursor-pointer text-xs font-mono text-amber-300 hover:text-white select-none">
                    <span class="inline-flex items-center gap-1">${typeof marsIcon === 'function' ? marsIcon('building', 'w-4 h-4 shrink-0') : ''}<span>Cambiar nombre de la startup (-${currentNameFee} €v)</span></span>
                    <span class="text-slate-400 shrink-0">▾</span>
                </summary>
                <div class="p-4 pt-2 border-t border-slate-800">${nameChangeCardInner}</div>
            </details>` : `
            <div class="terminal-border bg-mars-card p-4 sm:p-5 border-t-4 border-t-amber-400">
                ${nameChangeCardInner}
            </div>`;
        } else {
            const ncrNonCeo = co.nameChangeRequest || null;
            const ncrNonCeoSt = String(ncrNonCeo?.status || '').toUpperCase();
            const ncrInfoLine = ncrNonCeoSt === 'PENDIENTE'
                ? `<span class="text-[11px] text-amber-300 font-sans inline-flex items-center gap-1">${typeof marsIcon === 'function' ? marsIcon('clock', 'w-4 h-4 shrink-0') : ''}<span>Solicitud de cambio de nombre en revisión por Coordinación.</span></span>`
                : (['RECHAZADO', 'DENEGADO', 'DENEGADA'].includes(ncrNonCeoSt)
                    ? `<span class="text-[11px] text-red-300 font-sans inline-flex items-center gap-1">${typeof marsIcon === 'function' ? marsIcon('x-circle', 'w-4 h-4 shrink-0') : ''}<span>Cambio de nombre denegado · Turno del CEO (o su Auxiliar vinculado) para subsanar.</span></span>`
                    : '<span class="text-[11px] text-slate-400 font-sans">Solo lo solicita el CEO (o su Auxiliar vinculado) · 50 €v (10 €v si hay que corregir).</span>');
            nameChangeHtml = `
            <div class="bg-black/50 border border-slate-800 p-4 rounded text-xs text-slate-300 flex flex-col gap-1.5">
                <span class="inline-flex items-center gap-1">${typeof marsIcon === 'function' ? marsIcon('building', 'w-4 h-4 shrink-0') : ''}<span>Nombre de la startup: <strong class="text-white">${this.escapeHTML(co.name)}</strong></span></span>
                ${ncrInfoLine}
            </div>`;
        }

        let ceoSloganApprovalHtml = '';
        if (isCEO && co.brandApproval && co.brandApproval.status === 'PENDIENTE_CEO') {
            ceoSloganApprovalHtml = `
            <div id="ceo-slogan-approval-panel" class="bg-mars-yellow/10 border-2 border-mars-yellow p-4 rounded">
                <div class="flex flex-wrap justify-between items-center gap-2 mb-2">
                    <span class="text-xs bg-mars-yellow text-black font-black px-2.5 py-1 uppercase">Paso 2: Aval de Dirección General Requerido</span>
                    <span class="text-xs text-slate-300 font-mono">${this.escapeHTML(co.brandApproval.expId || '')}</span>
                </div>
                <h4 class="text-white font-orbitron font-bold text-sm uppercase mb-1">Propuesta de Identidad (Eslogan / Logo) recibida de Marketing</h4>
                <p class="text-xs text-slate-300 mb-2">Enfoque: <strong class="text-mars-cyan">${this.escapeHTML(co.brandApproval.concept || 'General')}</strong></p>
                <div class="mb-3">
                    ${(() => { const safeBrandUrl = this.sanitizeDriveUrl(co.brandApproval.driveUrl); return safeBrandUrl ? `<a href="${safeBrandUrl}" data-doc-url="${this.escapeAttr(co.brandApproval.driveUrl)}" onclick="ui.markDocOpened(this.dataset.docUrl)" target="_blank" rel="noopener noreferrer" class="min-h-[44px] inline-flex items-center gap-1 px-3 py-1.5 text-xs bg-cyan-950/40 text-cyan-400 border border-cyan-500/30 rounded hover:bg-cyan-900/50 transition-colors font-mono font-bold">${typeof marsIcon === 'function' ? marsIcon('file-text', 'w-4 h-4 shrink-0') : ''}<span>Abrir Expediente Slogan en Google Drive ↗</span></a>` : ''; })()}
                </div>
                <div class="flex flex-wrap gap-2">
                    <button type="button" onclick="ui.endorseBrandProposal('${this.escapeJsArg(state.user.coId)}')" class="min-h-[44px] bg-mars-green text-black px-4 py-2 text-xs font-black uppercase hover:bg-white transition-all">✅ Avalar y elevar a Coordinación</button>
                    <button type="button" onclick="ui.returnBrandProposalToMkt('${this.escapeJsArg(state.user.coId)}')" class="min-h-[44px] bg-slate-800 border border-mars-magenta text-mars-magenta hover:bg-mars-magenta hover:text-white px-4 py-2 text-xs font-bold uppercase transition-all">↩️ Devolver a Marketing</button>
                </div>
            </div>`;
        }

        // --- 1. HISTORIAL DE SANCIONES DE LA STARTUP Y CUADRO DISCIPLINARIO AEE ---
        co.sanctions = Array.isArray(co.sanctions) ? co.sanctions : [];
        const activeSanctions = co.sanctions.filter(s => s && !s.revoked);
        const hasSanctions = co.sanctions.length > 0;
        const totalSanctionsAmount = activeSanctions.reduce((acc, s) => acc + Math.abs(Number(s.amount || 0)), 0);

        const hasResolutions = co.executiveResolutions && co.executiveResolutions.length > 0;

        const sanctionsListHtml = hasSanctions ? `
            <div class="space-y-3">
                ${co.sanctions.map(s => {
                    const absAmt = Math.abs(Number(s.amount || 0));
                    const igePenPts = absAmt >= 200 ? 6 : (absAmt >= 100 ? 3 : 1);
                    const gPen = Number(s.gradePenalty || 0);
                    const hasGradePen = Number.isFinite(gPen) && gPen < 0;
                    const strikeCls = s.revoked ? 'line-through text-slate-400' : '';
                    return `
                    <div class="p-3.5 ${s.revoked ? 'bg-slate-900/50 border-slate-700 opacity-70' : 'bg-red-950/20 border-red-500/40'} border rounded-sm flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3">
                        <div class="min-w-0 flex-1">
                            <div class="flex items-center gap-2 flex-wrap mb-1">
                                <span class="px-2 py-0.5 text-[10px] font-mono font-bold uppercase ${s.revoked ? 'bg-slate-800 border-slate-600 text-slate-400' : 'bg-red-950 border-red-500 text-red-300'} border">${this.escapeHTML(s.agency || 'Agencia Reguladora')}</span>
                                <span class="text-[11px] font-mono text-slate-400">${this.escapeHTML(s.date || '--')}</span>
                                ${s.revoked ? `<span class="px-2 py-0.5 text-[10px] font-mono font-bold uppercase bg-emerald-950/70 border border-emerald-500/60 text-emerald-300">↩️ Retirada por Coordinación</span>` : ''}
                                ${s.id ? `<span class="text-[10px] font-mono text-slate-500">[${this.escapeHTML(s.id)}]</span>` : ''}
                            </div>
                            <h4 class="text-xs font-bold text-white uppercase">${this.escapeHTML(s.article || 'Infracción Disciplinaria')}</h4>
                            <p class="text-xs text-slate-300 mt-1 italic bg-black/40 p-2 border-l-2 border-red-500/70">"${this.escapeHTML(s.reason || 'Sin observaciones adicionales del inspector.')}"</p>
                            <div class="flex flex-wrap items-center gap-2 mt-2">
                                <span class="px-2 py-0.5 text-[11px] font-mono font-bold rounded border ${s.revoked ? 'bg-slate-900 border-slate-700 text-slate-400 line-through' : 'bg-amber-950/60 border-amber-500/50 text-amber-300'}">📉 Liga IGE: -${igePenPts} ${igePenPts === 1 ? 'pt' : 'pts'}</span>
                                ${hasGradePen ? `<span class="px-2 py-0.5 text-[11px] font-mono font-bold rounded border ${s.revoked ? 'bg-slate-900 border-slate-700 text-slate-400 line-through' : 'bg-red-950/70 border-mars-magenta/60 text-red-300'}">📝 Nota: ${gPen.toFixed(2).replace('.', ',')} pt${s.subject ? ` en ${this.escapeHTML(s.subject)}` : ''}${s.critName ? ` (${this.escapeHTML(s.critName)})` : ''}</span>` : ''}
                            </div>
                        </div>
                        <div class="shrink-0 text-right sm:text-right w-full sm:w-auto border-t sm:border-t-0 border-slate-800 pt-2 sm:pt-0">
                            <span class="text-[10px] font-mono uppercase ${s.revoked ? 'text-slate-400' : 'text-red-400'} block font-bold">${s.revoked ? 'Multa Anulada' : 'Multa Aplicada'}</span>
                            <span class="text-base sm:text-lg font-orbitron font-black ${s.revoked ? strikeCls : 'text-red-400'}">${Number(s.amount || 0).toFixed(2)} €v</span>
                        </div>
                    </div>`;
                }).join('')}
            </div>
        ` : `
            <div class="p-3.5 bg-emerald-950/20 border border-emerald-500/30 rounded-sm flex items-center gap-3">
                <span class="text-2xl">🛡️</span>
                <div>
                    <h4 class="text-xs font-bold text-emerald-400 uppercase font-orbitron">Sin sanciones (0 multas)</h4>
                    <p class="text-[11px] text-slate-300">Tu empresa no tiene sanciones ni multas registradas.</p>
                </div>
            </div>
        `;

        const regulatoryArticlesList = (typeof AEE_SANCTION_ARTICLES_DEF !== 'undefined') ? AEE_SANCTION_ARTICLES_DEF : [];
        const regulatoryListBodyHtml = `
            <div class="space-y-3 text-xs bg-black/60 border border-slate-800 p-3.5 rounded-sm">
                <p class="text-[11px] text-slate-300 leading-relaxed mb-2">
                    Normas oficiales de la <strong>Agencia Espacial Escolar (AEE)</strong>. Las sanciones descuentan saldo de la empresa, restan puntos en la <strong>Liga IGE</strong> (Leve -10 €v = -1 pt · Moderada -100 €v = -3 pts · Grave -200 €v = -6 pts) y, si van ligadas a un entregable, pueden ajustar la nota (-0,25 a -1,00 pt).
                </p>
                <div class="grid grid-cols-1 gap-2.5">
                    ${regulatoryArticlesList.map(art => `
                        <div class="p-2.5 bg-slate-900/80 border border-slate-800 rounded">
                            <div class="flex items-center justify-between gap-2 flex-wrap mb-1">
                                <span class="font-orbitron font-bold text-amber-300 text-xs">${this.escapeHTML(art.code)}: ${this.escapeHTML(art.shortTitle || art.title)}</span>
                                <span class="text-[10px] font-mono px-2 py-0.5 bg-red-950/50 border border-red-500/40 text-red-300">${this.escapeHTML(art.criteria || (art.amounts ? art.amounts.map(a => a + ' €v').join(' / ') : 'Multa €v'))}</span>
                            </div>
                            <p class="text-[11px] text-slate-300">${this.escapeHTML(art.desc)}</p>
                            ${art.scheduleBreakdown ? `
                                <div class="mt-2 pt-2 border-t border-slate-800/80 space-y-1 bg-black/40 p-2 rounded">
                                    <span class="text-[10px] font-mono text-amber-400 font-bold uppercase block">Entregas tardías (Google Drive):</span>
                                    ${art.scheduleBreakdown.map(sb => `
                                        <div class="flex items-start gap-2 text-[11px]">
                                            <span class="font-mono font-bold text-red-400 shrink-0">• ${this.escapeHTML(sb.tier)}:</span>
                                            <span class="text-slate-300">${this.escapeHTML(sb.condition)}</span>
                                        </div>
                                    `).join('')}
                                </div>
                            ` : ''}
                        </div>
                    `).join('')}
                </div>
            </div>`;
        const regulatoryFrameworkHtml = `
            <div class="mt-4 pt-3 border-t border-slate-800">
                <details class="group cursor-pointer">
                    <summary class="min-h-[44px] flex items-center justify-between text-xs font-mono font-bold uppercase text-mars-cyan hover:text-white transition-colors py-2 select-none">
                        <span class="flex items-center gap-2">
                            <span>📖</span>
                            <span>Ver normas y sanciones posibles</span>
                        </span>
                        <span class="text-xs transition-transform group-open:rotate-180">▼</span>
                    </summary>
                    <div class="mt-3">${regulatoryListBodyHtml}</div>
                </details>
            </div>
        `;

        const crisisResolutionsHtml = (!hasSanctions && !hasResolutions) ? `
        <details id="crisis-resolutions-panel" class="terminal-border bg-mars-card border-t-4 border-t-emerald-500/70">
            <summary class="min-h-[44px] p-4 flex items-center justify-between gap-2 cursor-pointer select-none">
                <span class="text-xs font-orbitron font-bold text-emerald-400 uppercase">🛡️ Sin sanciones (0 multas)</span>
                <span class="text-xs font-mono text-mars-cyan shrink-0">Ver normas ▾</span>
            </summary>
            <div class="px-4 pb-4 pt-2 border-t border-slate-800/80 space-y-3">
                ${regulatoryListBodyHtml}
            </div>
        </details>` : `
        <div id="crisis-resolutions-panel" class="terminal-border bg-mars-card p-4 sm:p-5 border-t-4 border-t-mars-magenta">
            <div class="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-2 mb-3 border-b border-mars-border pb-2.5">
                <div>
                    <div class="flex items-center gap-2">
                        <span class="px-2 py-0.5 text-[10px] font-mono uppercase bg-mars-magenta/20 border border-mars-magenta text-mars-magenta font-bold">Normas y sanciones</span>
                        <span class="text-xs text-slate-400 font-mono">[ACTIVAS: ${activeSanctions.length}]</span>
                    </div>
                    <h3 class="font-orbitron text-mars-magenta text-sm sm:text-base uppercase tracking-tighter mt-1 flex items-center gap-2">${typeof marsIcon === 'function' ? marsIcon('scale', 'w-4 h-4 shrink-0') : ''}<span>Sanciones registradas</span></h3>
                </div>
                ${hasSanctions ? `
                    <span class="text-xs font-mono text-red-400 bg-red-950/60 border border-red-500/50 px-2.5 py-1">Total Multas: -${totalSanctionsAmount.toFixed(2)} €v</span>
                ` : ''}
            </div>

            <!-- Historial de Sanciones -->
            <div class="mb-4">
                <span class="text-xs font-mono font-bold text-slate-300 uppercase block mb-2">Historial de Sanciones de la Startup</span>
                ${sanctionsListHtml}
            </div>

            <!-- Resoluciones Ejecutivas del CEO -->
            ${hasResolutions ? `
                <div class="mt-4 pt-3 border-t border-slate-800">
                    <span class="text-xs font-mono font-bold text-slate-300 uppercase block mb-2">Acuerdos registrados</span>
                    <div class="space-y-2">
                        ${co.executiveResolutions.map(r => `
                            <div class="bg-black/80 border border-slate-800 p-3 flex flex-wrap justify-between items-center gap-2">
                                <div class="min-w-0 flex-1">
                                    <span class="text-xs font-bold text-white uppercase block">${this.escapeHTML(r.crisisTitle || r.title || 'Resolución')}</span>
                                    <span class="text-xs text-slate-300 block break-words">${this.escapeHTML(r.action || r.decision || r.desc || '')}</span>
                                    <span class="text-[10px] text-slate-400 font-mono block mt-0.5">${this.escapeHTML(r.date || '')}</span>
                                </div>
                                ${(() => { const safeResUrl = this.sanitizeDriveUrl(r.driveUrl); return safeResUrl ? `<a href="${safeResUrl}" target="_blank" rel="noopener noreferrer" class="min-h-[44px] inline-flex items-center gap-1 px-3 py-1.5 text-xs bg-cyan-950/40 text-cyan-400 border border-cyan-500/30 rounded font-mono hover:bg-cyan-900/50 shrink-0">${typeof marsIcon === 'function' ? marsIcon('file-text', 'w-4 h-4 shrink-0') : ''}<span>Abrir en Google Drive ↗</span></a>` : ''; })()}
                            </div>
                        `).join('')}
                    </div>
                </div>
            ` : ''}

            <!-- Cuadro Consultivo AEE -->
            ${regulatoryFrameworkHtml}
        </div>`;

        const openPendingVoteCount = (co.votingMotions || []).filter(m => m && m.status === 'ABIERTA' && (!m.votes || !m.votes[state.user.role])).length;
        const sortedMotions = (co.votingMotions || []).filter(Boolean).sort((a, b) => {
            const aNeed = (a.status === 'ABIERTA' && (!a.votes || !a.votes[state.user.role])) ? 0 : (a.status === 'ABIERTA' ? 1 : 2);
            const bNeed = (b.status === 'ABIERTA' && (!b.votes || !b.votes[state.user.role])) ? 0 : (b.status === 'ABIERTA' ? 1 : 2);
            return aNeed - bNeed;
        });

        const isAssignedAuxRes = (state.user.role === 'AUXILIAR' && Boolean(co.auxRoleDept));
        const isUnassignedAuxRes = (state.user.role === 'AUXILIAR' && !co.auxRoleDept);
        const auxResPillHtml = isAssignedAuxRes ? `
            <div class="bg-cyan-950/50 border border-mars-cyan/60 px-3.5 py-2 rounded text-xs text-cyan-200 font-sans">
                🤝 Apoyando a <strong>${this.escapeHTML(co.auxRoleDept.replace('_', ' '))}</strong> · Aquí en Asamblea tu voto cuenta como <strong>6º socio independiente</strong>.
            </div>` : (isUnassignedAuxRes ? `
            <div class="bg-cyan-950/50 border border-mars-cyan/60 px-3.5 py-2 rounded text-xs text-cyan-200 font-sans">
                🤝 Actúas como <strong>Socio Auxiliar · Apoyo General</strong> · Aquí en Asamblea tu voto cuenta como <strong>6.º socio independiente</strong>.
            </div>` : '');

        const activeResTab = ['decisiones', 'gestiones', 'normas'].includes(this.resolutionsSubTab) ? this.resolutionsSubTab : 'decisiones';
        const hasPendingBrandForCeo = isCEO && Boolean(co.brandApproval && co.brandApproval.status === 'PENDIENTE_CEO');
        const hasPendingNameRej = isCEO && Boolean(co.nameChangeRequest && ['RECHAZADO', 'DENEGADO', 'DENEGADA'].includes(String(co.nameChangeRequest.status || '').toUpperCase()));
        const aesaStTab = String(co.launchLicense?.status || 'SIN_SOLICITAR').toUpperCase();
        const prelimDoneTab = Boolean(co.deliverables?.preliminaryReport && ((co.deliverables.preliminaryReport.status === 'DELIVERED_TO_TEACHER' && co.deliverables.preliminaryReport.driveUrl) || (typeof co.deliverables.preliminaryReport === 'string' && co.deliverables.preliminaryReport.length > 0)));
        const purchaseDoneTab = (co.orders || []).some(o => o && (o.status === 'EJECUTADO' || o.status === 'PARCIAL_EJECUTADO' || (Array.isArray(o.items) && o.items.some(it => it && it.executed))));
        const hasAesaActionCeo = isCEO && ((aesaStTab === 'DENEGADA') || (aesaStTab === 'SIN_SOLICITAR' && prelimDoneTab && purchaseDoneTab));
        const pendingGestionesCount = (hasPendingBrandForCeo ? 1 : 0) + (hasPendingNameRej ? 1 : 0) + (hasAesaActionCeo ? 1 : 0);
        const activeSanctionsCount = activeSanctions.length;
        const activePeerEvalPhaseRes = ['I', 'II', 'III', 'IV'].includes(String(state.data?.config?.peerEvalPhase || 'OFF').trim().toUpperCase())
            ? String(state.data.config.peerEvalPhase).trim().toUpperCase()
            : 'OFF';
        const myPeerSubmittedRes = Array.isArray(co.myPeerEvalSubmittedPhases) ? co.myPeerEvalSubmittedPhases : [];
        const hasPendingPeerEvalRes = Boolean(activePeerEvalPhaseRes !== 'OFF' && !state.user?.admin && !state.user?.isVip && state.user?.role && !myPeerSubmittedRes.includes(activePeerEvalPhaseRes));
        const normasBadgeCount = activeSanctionsCount + (hasPendingPeerEvalRes ? 1 : 0);
        const peerEvalCardHtml = typeof this.renderStudentPeerEvalCard === 'function' ? this.renderStudentPeerEvalCard(co) : '<div id="peer-eval-card"></div>';
        const resTabCls = (k) => activeResTab === k
            ? 'bg-mars-cyan text-black border-mars-cyan shadow-[0_0_10px_rgba(0,240,255,0.28)]'
            : 'bg-slate-900 border-slate-700 text-slate-200 hover:border-mars-cyan hover:text-white';
        const myHrReceipts = Array.isArray(co.myHrReceipts) ? co.myHrReceipts : [];
        const hrReceiptsBodyHtml = myHrReceipts.length === 0
            ? `<p class="text-xs text-slate-400 italic font-sans">No tienes comunicaciones registradas desde tu puesto.</p>`
            : myHrReceipts.map(rec => {
                const stUpper = String(rec.status || 'PENDIENTE').toUpperCase();
                const isResolved = stUpper === 'RESUELTO';
                const isWarned = !isResolved && Number(rec.warnedAt || 0) > 0;
                const badgeCls = isResolved
                    ? 'text-emerald-300 border-emerald-500/40 bg-emerald-950/40'
                    : (isWarned ? 'text-amber-300 border-amber-500/40 bg-amber-950/40' : 'text-cyan-300 border-cyan-500/40 bg-cyan-950/40');
                const badgeLabel = isResolved
                    ? '🟢 Cerrado por el claustro'
                    : (isWarned ? '🟡 En seguimiento por tutoría' : '🔵 Recibido por el claustro');
                const deptDisp = this.getDeptDisplayName ? this.getDeptDisplayName(rec.reportedDept) : String(rec.reportedDept || '');
                const updTs = Number(rec.resolvedAt || rec.warnedAt || rec.updatedAt || rec.createdAt || 0);
                const updDateStr = updTs > 0 ? new Date(updTs).toLocaleDateString('es-ES') : String(rec.date || '');
                return `
                <div class="bg-black/60 border border-slate-800 rounded p-2.5 space-y-1.5">
                    <div class="flex flex-wrap items-center justify-between gap-2">
                        <span class="px-2 py-0.5 text-[11px] font-mono font-bold border rounded ${badgeCls}">${badgeLabel}</span>
                        <span class="text-[10px] font-mono text-slate-400">${this.escapeHTML(updDateStr)}</span>
                    </div>
                    <details class="text-[11px] text-slate-300 font-sans">
                        <summary class="min-h-[44px] flex items-center gap-2 cursor-pointer select-none text-slate-400 hover:text-white font-mono">${typeof marsIcon === 'function' ? marsIcon('eye', 'w-4 h-4 shrink-0') : ''} Ver detalle ▾</summary>
                        <div class="pt-1 text-slate-300 space-y-0.5">
                            <div>Puesto consultado: <strong class="text-white">${this.escapeHTML(deptDisp)}</strong></div>
                            ${rec.date ? `<div class="text-[10px] text-slate-400 font-mono">Enviado: ${this.escapeHTML(rec.date)}</div>` : ''}
                        </div>
                    </details>
                </div>`;
            }).join('');
        const hrConfidentialCardHtml = `
            <div class="terminal-border bg-mars-card p-4 border-l-4 border-l-mars-magenta space-y-2.5">
                <h3 class="text-sm font-orbitron font-bold text-white uppercase flex items-center gap-2">${typeof marsIcon === 'function' ? marsIcon('lock', 'w-4 h-4 shrink-0') : ''}<span>Buzón confidencial al profesorado</span></h3>
                <p class="text-xs text-slate-200 leading-relaxed"><strong>100 % confidencial:</strong> si un compañero falta o no responde, avisa aquí. <strong>Ni el CEO ni tus compañeros lo verán jamás.</strong></p>
                <button type="button" onclick="ui.modalReportInactivity()" class="min-h-[44px] inline-flex items-center justify-center gap-1 w-full sm:w-auto px-4 py-2 bg-slate-900 border border-slate-600 text-slate-100 hover:border-mars-cyan text-xs font-bold uppercase rounded transition-colors">${typeof marsIcon === 'function' ? marsIcon('lock', 'w-4 h-4 shrink-0') : ''} Enviar aviso al profesorado</button>
                <details class="bg-slate-950/70 border border-slate-800 rounded mt-2">
                    <summary class="min-h-[44px] px-3 py-2 cursor-pointer select-none text-xs font-bold text-slate-200 hover:text-white flex items-center justify-between gap-2">
                        <span>📋 Estado de comunicaciones con tutoría</span>
                        <span class="text-[10px] font-mono text-slate-400">▾</span>
                    </summary>
                    <div class="p-3 pt-2 space-y-2 border-t border-slate-800/80">
                        <p class="text-[11px] text-slate-400 font-sans">Por tu privacidad en clase, no mostramos alertas ni globos emergentes. Consulta aquí tus avisos cuando estés a solas.</p>
                        ${hrReceiptsBodyHtml}
                    </div>
                </details>
            </div>`;
        const minutesBodyHtml = `
            <div class="space-y-3">
                ${(co.meetingMinutes && co.meetingMinutes.length > 0) ? co.meetingMinutes.map(m => `
                    <div class="bg-black/80 border border-slate-800 p-3.5 rounded flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3">
                        <div class="min-w-0 flex-1">
                            <div class="flex items-center gap-2 mb-1 flex-wrap">
                                <span class="text-xs font-bold text-mars-cyan uppercase">[${this.escapeHTML(m.topic || 'Reunión')}]</span>
                                <span class="text-[10px] text-slate-400 font-mono">${this.escapeHTML(m.date || '')}</span>
                                <span class="text-[10px] text-amber-400 font-mono">Por: ${this.escapeHTML(m.authorRole || 'CEO')}</span>
                            </div>
                            <h4 class="text-white font-bold text-xs sm:text-sm uppercase leading-snug">${this.escapeHTML(m.session || 'Acta de reunión')}</h4>
                        </div>
                        <div class="shrink-0">
                            ${(() => { const safeMinUrl = this.sanitizeDriveUrl(m.driveUrl); return safeMinUrl ? `
                                <a href="${safeMinUrl}" target="_blank" rel="noopener noreferrer" class="min-h-[44px] inline-flex items-center gap-1.5 px-3 py-1.5 text-xs bg-cyan-950/40 text-cyan-400 border border-cyan-500/30 rounded font-mono hover:bg-cyan-900/60 transition-colors">
                                    <span>📄 Abrir en Docs ↗</span>
                                </a>
                            ` : ''; })()}
                        </div>
                    </div>
                `).join('') : `<div class="terminal-border border-dashed p-5 text-center space-y-3">
                    <p class="text-slate-400 italic text-xs">${isCEO ? 'Todavía no hay actas registradas. Usa la plantilla oficial (DOC_16) para guardar los acuerdos de cada reunión.' : 'El CEO guarda aquí las actas de vuestras reuniones.'}</p>
                    ${isCEO ? `<button type="button" onclick="ui.modalRegisterMeetingMinute()" class="min-h-[44px] px-4 py-2 bg-mars-cyan/20 border border-mars-cyan text-mars-cyan hover:bg-mars-cyan hover:text-black text-xs font-bold uppercase transition-all">+ Guardar acta</button>` : ''}
                </div>`}
            </div>`;

        wrapper.innerHTML = `
        <div class="space-y-4">
            ${auxResPillHtml}
            <div class="flex flex-wrap items-center justify-between gap-2">
                <h2 class="font-orbitron text-white text-base sm:text-lg font-black uppercase tracking-tight flex items-center gap-2">${typeof marsIcon === 'function' ? marsIcon('scale', 'w-5 h-5 shrink-0') : ''}<span>Trámites y Asamblea</span></h2>
                ${headerActions}
            </div>
            <div class="flex flex-nowrap overflow-x-auto sm:overflow-visible gap-1.5 pb-1 sm:pb-0" role="tablist" aria-label="Secciones de Trámites y Asamblea">
                <button type="button" role="tab" aria-selected="${activeResTab === 'decisiones'}" onclick="ui.setResolutionsSubTab('decisiones')" class="shrink-0 flex-1 whitespace-nowrap min-h-[44px] px-3 py-2 rounded-lg border text-xs font-bold text-center leading-tight transition-colors inline-flex items-center justify-center gap-1.5 ${resTabCls('decisiones')}">${typeof marsIcon === 'function' ? marsIcon('vote', 'w-4 h-4') : ''}<span>Decisiones${openPendingVoteCount > 0 ? ` (${openPendingVoteCount})` : ''}</span></button>
                <button type="button" role="tab" aria-selected="${activeResTab === 'gestiones'}" onclick="ui.setResolutionsSubTab('gestiones')" class="shrink-0 flex-1 whitespace-nowrap min-h-[44px] px-3 py-2 rounded-lg border text-xs font-bold text-center leading-tight transition-colors inline-flex items-center justify-center gap-1.5 ${resTabCls('gestiones')}">${typeof marsIcon === 'function' ? marsIcon('clipboard-list', 'w-4 h-4') : ''}<span>Gestiones${pendingGestionesCount > 0 ? ` (${pendingGestionesCount})` : ''}</span></button>
                <button type="button" role="tab" aria-selected="${activeResTab === 'normas'}" onclick="ui.setResolutionsSubTab('normas')" class="shrink-0 flex-1 whitespace-nowrap min-h-[44px] px-3 py-2 rounded-lg border text-xs font-bold text-center leading-tight transition-colors inline-flex items-center justify-center gap-1.5 ${resTabCls('normas')}">${typeof marsIcon === 'function' ? marsIcon('shield-check', 'w-4 h-4') : ''}<span>Normas${activeSanctionsCount > 0 ? ` (${activeSanctionsCount})` : ''}</span>${hasPendingPeerEvalRes && typeof marsIcon === 'function' ? marsIcon('traffic-light', 'w-4 h-4') : ''}</button>
            </div>

            <!-- SUBPESTAÑA 1: DECISIONES -->
            <div role="tabpanel" aria-hidden="${activeResTab !== 'decisiones'}" class="${activeResTab === 'decisiones' ? 'space-y-4' : 'hidden'}">
                <div id="resolutions-motions-panel" class="terminal-border bg-mars-card p-4 sm:p-5 border-t-4 border-t-mars-cyan">
                    <div class="flex flex-wrap justify-between items-center mb-4 gap-2 border-b border-mars-border pb-2.5">
                        <h3 class="font-orbitron text-mars-cyan text-sm sm:text-base uppercase tracking-tighter flex items-center gap-2">${typeof marsIcon === 'function' ? marsIcon('vote', 'w-4 h-4 shrink-0') : ''}<span>Votaciones del equipo</span></h3>
                        <span class="text-xs text-slate-300 font-mono">${openPendingVoteCount > 0 ? `${openPendingVoteCount} por votar` : 'Al día'}</span>
                    </div>
                    <div class="space-y-4">
                        ${(() => {
                            const renderMotionCard = (m) => {
                            const votes = Object.values(m.votes || {});
                            const y = votes.filter(v => v === 'A_FAVOR' || v === 'A FAVOR').length;
                            const n = votes.filter(v => v === 'EN_CONTRA' || v === 'EN CONTRA').length;
                            const abst = votes.filter(v => v === 'NO_ESTOY_SEGURO').length;
                            const total = y + n + abst;
                            const myVote = m.votes ? m.votes[state.user.role] : null;
                            const allRoleKeys = ['CEO', 'TECNICO', 'FINANZAS', 'MARKETING', 'OPERACIONES_IA'];
                            if (co.auxRoleDept || co.auxRoleRequest?.status === 'APROBADO' || co.roles?.AUXILIAR) {
                                allRoleKeys.push('AUXILIAR');
                            }
                            const totalRoles = allRoleKeys.length;
                            
                            let actions = '';
                            if(m.status === 'ABIERTA') {
                                if(!myVote) {
                                    actions = `<div class="flex flex-wrap gap-2 mt-3">
                                        <button type="button" onclick="ui.voteMotion('${this.escapeJsArg(m.id)}', 'A_FAVOR')" class="min-h-[44px] bg-mars-cyan text-black px-4 py-2 text-xs font-bold uppercase hover:bg-white transition-colors rounded-sm">✓ A Favor</button>
                                        <button type="button" onclick="ui.voteMotion('${this.escapeJsArg(m.id)}', 'EN_CONTRA')" class="min-h-[44px] bg-red-700 text-white px-4 py-2 text-xs font-bold uppercase hover:bg-white hover:text-red-700 transition-colors rounded-sm">✗ En Contra</button>
                                        <button type="button" onclick="ui.voteMotion('${this.escapeJsArg(m.id)}', 'NO_ESTOY_SEGURO')" class="min-h-[44px] bg-mars-yellow text-black px-4 py-2 text-xs font-bold uppercase hover:bg-white transition-colors rounded-sm">? No seguro</button>
                                    </div>`;
                                } else {
                                    actions = `<p class="text-xs text-mars-cyan mt-3 uppercase font-bold">Tu voto: ${this.escapeHTML(String(myVote).replace(/_/g, ' '))}</p>`;
                                }

                                if(isCEO && total >= totalRoles) {
                                    actions += `<button type="button" onclick="ui.resolveMotion('${this.escapeJsArg(m.id)}')" class="mt-3 min-h-[44px] bg-mars-yellow text-black px-4 py-2.5 text-xs font-bold uppercase w-full hover:bg-white transition-colors rounded-sm">Cerrar votación</button>`;
                                    if (state.user?.role === 'AUXILIAR') actions += `<p class="text-[11px] text-slate-300 font-sans mt-1">Actuando en apoyo a CEO · en empate decide el CEO titular.</p>`;
                                } else if (isCEO) {
                                    actions += `<button type="button" onclick="ui.resolveMotion('${this.escapeJsArg(m.id)}')" class="mt-3 min-h-[44px] bg-mars-yellow/20 border border-mars-yellow text-mars-yellow px-4 py-2.5 text-xs font-bold uppercase w-full hover:bg-mars-yellow hover:text-black transition-colors rounded-sm">Cerrar con los votos actuales</button>`;
                                    if (state.user?.role === 'AUXILIAR') actions += `<p class="text-[11px] text-slate-300 font-sans mt-1">Actuando en apoyo a CEO · en empate decide el CEO titular.</p>`;
                                } else if (myVote) {
                                    actions += `<p class="text-[11px] text-amber-300 font-sans mt-2 flex items-center gap-1.5">${typeof marsIcon === 'function' ? marsIcon('clock', 'w-3.5 h-3.5 shrink-0') : ''}<span>${total >= totalRoles ? 'Todos han votado · Turno del CEO para cerrar la votación.' : 'Esperando al resto de socios y al cierre del CEO.'}</span></p>`;
                                }
                                actions += `<details class="mt-2 bg-black/50 border border-slate-800 p-2 rounded text-xs">
                                    <summary class="min-h-[44px] flex items-center gap-2 cursor-pointer text-amber-300 font-mono font-bold select-none">${typeof marsIcon === 'function' ? marsIcon('handshake', 'w-4 h-4 shrink-0') : ''} ¿Compañero ausente o votación atascada?</summary>
                                    <div class="mt-2 pt-2 border-t border-slate-800 text-slate-300 space-y-2 font-sans">
                                        <p>• Si alguien falta hoy y bloquea la votación, avisa confidencialmente al profesorado.</p>
                                        <button type="button" onclick="ui.modalReportInactivity()" class="min-h-[44px] inline-flex items-center justify-center gap-1 px-3 py-1.5 bg-red-950/70 border border-red-500/50 text-red-200 hover:bg-red-800 text-xs font-bold uppercase rounded">${typeof marsIcon === 'function' ? marsIcon('shield-alert', 'w-4 h-4 shrink-0') : ''} Avisar al profesor</button>
                                    </div>
                                </details>`;
                            } else {
                                actions = `<p class="text-xs font-bold mt-3 uppercase ${m.result === 'APROBADA' ? 'text-mars-green' : 'text-mars-magenta'}">RESULTADO: ${this.escapeHTML(m.result)}</p>`;
                            }

                            return `
                            <div class="terminal-border bg-slate-900 p-4 border-l-4 ${m.status === 'ABIERTA' ? 'border-l-mars-yellow' : (m.result === 'APROBADA' ? 'border-l-mars-green' : 'border-l-mars-magenta')} w-full">
                                ${ui.renderWorkflowTracker(['Propuesta', 'Votación', 'Cierre (Acta)'], m.status === 'ABIERTA' ? (total > 0 ? 1 : 0) : 3)}
                                <div class="flex flex-wrap justify-between items-center gap-2 mb-2 mt-3"><div class="flex items-center gap-2 flex-wrap"><h4 class="text-white font-bold uppercase text-xs sm:text-sm break-words">${this.escapeHTML(m.title)}</h4>${(m.status === 'ABIERTA' && !myVote) ? '<span class="px-2 py-0.5 text-[11px] font-bold bg-mars-yellow/20 border border-mars-yellow text-mars-yellow rounded">👉 Te toca votar</span>' : ''}</div><span class="text-xs text-slate-300">${this.escapeHTML(m.date)}</span></div>
                                <div class="mb-3">
                                    ${(() => {
                                        const safeMotUrl = (m.driveUrl && typeof GOOGLE_DRIVE_REGEX !== 'undefined' && GOOGLE_DRIVE_REGEX.test(m.driveUrl))
                                            ? (this.sanitizeDriveUrl ? this.sanitizeDriveUrl(m.driveUrl) : encodeURI(m.driveUrl).replace(/"/g, '&quot;'))
                                            : '';
                                        return safeMotUrl
                                            ? `<a href="${safeMotUrl}" target="_blank" rel="noopener noreferrer" class="min-h-[44px] inline-flex items-center gap-1.5 px-3 py-1.5 text-xs bg-cyan-950/40 text-cyan-400 border border-cyan-500/30 rounded hover:bg-cyan-900/50 transition-colors font-mono"><span>Abrir Propuesta en Docs ↗</span></a>`
                                            : `<span class="text-xs text-mars-yellow/80 font-mono italic">Sin enlace de Google Drive adjunto</span>`;
                                    })()}
                                </div>
                                <div class="w-full bg-black h-2.5 flex rounded-sm overflow-hidden mb-1.5">
                                    <div class="bg-mars-cyan h-full transition-all" style="width: ${totalRoles>0?(y/totalRoles)*100:0}%"></div>
                                    <div class="bg-mars-yellow h-full transition-all" style="width: ${totalRoles>0?(abst/totalRoles)*100:0}%"></div>
                                    <div class="bg-red-600 h-full transition-all" style="width: ${totalRoles>0?(n/totalRoles)*100:0}%"></div>
                                </div>
                                <div class="flex flex-wrap justify-between gap-x-3 gap-y-1 text-xs font-bold text-slate-300 uppercase">
                                    <span class="text-mars-cyan">✓ ${y} A Favor</span>
                                    <span class="text-mars-yellow">? ${abst} No seguro</span>
                                    <span>Han votado: ${total}/${totalRoles}</span>
                                    <span class="text-red-400">✗ ${n} En Contra</span>
                                </div>
                                ${m.status === 'ABIERTA' ? (() => {
                                    const votedKeys = allRoleKeys.filter(rk => Boolean(m.votes && m.votes[rk]));
                                    const missingKeys = allRoleKeys.filter(rk => !(m.votes && m.votes[rk]));
                                    const fmtR = (rk) => this.escapeHTML(this.getDeptDisplayName ? this.getDeptDisplayName(rk) : rk);
                                    return `<div class="mt-2 pt-2 border-t border-slate-800/80 text-[11px] font-sans flex flex-col gap-0.5">
                                        <span class="text-emerald-300"><strong>✓ Votaron:</strong> ${votedKeys.length ? votedKeys.map(fmtR).join(', ') : 'Nadie todavía'}</span>
                                        <span class="text-amber-300 inline-flex items-center gap-1">${typeof marsIcon === 'function' ? marsIcon('clock', 'w-3.5 h-3.5 shrink-0') : ''}<span><strong>Faltan por votar:</strong> ${missingKeys.length ? missingKeys.map(fmtR).join(', ') : 'Todos han votado'}</span></span>
                                    </div>`;
                                })() : ''}
                                ${actions}
                            </div>`;
                            };
                            const openMotions = sortedMotions.filter(m => m.status === 'ABIERTA');
                            const closedMotions = sortedMotions.filter(m => m.status !== 'ABIERTA');
                            if (sortedMotions.length === 0) {
                                return `<div class="terminal-border border-dashed p-6 text-center space-y-3">
                                    <p class="text-slate-300 italic text-xs">Todavía no hay ninguna votación. Si necesitáis decidir algo en equipo, proponed una aquí.</p>
                                    <button type="button" onclick="ui.modalMotion()" class="min-h-[44px] px-4 py-2 bg-mars-yellow/20 border border-mars-yellow text-mars-yellow hover:bg-mars-yellow hover:text-black text-xs font-bold uppercase transition-all rounded-sm">+ Proponer votación</button>
                                </div>`;
                            }
                            return `
                                ${openMotions.map(renderMotionCard).join('') || (closedMotions.length > 0 ? '<p class="text-xs text-slate-400 font-mono italic">No hay votaciones abiertas ahora mismo.</p>' : '')}
                                ${closedMotions.length > 0 ? `
                                <details class="bg-black/50 border border-slate-800 rounded p-3">
                                    <summary class="min-h-[44px] flex items-center justify-between cursor-pointer text-xs font-mono font-bold text-slate-300 hover:text-mars-cyan select-none">
                                        <span>📁 Ver votaciones cerradas (${closedMotions.length})</span>
                                        <span class="text-mars-cyan">▼</span>
                                    </summary>
                                    <div class="mt-3 space-y-3">${closedMotions.map(renderMotionCard).join('')}</div>
                                </details>` : ''}
                            `;
                        })()}
                    </div>
                </div>

                <!-- ACTAS DE REUNIONES (DOC_16) -->
                ${isCEO ? `
                <div id="resolutions-minutes-panel" class="terminal-border bg-mars-card p-4 sm:p-5 border-t-4 border-t-mars-cyan">
                    <div class="flex flex-col sm:flex-row justify-between items-start sm:items-center mb-4 gap-3 border-b border-mars-border pb-3">
                        <div class="min-w-0 flex-1">
                            <h3 class="font-orbitron text-mars-cyan text-sm sm:text-base uppercase tracking-tighter flex items-center gap-2">${typeof marsIcon === 'function' ? marsIcon('file-text', 'w-4 h-4 shrink-0') : ''}<span>Actas de reuniones</span></h3>
                            <p class="text-xs text-slate-300 mt-0.5">${(co.meetingMinutes || []).length} guardadas · acuerdos de equipo (DOC_16).</p>
                        </div>
                        <button type="button" onclick="ui.modalRegisterMeetingMinute()" class="shrink-0 w-full sm:w-auto justify-center min-h-[44px] bg-mars-cyan text-black px-4 py-2 text-xs font-black uppercase hover:bg-white transition-all whitespace-nowrap rounded-sm">+ Guardar nueva acta</button>
                    </div>
                    ${minutesBodyHtml}
                </div>` : `
                <details id="resolutions-minutes-panel" class="terminal-border bg-mars-card border-t-4 border-t-mars-cyan">
                    <summary class="min-h-[44px] px-4 py-3 flex items-center justify-between gap-2 cursor-pointer select-none">
                        <span class="font-orbitron text-mars-cyan text-xs sm:text-sm font-bold uppercase flex items-center gap-2">${typeof marsIcon === 'function' ? marsIcon('file-text', 'w-4 h-4 shrink-0') : ''}<span>Actas de reuniones (${(co.meetingMinutes || []).length})</span></span>
                        <span class="text-mars-cyan shrink-0">▾</span>
                    </summary>
                    <div class="px-4 pb-4 pt-2 border-t border-slate-800">${minutesBodyHtml}</div>
                </details>`}
            </div>

            <!-- SUBPESTAÑA 2: GESTIONES -->
            <div role="tabpanel" aria-hidden="${activeResTab !== 'gestiones'}" class="${activeResTab === 'gestiones' ? 'space-y-4' : 'hidden'}">
                ${ceoSloganApprovalHtml}
                ${(() => {
                    const aesaLic = co.launchLicense;
                    const aesaSt = aesaLic?.status || 'SIN_SOLICITAR';
                    const isAdminOrMaster = Boolean(state.user?.admin || co.unlockAllContracts === true);
                    const isAesaUnlocked = this.isLaunchLicenseUnlocked ? this.isLaunchLicenseUnlocked(co) : isAdminOrMaster;
                    const prelimObj = co.deliverables?.['preliminaryReport'];
                    const hasPrelimDone = isAdminOrMaster || (typeof state.hasPreliminaryDelivered === 'function' ? state.hasPreliminaryDelivered(co) : Boolean(prelimObj && ((prelimObj.status === 'DELIVERED_TO_TEACHER' && prelimObj.driveUrl) || (typeof prelimObj === 'string' && prelimObj.length > 0))));
                    const hasPurchaseDone = isAdminOrMaster || (typeof state.hasCompletedPurchase === 'function' ? state.hasCompletedPurchase(co) : Boolean(Array.isArray(co.orders) && co.orders.some(o => o && (['EJECUTADO', 'PARCIAL_EJECUTADO'].includes(String(o.status || '').toUpperCase()) || o.partialExecuted === true || (Array.isArray(o.items) && o.items.some(it => it && it.executed === true))))));
                    const hasApprovedPendingOps = !hasPurchaseDone && Boolean(Array.isArray(co.orders) && co.orders.some(o => o && o.type !== 'MARKETING' && ['APROBADO_FINANZAS', 'APROBADO_DOCENTE'].includes(String(o.status || '').toUpperCase())));
                    const hasPendingFinOrder = !hasPurchaseDone && !hasApprovedPendingOps && Boolean(Array.isArray(co.orders) && co.orders.some(o => o && o.type !== 'MARKETING' && String(o.status || '').toUpperCase() === 'PENDIENTE_FINANZAS'));
                    const isPrelimPendingCeo = !hasPrelimDone && Boolean(prelimObj && prelimObj.status === 'SUBMITTED_TO_CEO' && prelimObj.driveUrl);
                    const effRoleRes = this.getEffectiveRole(co);
                    const isCeoRes = effRoleRes === 'CEO';
                    const isTechRes = effRoleRes === 'TECNICO';
                    const curPhaseRes = (typeof this.getCurrentPhaseKey === 'function') ? this.getCurrentPhaseKey() : 'I';
                    const initFee = (typeof LAUNCH_LICENSE_FEE !== 'undefined') ? LAUNCH_LICENSE_FEE : 50;
                    const resubFee = (typeof LAUNCH_LICENSE_RESUBMISSION_FEE !== 'undefined') ? LAUNCH_LICENSE_RESUBMISSION_FEE : 10;
                    const isResub = Boolean(aesaSt === 'DENEGADA' && Number(aesaLic?.feePaid || 0) >= initFee);
                    const feeToPay = isResub ? resubFee : initFee;

                    let aesaTrackerIdx = 0;
                    if (aesaSt === 'APROBADA') aesaTrackerIdx = 4;
                    else if (aesaSt === 'PENDIENTE_DOCENTE') aesaTrackerIdx = 3;
                    else if (isAesaUnlocked) aesaTrackerIdx = 2;
                    else if (isPrelimPendingCeo || hasPrelimDone) aesaTrackerIdx = 1;

                    let aesaBadge = `<span class="text-[11px] font-black uppercase px-2 py-0.5 bg-slate-900 border border-slate-700 text-slate-400 inline-flex items-center gap-1">${typeof marsIcon === 'function' ? marsIcon('lock', 'w-4 h-4 shrink-0') : ''}<span>BLOQUEADA</span></span>`;
                    let aesaMsg = 'Requisitos: (1) Informe Técnico Preliminar entregado al profesorado y (2) primera compra aprobada por Finanzas y comprada por Operaciones.';
                    if (aesaSt === 'APROBADA') {
                        aesaBadge = '<span class="text-[11px] font-black uppercase px-2 py-0.5 bg-mars-green/20 border border-mars-green text-mars-green">✓ AUTORIZADA</span>';
                        aesaMsg = 'Permiso de vuelo concedido por Coordinación Docente. El Banco de Vuelos está habilitado para I+D.';
                    } else if (aesaSt === 'PENDIENTE_DOCENTE') {
                        aesaBadge = `<span class="text-[11px] font-black uppercase px-2 py-0.5 bg-amber-950/60 border border-amber-400 text-amber-300 inline-flex items-center gap-1">${typeof marsIcon === 'function' ? marsIcon('clock', 'w-4 h-4 shrink-0') : ''}<span>EN REVISIÓN</span></span>`;
                        aesaMsg = `Solicitud tramitada por el CEO (${Number(aesaLic?.feePaid || initFee)} €v abonados). Coordinación Docente tiene la aprobación final.`;
                    } else if (aesaSt === 'DENEGADA') {
                        aesaBadge = `<span class="text-[11px] font-black uppercase px-2 py-0.5 bg-red-950/60 border border-red-500 text-red-300 inline-flex items-center gap-1">${typeof marsIcon === 'function' ? marsIcon('x-circle', 'w-4 h-4 shrink-0') : ''}<span>DENEGADA · CORREGIR</span></span>`;
                        aesaMsg = `Motivo: "${this.escapeHTML(aesaLic?.rejectReason || 'Revisar documentación y permisos Drive')}".`;
                    } else if (isAesaUnlocked) {
                        aesaBadge = `<span class="text-[11px] font-black uppercase px-2 py-0.5 bg-mars-yellow/20 border border-mars-yellow text-mars-yellow inline-flex items-center gap-1">${typeof marsIcon === 'function' ? marsIcon('zap', 'w-4 h-4 shrink-0') : ''}<span>TURNO CEO · LISTA</span></span>`;
                        aesaMsg = `Requisitos completados. El CEO (o su Auxiliar vinculado) ya puede tramitar el Permiso de Vuelo AESA (${feeToPay} €v) para su aprobación final.`;
                    } else if (hasPrelimDone && !hasPurchaseDone) {
                        if (hasApprovedPendingOps) {
                            aesaBadge = `<span class="text-[11px] font-black uppercase px-2 py-0.5 bg-amber-950/60 border border-amber-400 text-amber-300 inline-flex items-center gap-1">${typeof marsIcon === 'function' ? marsIcon('package', 'w-4 h-4 shrink-0') : ''}<span>1ª COMPRA EN OPS</span></span>`;
                            aesaMsg = 'Informe Preliminar entregado y compra aprobada por Finanzas. Falta que Operaciones registre la recepción física en Taller.';
                        } else if (hasPendingFinOrder) {
                            aesaBadge = `<span class="text-[11px] font-black uppercase px-2 py-0.5 bg-amber-950/60 border border-amber-400 text-amber-300 inline-flex items-center gap-1">${typeof marsIcon === 'function' ? marsIcon('coins', 'w-4 h-4 shrink-0') : ''}<span>1ª COMPRA EN FINANZAS</span></span>`;
                            aesaMsg = 'Informe Preliminar entregado y pedido enviado. Falta que Finanzas lo apruebe y Operaciones registre la recepción física.';
                        } else {
                            aesaBadge = `<span class="text-[11px] font-black uppercase px-2 py-0.5 bg-mars-pink/15 border border-mars-pink/60 text-mars-pink-soft inline-flex items-center gap-1">${typeof marsIcon === 'function' ? marsIcon('shopping-cart', 'w-4 h-4 shrink-0') : ''}<span>FALTA 1ª COMPRA</span></span>`;
                            aesaMsg = 'Informe Preliminar entregado, pero falta la primera compra de materiales (aprobada por Finanzas y comprada por Operaciones).';
                        }
                    } else if (isPrelimPendingCeo) {
                        aesaBadge = `<span class="text-[11px] font-black uppercase px-2 py-0.5 bg-cyan-950/60 border border-mars-cyan text-mars-cyan inline-flex items-center gap-1">${typeof marsDot === 'function' ? marsDot('yellow') : ''}<span>VISADO CEO</span></span>`;
                        aesaMsg = 'El Informe Preliminar espera visado del CEO en Sala de Mando para avanzar hacia el permiso AESA.';
                    }

                    const purchaseStepCls = hasPurchaseDone
                        ? 'bg-emerald-950/40 border-mars-green/50 text-mars-green'
                        : ((hasApprovedPendingOps || hasPendingFinOrder)
                            ? 'bg-amber-950/40 border-amber-400/50 text-amber-300'
                            : 'bg-slate-900/80 border-mars-pink/40 text-mars-pink-soft');
                    const purchaseStepText = hasPurchaseDone
                        ? '✅ 2. 1ª compra recibida en Taller'
                        : (hasApprovedPendingOps
                            ? '📦 2. 1ª compra aprobada · falta recepción en Operaciones'
                            : (hasPendingFinOrder
                                ? '💰 2. 1ª compra enviada · pendiente de Finanzas'
                                : '🛒 2. 1ª compra recibida en Taller'));
                    const aesaChecklistHtml = (!isAesaUnlocked && aesaSt !== 'APROBADA' && aesaSt !== 'PENDIENTE_DOCENTE') ? `
                        <div class="grid grid-cols-1 sm:grid-cols-2 gap-2 my-2.5 text-[11px] font-mono">
                            <div class="px-2.5 py-1.5 rounded border ${hasPrelimDone ? 'bg-emerald-950/40 border-mars-green/50 text-mars-green' : 'bg-slate-900/80 border-slate-800 text-slate-300'}">${hasPrelimDone ? '✅' : '⏳'} 1. Preliminar entregado al docente</div>
                            <div class="px-2.5 py-1.5 rounded border ${purchaseStepCls}">${purchaseStepText}</div>
                        </div>` : '';

                    const isCollapsedPhaseIAesa = (curPhaseRes === 'I' && !isAdminOrMaster && !isAesaUnlocked && !isPrelimPendingCeo && aesaSt === 'SIN_SOLICITAR');
                    const cardBody = `
                    <div ${isCollapsedPhaseIAesa ? '' : 'id="aesa-license-tramite-panel" '}class="terminal-border bg-mars-card p-5 border-t-4 ${aesaSt === 'APROBADA' ? 'border-t-mars-green' : (aesaSt === 'DENEGADA' ? 'border-t-red-500' : 'border-t-mars-cyan')}">
                        <div class="flex flex-wrap justify-between items-center gap-2 border-b border-mars-border pb-2.5 mb-3">
                            <h3 class="font-orbitron font-bold text-white text-sm sm:text-base uppercase tracking-wide flex items-center gap-2">${typeof marsIcon === 'function' ? marsIcon('rocket', 'w-4 h-4 shrink-0') : ''}<span>Permiso de Vuelo (AESA)</span></h3>
                            ${aesaBadge}
                        </div>
                        ${this.renderWorkflowTracker ? this.renderWorkflowTracker(['Preliminar I+D', '1ª Compra + Visado', 'Permiso AESA', 'Coordinación'], aesaTrackerIdx) : ''}
                        ${aesaChecklistHtml}
                        <p class="text-xs text-slate-300 font-sans mt-2 mb-3 leading-relaxed">${aesaMsg}</p>
                        <div class="flex flex-wrap items-center gap-2">
                            ${(() => { const safeAesaUrl = (aesaLic?.driveUrl && typeof GOOGLE_DRIVE_REGEX !== 'undefined' && GOOGLE_DRIVE_REGEX.test(aesaLic.driveUrl)) ? this.sanitizeDriveUrl(aesaLic.driveUrl) : ''; return safeAesaUrl ? `
                                <a href="${safeAesaUrl}" target="_blank" rel="noopener noreferrer" class="min-h-[44px] inline-flex items-center gap-1.5 px-3 py-1.5 text-xs bg-cyan-950/50 text-cyan-300 border border-cyan-500/40 rounded font-mono hover:bg-cyan-900/70 transition-colors">
                                    <span>📄 Ver Permiso AESA en Drive ↗</span>
                                </a>
                            ` : ''; })()}
                            ${(() => { const safeAesaRejUrl = (aesaSt === 'DENEGADA' && aesaLic?.rejectReportUrl && typeof GOOGLE_DRIVE_REGEX !== 'undefined' && GOOGLE_DRIVE_REGEX.test(aesaLic.rejectReportUrl)) ? this.sanitizeDriveUrl(aesaLic.rejectReportUrl) : ''; return safeAesaRejUrl ? `
                                <a href="${safeAesaRejUrl}" target="_blank" rel="noopener noreferrer" class="min-h-[44px] inline-flex items-center gap-1.5 px-3 py-1.5 text-xs bg-red-950/60 text-red-200 border border-red-400/60 rounded font-mono hover:bg-red-900/70 transition-colors">
                                    <span>📄 Informe No Admisión ↗</span>
                                </a>
                            ` : ''; })()}
                            ${(isCeoRes && isAesaUnlocked && (aesaSt === 'SIN_SOLICITAR' || aesaSt === 'DENEGADA')) ? `
                                ${(feeToPay > 0 && this.isCompanyBankrupt && this.isCompanyBankrupt(co))
                                    ? `<button type="button" onclick="ui.notifyBankruptcyLock()" class="min-h-[44px] inline-flex items-center justify-center gap-1 flex-1 bg-slate-900 border border-mars-magenta/60 text-red-300 font-black uppercase text-xs px-4 py-2 cursor-not-allowed">${typeof marsIcon === 'function' ? marsIcon('lock', 'w-4 h-4 shrink-0') : ''} Bloqueado (Saldo ≤ 0 €v)</button>`
                                    : `<button type="button" onclick="ui.modalLaunchLicense()" class="min-h-[44px] inline-flex items-center justify-center gap-1 flex-1 ${aesaSt === 'DENEGADA' ? 'bg-red-600 text-white hover:bg-white hover:text-red-700' : 'bg-mars-yellow text-black hover:bg-white'} font-black uppercase text-xs px-4 py-2 transition-all rounded-sm">${isResub ? `${typeof marsIcon === 'function' ? marsIcon('refresh', 'w-4 h-4 shrink-0') : ''} Subsanar AESA (${feeToPay} €v)` : `${typeof marsIcon === 'function' ? marsIcon('rocket', 'w-4 h-4 shrink-0') : ''} Tramitar AESA (${feeToPay} €v)`}</button>`
                                }
                            ` : ''}
                            ${(isTechRes && aesaSt === 'APROBADA') ? `
                                <button type="button" onclick="ui.navigate('tech')" class="min-h-[44px] inline-flex items-center justify-center gap-1 flex-1 bg-mars-green text-black font-black uppercase text-xs px-4 py-2 hover:bg-white transition-all rounded-sm">${typeof marsIcon === 'function' ? marsIcon('flask', 'w-4 h-4 shrink-0') : ''} Ir al Banco de Vuelos ➔</button>
                            ` : ''}
                            ${(aesaSt === 'APROBADA') ? `
                                <button type="button" onclick="ui.exportAesaLicensePDF('${this.escapeJsArg(state.user?.coId || '')}')" class="min-h-[44px] inline-flex items-center gap-1 px-3.5 py-2 bg-emerald-950/70 border border-emerald-400 text-emerald-200 hover:bg-emerald-400 hover:text-black font-black uppercase text-xs rounded transition-colors">${typeof marsIcon === 'function' ? marsIcon('file-text', 'w-4 h-4 shrink-0') : ''} Descargar Licencia PDF</button>
                            ` : ''}
                        </div>
                    </div>`;

                    if (isCollapsedPhaseIAesa) {
                        return `
                        <details id="aesa-license-tramite-panel" class="terminal-border bg-mars-card/80 border border-slate-800 rounded">
                            <summary class="min-h-[44px] px-4 py-3 cursor-pointer flex items-center justify-between gap-2 text-xs font-mono text-slate-300 hover:text-white select-none">
                                <span>🔒 Próxima Fase (Fase II): Permiso de Vuelo (AESA)</span>
                                <span class="text-mars-cyan shrink-0">▾</span>
                            </summary>
                            <div class="p-2 pt-0">${cardBody}</div>
                        </details>`;
                    }
                    return cardBody;
                })()}
                ${(() => {
                    const isAuxActiveCard = (co.auxRoleRequest?.status === 'APROBADO' || Boolean(co.auxRoleDept) || Boolean(co.roles?.AUXILIAR));
                    const isAuxPendCard = (co.auxRoleRequest?.status === 'PENDIENTE');
                    const auxDeptTxt = co.auxRoleDept ? (this.getDeptDisplayName ? this.getDeptDisplayName(co.auxRoleDept) : co.auxRoleDept.replace('_', ' ')) : 'Apoyo General (6.º socio con voto)';
                    const auxStateLabel = isAuxActiveCard
                        ? `✅ Activo · ${this.escapeHTML(auxDeptTxt)}`
                        : (isAuxPendCard ? `⏳ Solicitud pendiente (${this.escapeHTML(co.auxRoleRequest?.dept || 'Dpto.')})` : '○ Sin activar en la startup');
                    const auxOwnNote = state.user?.role === 'AUXILIAR'
                        ? (co.auxRoleDept
                            ? `<p class="text-[11px] text-cyan-200 font-sans mt-1">Apoyas a <strong>${this.escapeHTML(auxDeptTxt)}</strong> y mantienes voto propio en la Asamblea.</p>`
                            : `<p class="text-[11px] text-amber-300 font-sans mt-1">Pide al CEO que te asigne un departamento para ayudar en sus tareas.</p>`)
                        : '';
                    return `
                    <div id="resolutions-aux-panel" class="terminal-border bg-mars-card p-4 border-t-2 border-t-mars-cyan flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3">
                        <div class="min-w-0">
                            <span class="text-[11px] font-mono uppercase text-mars-cyan font-bold block">🤝 6.º Socio Auxiliar</span>
                            <p class="text-xs text-white font-bold mt-0.5">${auxStateLabel}</p>
                            ${auxOwnNote}
                        </div>
                        ${state.user?.role === 'CEO' ? `<button type="button" onclick="ui.modalCreateAuxRole()" class="min-h-[44px] w-full sm:w-auto px-3.5 py-2 bg-slate-900 border border-mars-cyan text-mars-cyan hover:bg-mars-cyan hover:text-black text-xs font-bold uppercase rounded transition-colors shrink-0">Gestionar Auxiliar</button>` : ''}
                    </div>`;
                })()}
                ${nameChangeHtml}
            </div>

            <!-- SUBPESTAÑA 3: NORMAS Y AYUDA -->
            <div role="tabpanel" aria-hidden="${activeResTab !== 'normas'}" class="${activeResTab === 'normas' ? 'space-y-4' : 'hidden'}">
                ${activePeerEvalPhaseRes !== 'OFF' ? `${peerEvalCardHtml}\n                ${crisisResolutionsHtml}` : `${crisisResolutionsHtml}\n                ${peerEvalCardHtml}`}
                ${hrConfidentialCardHtml}
            </div>
        </div>`;
        el.appendChild(wrapper);
    },

    modalStatutoryNameChange() {
        if (!state.user || this.getEffectiveRole() !== 'CEO') return;
        const co = state.data.companies[state.user.coId];
        if (!co) return;

        const reasons = typeof NAME_CHANGE_REASONS_DEF !== 'undefined' ? NAME_CHANGE_REASONS_DEF : [
            { id: "REORIENTACION_ESTRATEGICA", label: "Reorientación estratégica y pivotaje del modelo de negocio" },
            { id: "FUSION_DEPARTAMENTAL", label: "Fusión o reestructuración de departamentos internos" },
            { id: "ALINEACION_AEE", label: "Alineación con nuevos objetivos de la misión aeroespacial AEE" },
            { id: "MARCA_INTERNACIONAL", label: "Homogeneización de identidad de marca y denominación internacional" },
            { id: "ASAMBLEA_SOCIOS", label: "Resolución aprobada por mayoría en Asamblea General de Socios" }
        ];
        const reasonsOptions = reasons.map(r => `<option value="${this.escapeHTML(r.label)}">${this.escapeHTML(r.label)}</option>`).join('');

        const rawBalStat = Number(co.balance || 0);
        const curBalStat = typeof state.getFreeVirtualBalance === 'function' ? state.getFreeVirtualBalance(co) : rawBalStat;
        const committedStat = Math.max(0, Math.round((rawBalStat - curBalStat) * 100) / 100);
        const ncrPrev = co.nameChangeRequest || null;
        const ncrPrevSt = String(ncrPrev?.status || '').toUpperCase();
        const legacyDeniedPrev = Boolean(ncrPrev && ncrPrev.hasDeniedBefore === undefined && (ncrPrevSt === 'ARCHIVADO' || Boolean(ncrPrev.rejectReason || ncrPrev.rejectionReason)));
        const isResubStat = Boolean(ncrPrev && (ncrPrev.hasDeniedBefore || ['RECHAZADO', 'DENEGADO', 'DENEGADA'].includes(ncrPrevSt) || legacyDeniedPrev));
        const feeStat = isResubStat ? 10 : 50;
        const lowBalStatBanner = curBalStat < feeStat
            ? `<div class="p-2.5 bg-red-950/70 border border-red-500 text-red-200 text-xs font-sans rounded">⚠️ <strong>Saldo libre insuficiente:</strong> Tienes <strong>${curBalStat.toFixed(2)} €v libres</strong>${committedStat > 0 ? ` (${rawBalStat.toFixed(2)} €v en caja − ${committedStat.toFixed(2)} €v comprometidos en pedidos de tienda oficial)` : ''} y este trámite cuesta <strong>${feeStat}.00 €v</strong>.</div>`
            : '';
        const html = `
            <div class="space-y-4 font-sans text-xs">
                ${lowBalStatBanner}
                <div class="p-3 bg-amber-950/40 border border-amber-500/50 text-slate-200 space-y-1 rounded">
                    <p class="text-amber-400 font-bold uppercase">⚖️ Coste del cambio de nombre:</p>
                    <p class="font-sans text-[11px] leading-relaxed">
                        El cambio de nombre se solicita con la plantilla oficial en Google Docs. La tasa actual es de <strong>${feeStat} €v</strong>: si retiras la solicitud mientras sigue pendiente se te devuelve íntegra; si Coordinación la deniega no es reembolsable y volver a presentar costará <strong>10 €v</strong>.
                    </p>
                </div>
                <div>
                    <label class="text-slate-400 uppercase font-bold block mb-1">Nombre actual de la empresa</label>
                    <input aria-label="Nombre actual de la empresa" type="text" value="${this.escapeAttr(co.name)}" disabled class="w-full min-h-[44px] bg-black/60 border border-slate-700 p-2.5 text-white font-bold opacity-75">
                </div>
                <div>
                    <label for="statutory-name-reason" class="text-mars-yellow uppercase font-bold block mb-1">1. Motivo del cambio de nombre</label>
                    <select id="statutory-name-reason" class="w-full min-h-[44px] bg-slate-900 border border-slate-700 p-2.5 text-base sm:text-xs text-white uppercase outline-none focus:border-mars-yellow">
                        ${reasonsOptions}
                    </select>
                </div>
                <div class="space-y-1.5">
                    <span class="text-mars-yellow uppercase font-bold block mb-1">2. Haz tu copia y pega el enlace <span class="text-slate-400 font-normal normal-case">(no /copy)</span></span>
                    <div class="mb-2">
                        ${this.renderDocTemplateBtn('DOC_1_DENOMINACION', '📄 Plantilla de cambio de nombre')}
                    </div>
                    <label for="statutory-drive-url" class="text-mars-cyan uppercase font-bold block mb-1">Enlace a tu solicitud en Google Drive o Docs</label>
                    ${(() => {
                        const dt = this.renderDriveTestBtnHtml ? this.renderDriveTestBtnHtml('statutory-drive-url', 'statutory-perm-check') : { btn: '', checkbox: '' };
                        return `
                        <div class="flex flex-col sm:flex-row gap-2">
                            <input type="url" id="statutory-drive-url" placeholder="https://docs.google.com/document/d/... o https://drive.google.com/..." onfocus="this.scrollIntoView({ behavior: 'smooth', block: 'center' })" class="flex-1 min-h-[44px] bg-slate-900 border border-mars-cyan p-2.5 text-base sm:text-xs text-white outline-none focus:border-white font-mono" required>
                            ${dt.btn || ''}
                        </div>
                        <div class="mt-2">
                            <span class="text-xs text-mars-cyan font-bold uppercase block mb-1">3. Comprueba permisos y envía</span>
                            ${dt.checkbox || ''}
                        </div>`;
                    })()}
                </div>
                <div class="p-2.5 bg-black/60 border border-slate-800 flex justify-between items-center text-xs rounded">
                    <span class="text-slate-300">Tasa del trámite${isResubStat ? ' (Subsanación)' : ''}:</span>
                    <span class="text-amber-400 font-bold font-orbitron">-${feeStat}.00 €v</span>
                </div>
            </div>
        `;
        const actions = `<button type="button" id="btn-submit-statutory" ${curBalStat < feeStat ? 'disabled' : ''} onclick="ui.executeStatutoryNameChange()" class="min-h-[44px] inline-flex items-center justify-center gap-1 w-full sm:w-auto ${curBalStat < feeStat ? 'bg-slate-800 text-slate-400 cursor-not-allowed' : 'bg-amber-400 text-black hover:bg-white'} px-6 py-2.5 text-xs font-black uppercase tracking-wider transition-all shadow-[0_0_10px_rgba(255,204,0,0.3)]">${curBalStat < feeStat ? `${typeof marsIcon === 'function' ? marsIcon('lock', 'w-4 h-4 shrink-0') : ''} Saldo insuficiente (< ${feeStat} €v)` : `Solicitar cambio y abonar ${feeStat} €v`}</button>`;
        this.showModal("Cambiar nombre de la empresa", html, actions);
    },

    async executeStatutoryNameChange(skipConfirm = false) {
        if (!state.user || this.getEffectiveRole() !== 'CEO') return;
        const elReason = document.getElementById('statutory-name-reason');
        const elUrl = document.getElementById('statutory-drive-url');
        if (!elReason || !elUrl) return;

        const reason = this.cleanInput(elReason.value).trim();
        if (!reason) return this.notify("Debes seleccionar el motivo del cambio de nombre.", "warning");
        const urlCheck = this.validateStudentDriveUrl
            ? this.validateStudentDriveUrl(elUrl.value, elUrl, { required: true, label: 'la solicitud de cambio de nombre' })
            : { valid: Boolean(this.cleanInput(elUrl.value)), url: this.cleanInput(elUrl.value) };
        if (!urlCheck.valid) return;
        if (this.requireDrivePermCheck && !this.requireDrivePermCheck('statutory-perm-check')) return;
        const driveUrl = urlCheck.url;

        const coId = state.user.coId;
        const co = state.data.companies[coId];
        if (!co) return;
        if (co.nameChangeRequest && co.nameChangeRequest.status === 'PENDIENTE') {
            return this.notify("Ya hay una solicitud de cambio de nombre pendiente de resolución.", "info");
        }
        if (this.isCompanyBankrupt && this.isCompanyBankrupt(co)) {
            return this.notifyBankruptcyLock();
        }
        const ncrPrevExec = co.nameChangeRequest || null;
        const ncrPrevExecSt = String(ncrPrevExec?.status || '').toUpperCase();
        const legacyDeniedExec = Boolean(ncrPrevExec && ncrPrevExec.hasDeniedBefore === undefined && (ncrPrevExecSt === 'ARCHIVADO' || Boolean(ncrPrevExec.rejectReason || ncrPrevExec.rejectionReason)));
        const isResubExec = Boolean(ncrPrevExec && (ncrPrevExec.hasDeniedBefore || ['RECHAZADO', 'DENEGADO', 'DENEGADA'].includes(ncrPrevExecSt) || legacyDeniedExec));
        const feeExec = isResubExec ? 10 : 50;
        const freeBalStat = typeof state.getFreeVirtualBalance === 'function' ? state.getFreeVirtualBalance(co) : Number(co.balance || 0);
        if (Number(co.balance || 0) < feeExec || freeBalStat < feeExec) {
            return this.notify(`Saldo libre insuficiente (${freeBalStat.toFixed(2)} €v libres): se requieren ${feeExec} €v para abonar la tasa del cambio de nombre.`, "error");
        }
        const doSendStatutory = async () => {
            if (this.acquireActionLock && !this.acquireActionLock('stat-name-' + coId, 2000)) return;
            return this._withModalSubmitBusy('btn-submit-statutory', async () => {
        const res = await state.executeAction('REQUEST_NAME_CHANGE', {
            coId,
            reason,
            driveUrl
        });
        if (res && res.ok) {
            this.closeModal();
            this.notify(`✅ Solicitud tramitada con éxito. Tasa de ${feeExec} €v abonada y remitida a Coordinación.`, "success");
            this.updateHUD();
            this.render();
        } else {
            this.notify(`❌ ${res?.error || 'No se pudo tramitar el cambio de nombre.'}`, "error");
        }
            });
        };
        return this.runWithDriveAccessGate(driveUrl, elUrl, { label: 'la solicitud de cambio de nombre', submitBtnId: 'btn-submit-statutory' }, () => {
            if (!skipConfirm && typeof this.confirmAction === 'function') {
                const afterFree = Math.max(0, freeBalStat - feeExec);
                return this.confirmAction(
                    '🏛️ Confirmar cambio de nombre',
                    `Tasa: -${feeExec}.00 €v · Saldo libre restante: ${afterFree.toFixed(2)} €v.\nLa solicitud pasará a revisión de Coordinación.`,
                    doSendStatutory,
                    `Sí, Abonar ${feeExec} €v y Enviar`
                );
            }
            return doSendStatutory();
        });
    },

    modalRegisterMeetingMinute() {
        if (!state.user) return;
        const co = state.data.companies?.[state.user.coId];
        if (!co || this.getEffectiveRole(co) !== 'CEO') {
            return this.notify("Acceso restringido: solo la Dirección General (CEO) puede registrar actas de comité.", "error");
        }
        const sessions = typeof MEETING_MINUTE_SESSIONS_DEF !== 'undefined' ? MEETING_MINUTE_SESSIONS_DEF : [
            { id: 'ORD_1_FASE_I', label: 'Sesión Ordinaria nº 1 — Planificación y Constitución (Fase I)' },
            { id: 'ORD_2_FASE_I', label: 'Sesión Ordinaria nº 2 — Asignación de Roles y Presupuesto (Fase I)' },
            { id: 'CIERRE_FASE_I', label: 'Sesión de Cierre de Fase I — Evaluación de Hitos y Patrocinios' },
            { id: 'ORD_3_FASE_II', label: 'Sesión Ordinaria nº 3 — Planificación de Ensayos I+D (Fase II)' },
            { id: 'ORD_4_FASE_II', label: 'Sesión Ordinaria nº 4 — Análisis Matemático y Licencia AESA (Fase II)' },
            { id: 'CIERRE_FASE_II', label: 'Sesión de Cierre de Fase II — Estado Financiero y Pruebas de Vuelo' },
            { id: 'ORD_5_FASE_III', label: 'Sesión Ordinaria nº 5 — Coordinación de Taller y Montaje (Fase III)' },
            { id: 'ORD_6_FASE_III', label: 'Sesión Ordinaria nº 6 — Negociación y Mercado B2B (Fase III)' },
            { id: 'CIERRE_FASE_III', label: 'Sesión de Cierre de Fase III — Balance de Taller y Cuentas' },
            { id: 'ORD_7_FASE_IV', label: 'Sesión Ordinaria nº 7 — Ensayo General del Pitch Final (Fase IV)' },
            { id: 'EXTRA_INTERDEPT', label: 'Sesión Extraordinaria de Coordinación Interdepartamental' },
            { id: 'EXTRA_GOBERNANZA', label: 'Sesión Extraordinaria de Mediación y Acuerdos de Gobernanza' }
        ];
        const sessionOptions = sessions.map(s => `<option value="${this.escapeHTML(s.label)}">${this.escapeHTML(s.label)}</option>`).join('');

        const html = `
            <div class="space-y-4 font-sans text-xs">
                <div class="p-3 bg-cyan-950/40 border border-cyan-500/40 text-slate-200 space-y-1 rounded">
                    <p class="text-cyan-400 font-bold uppercase">📓 Diario de reuniones:</p>
                    <p class="font-sans text-[11px] leading-relaxed">
                        Registra los acuerdos y compromisos de vuestras reuniones usando la plantilla oficial.
                    </p>
                </div>
                <div class="mb-2">
                    ${this.renderDocTemplateBtn('DOC_16_ACTA_COMITE', '📄 Plantilla de acta de reunión')}
                </div>
                <div>
                    <label for="meeting-minute-session" class="text-mars-yellow uppercase font-bold block mb-1">1. Sesión de la reunión</label>
                    <select id="meeting-minute-session" class="w-full min-h-[44px] bg-slate-900 border border-slate-700 p-2.5 text-base sm:text-xs text-white uppercase outline-none focus:border-mars-yellow">
                        ${sessionOptions}
                    </select>
                </div>
                <div>
                    <label for="meeting-minute-topic" class="text-mars-yellow uppercase font-bold block mb-1">Tema principal</label>
                    <select id="meeting-minute-topic" class="w-full min-h-[44px] bg-slate-900 border border-slate-700 p-2.5 text-base sm:text-xs text-white uppercase outline-none focus:border-mars-yellow">
                        <option value="ESTRATEGIA_HITOS">Estrategia Global y Reparto de Hitos</option>
                        <option value="DISENO_ID">Diseño Aeroespacial, Propelentes y Taller</option>
                        <option value="PRESUPUESTO_B2B">Presupuesto, Compras y 2.ª mano</option>
                        <option value="COMUNICACION_MKT">Identidad de Marca, Eslogan y Campañas</option>
                        <option value="PREPARACION_PITCH">Ensayos de Vuelo y Preparación del Pitch</option>
                    </select>
                </div>
                <div>
                    <label for="meeting-minute-drive-url" class="text-mars-cyan uppercase font-bold block mb-1">2. Enlace al acta en Google Drive o Docs <span class="text-slate-400 font-normal normal-case">(no /copy)</span></label>
                    ${(() => {
                        const dt = this.renderDriveTestBtnHtml ? this.renderDriveTestBtnHtml('meeting-minute-drive-url', 'meeting-minute-perm-check') : { btn: '', checkbox: '' };
                        return `
                        <div class="flex flex-col sm:flex-row gap-2">
                            <input type="url" id="meeting-minute-drive-url" placeholder="https://docs.google.com/document/d/... o https://drive.google.com/..." onfocus="this.scrollIntoView({ behavior: 'smooth', block: 'center' })" class="flex-1 min-h-[44px] bg-slate-900 border border-mars-cyan p-2.5 text-base sm:text-xs text-white outline-none focus:border-white font-mono" required>
                            ${dt.btn || ''}
                        </div>
                        <div class="mt-2">
                            <span class="text-xs text-mars-cyan font-bold uppercase block mb-1">3. Comprueba permisos y guarda</span>
                            ${dt.checkbox || ''}
                        </div>`;
                    })()}
                </div>
            </div>
        `;
        const actions = `<button type="button" id="btn-submit-minute" onclick="ui.submitMeetingMinute()" class="min-h-[44px] inline-flex items-center justify-center gap-1 w-full sm:w-auto bg-mars-cyan text-black px-6 py-2.5 text-xs font-black uppercase tracking-wider hover:bg-white transition-all shadow-[0_0_10px_rgba(0,255,204,0.3)]">${typeof marsIcon === 'function' ? marsIcon('file-text', 'w-4 h-4 shrink-0') : ''} Guardar acta</button>`;
        this.showModal("Registrar acta de reunión", html, actions);
    },

    async submitMeetingMinute() {
        if (!state.user) return;
        const coId = state.user.coId;
        const co = state.data.companies[coId];
        if (!co) return;
        const effRole = this.getEffectiveRole(co);
        if (effRole !== 'CEO') {
            return this.notify("Acceso restringido: solo la Dirección General (CEO) o su Auxiliar vinculado puede registrar actas.", "error");
        }
        const elSession = document.getElementById('meeting-minute-session');
        const elTopic = document.getElementById('meeting-minute-topic');
        const elUrl = document.getElementById('meeting-minute-drive-url');
        if (!elSession || !elTopic || !elUrl) return;

        const session = this.cleanInput(elSession.value).trim();
        const topic = this.cleanInput(elTopic.value).trim();
        if (!session) return this.notify("Debes seleccionar la sesión de la reunión.", "warning");
        const urlCheck = this.validateStudentDriveUrl
            ? this.validateStudentDriveUrl(elUrl.value, elUrl, { required: true, label: 'el acta de reunión' })
            : { valid: Boolean(this.cleanInput(elUrl.value)), url: this.cleanInput(elUrl.value) };
        if (!urlCheck.valid) return;
        if (this.requireDrivePermCheck && !this.requireDrivePermCheck('meeting-minute-perm-check')) return;
        const driveUrl = urlCheck.url;
        return this.runWithDriveAccessGate(driveUrl, elUrl, { label: 'el acta de reunión', submitBtnId: 'btn-submit-minute' }, async () => {
        if (this.acquireActionLock && !this.acquireActionLock('submit-minute-' + coId, 1500)) return;
        return this._withModalSubmitBusy('btn-submit-minute', async () => {

        const authorLabel = (state.user.role !== effRole) ? `${state.user.role} (${effRole})` : effRole;
        co.meetingMinutes = co.meetingMinutes || [];
        const newMinute = {
            id: 'ACTA-' + Date.now(),
            session: session,
            topic: topic,
            driveUrl: driveUrl,
            authorRole: authorLabel,
            date: new Date().toLocaleDateString(),
            timestamp: Date.now()
        };
        const prevUpdatedAt = co.updatedAt;
        co.meetingMinutes.unshift(newMinute);
        co.updatedAt = Date.now();
        state.saveLocalOnly();

        const ok = (typeof state.pushToCloud === 'function') ? await state.pushToCloud(false) : true;
        if (ok === false) {
            co.meetingMinutes = co.meetingMinutes.filter(x => x.id !== newMinute.id);
            co.updatedAt = prevUpdatedAt;
            state.saveLocalOnly();
            return this.notify("❌ No se pudo guardar el acta en el servidor. Revisa tu conexión e inténtalo de nuevo.", "error");
        }

        ui.pushNotification(coId, 'ALL', `📓 Nueva Acta de Comité de Dirección registrada por ${authorLabel}: "${session}".`, 'info', { view: 'resolutions' });
        state.save(coId);
        this.closeModal();
        this.notify("✅ Acta de reunión registrada en el diario.", "success");
        this.render();
        });
        });
    },

    promptRequestNameChange() {
        return this.modalStatutoryNameChange();
    },

    submitNameChangeRequest() {
        return this.executeStatutoryNameChange();
    },

    cancelNameChangeRequest() {
        if (!state.user || this.getEffectiveRole() !== 'CEO') return;
        const co = state.data.companies[state.user.coId];
        if (!co || !co.nameChangeRequest || co.nameChangeRequest.status !== 'PENDIENTE') return;
        const refundPreview = Number(co.nameChangeRequest.lastFeePaid ?? (co.nameChangeRequest.hasDeniedBefore ? 10 : (co.nameChangeRequest.feePaid ?? 50)));

        ui.confirmHUD(
            "Retirar Solicitud de Nombre",
            `¿Deseas retirar la solicitud pendiente? Se reembolsarán en tu cuenta los ${refundPreview.toFixed(2)} €v abonados en este envío.`,
            async () => {
                if (this.acquireActionLock && !this.acquireActionLock('cancel-name-' + state.user.coId, 1500)) return;
                const res = await state.executeAction('CANCEL_NAME_CHANGE', {
                    coId: state.user.coId,
                    mode: 'CANCEL'
                });
                if (res && res.ok) {
                    this.updateHUD();
                    this.render();
                    this.notify(`✅ Solicitud retirada y tasa (+${refundPreview.toFixed(2)} €v) reembolsada en el Libro Mayor.`, "success");
                } else {
                    this.notify(`❌ ${res?.error || 'No se pudo cancelar la solicitud.'}`, "error");
                }
            },
            "Retirar y Reembolsar",
            true
        );
    },

    async dismissNameChangeRejection() {
        if (!state.user || this.getEffectiveRole() !== 'CEO') return;
        const co = state.data.companies[state.user.coId];
        if (!co || !co.nameChangeRequest) return;
        if (this.acquireActionLock && !this.acquireActionLock('dismiss-name-' + state.user.coId, 1500)) return;
        const res = await state.executeAction('CANCEL_NAME_CHANGE', {
            coId: state.user.coId,
            mode: 'DISMISS'
        });
        if (res && res.ok) {
            this.render();
        } else {
            this.notify(`❌ ${res?.error || 'No se pudo archivar la resolución.'}`, "error");
        }
    },

    modalReportInactivity() {
        if (!state.user) return;
        const reasons = typeof INACTIVITY_REASONS_DEF !== 'undefined' ? INACTIVITY_REASONS_DEF : [
            { id: "SIN_AVANCE_HITOS", label: "Falta reiterada de avance en hitos departamentales obligatorios" },
            { id: "BLOQUEO_INTERDEPARTAMENTAL", label: "Bloqueo operativo a otros departamentos por falta de entregas" },
            { id: "AUSENCIA_ASAMBLEAS", label: "Inasistencia o falta de participación en Asambleas y toma de decisiones" },
            { id: "INCUMPLIMIENTO_TAREAS", label: "Incumplimiento de tareas asignadas en el plan de trabajo" },
            { id: "ROTURA_COMUNICACION", label: "Falta absoluta de comunicación y coordinación en el equipo" }
        ];
        const reasonsOpts = reasons.map(r => `<option value="${this.escapeHTML(r.label)}">${this.escapeHTML(r.label)}</option>`).join('');
        const templateBtn = ui.renderDocTemplateBtn ? ui.renderDocTemplateBtn('DOC_2_INACTIVIDAD_HR', '📄 Plantilla de informe (opcional)') : '';

        const coHr = state.data?.companies?.[state.user?.coId];
        const hasAuxActive = Boolean(coHr && (coHr.auxRoleDept || coHr.roles?.AUXILIAR || coHr.auxRoleRequest?.status === 'APROBADO'));
        const myRoleUpper = String(state.user?.role || '').toUpperCase();
        const deptOptions = [
            { value: 'CEO', label: 'Dirección General (CEO)' },
            { value: 'TECNICO', label: 'Dpto. Técnico (I+D)' },
            { value: 'FINANZAS', label: 'Dpto. Financiero' },
            { value: 'MARKETING', label: 'Dpto. Marketing' },
            { value: 'OPERACIONES_IA', label: 'Dpto. Operaciones e IA' },
            ...(hasAuxActive ? [{ value: 'AUXILIAR', label: 'Socio Auxiliar' }] : [])
        ].filter(opt => opt.value !== myRoleUpper);
        const auxHrNote = (myRoleUpper === 'AUXILIAR' && coHr?.auxRoleDept)
            ? `<p class="text-[11px] text-cyan-200 bg-cyan-950/40 border border-cyan-500/40 p-2 rounded font-sans mb-3">🤝 Aunque apoyes a <strong>${this.escapeHTML(this.getDeptDisplayName ? this.getDeptDisplayName(coHr.auxRoleDept) : coHr.auxRoleDept)}</strong>, puedes reportar de forma confidencial a tu titular si no responde.</p>`
            : '';
        const html = `
            <p class="text-xs text-slate-300 mb-3 leading-relaxed font-sans">Canal <strong>100% confidencial</strong> hacia el profesorado (el profesorado sabe qué puesto envía el aviso, pero <strong>el CEO y tus socios nunca lo verán</strong>).</p>
            ${auxHrNote}
            <div class="mb-4">
                ${templateBtn}
            </div>
            <label for="inactivity-dept" class="text-xs text-mars-magenta uppercase font-bold block mb-1.5">1. Departamento a reportar</label>
            <select id="inactivity-dept" class="w-full min-h-[44px] bg-slate-900 border border-mars-magenta p-2.5 text-base sm:text-xs text-white mb-3 outline-none focus:border-mars-cyan">
                <option value="">-- Selecciona el departamento --</option>
                ${deptOptions.map(o => `<option value="${this.escapeAttr(o.value)}">${this.escapeHTML(o.label)}</option>`).join('')}
            </select>
            <label for="inactivity-reason" class="text-xs text-mars-magenta uppercase font-bold block mb-1.5">2. Motivo</label>
            <select id="inactivity-reason" class="w-full min-h-[44px] bg-slate-900 border border-mars-magenta p-2.5 text-base sm:text-xs text-white mb-3 outline-none focus:border-mars-cyan">
                ${reasonsOpts}
            </select>
            <label for="inactivity-drive-url" class="text-xs text-mars-magenta uppercase font-bold block mb-1.5">3. Enlace en Google Drive <span class="text-slate-400 font-normal normal-case">(opcional, no /copy)</span></label>
            ${(() => {
                const dt = this.renderDriveTestBtnHtml ? this.renderDriveTestBtnHtml('inactivity-drive-url', 'inactivity-perm-check') : { btn: '', checkbox: '' };
                return `
                <div class="flex flex-col sm:flex-row gap-2 mb-2">
                    <input type="url" id="inactivity-drive-url" placeholder="https://docs.google.com/document/d/... (opcional)" onfocus="this.scrollIntoView({ behavior: 'smooth', block: 'center' })" class="flex-1 min-h-[44px] bg-slate-900 border border-mars-magenta p-2.5 text-base sm:text-xs text-white outline-none focus:border-mars-cyan font-mono">
                    ${dt.btn || ''}
                </div>
                <div class="mb-2">${dt.checkbox || ''}</div>`;
            })()}
            <p class="text-[11px] text-slate-400 mb-2 font-sans">Elegir el departamento y el motivo es suficiente. Si quieres adjuntar pruebas en Drive (acceso «Fomento centros de enseñanza (Lector)»), pega el enlace arriba.</p>
        `;
        const actions = `<button type="button" id="btn-submit-hr" onclick="ui.submitInactivityReport()" class="min-h-[44px] w-full sm:w-auto bg-mars-magenta text-white px-5 py-2.5 text-xs font-bold uppercase hover:bg-white hover:text-mars-magenta transition-colors">Enviar aviso confidencial</button>`;
        this.showModal("Avisar al profesorado (Confidencial)", html, actions);
    },

    async submitInactivityReport(skipConfirm = false) {
        if (!state.user) return;
        const elDept = document.getElementById('inactivity-dept');
        const elReason = document.getElementById('inactivity-reason');
        const elUrl = document.getElementById('inactivity-drive-url');
        if (!elDept || !elReason || !elUrl) return;
        
        const dept = elDept.value;
        const reason = this.cleanInput(elReason.value);
        if (!dept || !reason) return this.notify("Debes seleccionar un departamento y el motivo tipificado.", "warning");
        if (dept === String(state.user.role || '').toUpperCase()) {
            return this.notify("No puedes reportarte a ti mismo.", "warning");
        }
        const rawUrl = this.cleanInput(elUrl.value);
        let driveUrl = '';
        if (rawUrl !== '') {
            const urlCheck = this.validateStudentDriveUrl
                ? this.validateStudentDriveUrl(elUrl.value, elUrl, { required: false, label: 'el informe confidencial' })
                : { valid: true, url: rawUrl };
            if (!urlCheck.valid) return;
            if (this.requireDrivePermCheck && !this.requireDrivePermCheck('inactivity-perm-check')) return;
            driveUrl = urlCheck.url;
        }
        const doSendHr = async () => {
            if (this.acquireActionLock && !this.acquireActionLock('submit-hr-' + state.user.coId, 1500)) return;
            return this._withModalSubmitBusy('btn-submit-hr', async () => {
        
        const co = state.data.companies[state.user.coId];
        if (!co) return auth.logout();

        const res = await state.executeAction('SUBMIT_HR_REPORT', {
            coId: state.user.coId,
            reportedDept: dept,
            reason,
            driveUrl
        });
        if (res && res.ok) {
            const nextReceipts = res.myHrReceipts || res.data?.myHrReceipts;
            if (Array.isArray(nextReceipts) && state.data?.companies?.[state.user.coId]) {
                state.data.companies[state.user.coId].myHrReceipts = nextReceipts;
            }
            this.closeModal();
            this.notify("✅ Aviso confidencial enviado al profesorado. Por tu privacidad en clase, no habrá alertas emergentes; revisa su estado aquí cuando estés a solas.", "success");
            this.render();
        } else {
            this.notify(`❌ ${res?.error || 'No se pudo enviar el aviso confidencial.'}`, "error");
        }
            });
        };
        return this.runWithDriveAccessGate(driveUrl, elUrl, { label: 'el informe confidencial', submitBtnId: 'btn-submit-hr' }, () => {
            if (!skipConfirm && typeof this.confirmAction === 'function') {
                const deptLbl = this.getDeptDisplayName ? this.getDeptDisplayName(dept) : dept;
                return this.confirmAction(
                    '🔒 Confirmar aviso confidencial',
                    `Departamento: ${deptLbl} · Motivo: ${reason}.\nEs 100 % confidencial: solo lo verá el profesorado.`,
                    doSendHr,
                    'Sí, Enviar al Profesorado'
                );
            }
            return doSendHr();
        });
    },

    modalProposeGovernanceMotion() {
        return this.modalMotion();
    },

    modalMotion() {
        if (!state.user) return;
        const motionTypes = typeof GOVERNANCE_MOTION_TYPES !== 'undefined' ? GOVERNANCE_MOTION_TYPES : [
            { id: "CESE_RELEVO", label: "[CESE/RELEVO] Cese o redistribución de rol por inactividad" },
            { id: "REORGANIZACION_PINS", label: "[REORGANIZACIÓN] Reestructuración de cargos y PINs" },
            { id: "PACTO_SOCIOS", label: "[CONVIVENCIA] Vulneración del Pacto de Socios" },
            { id: "MEDIACION_DOCENTE", label: "[MEDIACIÓN] Solicitud formal de mediación docente" },
            { id: "AUDITORIA_FINANZAS", label: "[AUDITORÍA] Petición de intervención a Tesorería" },
            { id: "REPARTO_TRABAJO", label: "[REPARTO] Reasignación urgente de cargas de trabajo" },
            { id: "JUNTA_GENERAL", label: "[EXTRAORDINARIA] Convocatoria de Junta General de Socios" }
        ];
        const optionsHtml = motionTypes.map(m => `<option value="${this.escapeHTML(m.id)}">${this.escapeHTML(m.label)}</option>`).join('');
        const templateBtn = ui.renderDocTemplateBtn ? ui.renderDocTemplateBtn('DOC_6_MOCION_ASAMBLEA', '📄 Modelo Oficial Acta de Moción') : '';

        const html = `
            <div class="mb-4">
                ${templateBtn}
            </div>
            <label for="motion-type" class="text-xs text-mars-yellow uppercase font-bold block mb-1.5">1. Tipo de votación</label>
            <select id="motion-type" class="w-full min-h-[44px] bg-slate-900 border border-mars-yellow p-2.5 text-base sm:text-xs text-white mb-3 outline-none focus:border-mars-yellow">
                ${optionsHtml}
            </select>
            <label for="motion-drive-url" class="text-xs text-mars-yellow uppercase font-bold block mb-1.5">2. Enlace al documento en Google Docs <span class="text-slate-400 font-normal normal-case">(no /copy)</span></label>
            ${(() => {
                const dt = this.renderDriveTestBtnHtml ? this.renderDriveTestBtnHtml('motion-drive-url', 'motion-perm-check') : { btn: '', checkbox: '' };
                return `
                <div class="flex flex-col sm:flex-row gap-2 mb-2">
                    <input type="url" id="motion-drive-url" placeholder="https://docs.google.com/document/d/..." onfocus="this.scrollIntoView({ behavior: 'smooth', block: 'center' })" class="flex-1 min-h-[44px] bg-slate-900 border border-mars-yellow p-2.5 text-base sm:text-xs text-white outline-none focus:border-mars-yellow font-mono" required>
                    ${dt.btn || ''}
                </div>
                <div class="mb-2">
                    <span class="text-xs text-mars-yellow font-bold uppercase block mb-1">3. Comprueba permisos y publica</span>
                    ${dt.checkbox || ''}
                </div>`;
            })()}
            <p class="text-[11px] text-slate-400 mb-2 font-sans">Explica tu propuesta en tu copia del Google Doc con acceso «Fomento centros de enseñanza (Lector)».</p>
        `;
        const actions = `<button type="button" id="btn-submit-motion" onclick="ui.submitMotion()" class="min-h-[44px] w-full sm:w-auto bg-mars-yellow text-black px-5 py-2.5 text-xs font-bold uppercase hover:bg-white transition-colors">Publicar votación</button>`;
        this.showModal("Proponer votación en Asamblea", html, actions);
    },

    async submitMotion(skipConfirm = false) {
        if (!state.user) return;
        const elType = document.getElementById('motion-type');
        const elUrl = document.getElementById('motion-drive-url');
        if (!elType || !elUrl) return;
        
        const motionTypeId = elType.value;
        const motionList = typeof GOVERNANCE_MOTION_TYPES !== 'undefined' ? GOVERNANCE_MOTION_TYPES : [];
        const motionObj = motionList.find(m => m.id === motionTypeId);
        const title = motionObj ? motionObj.label : motionTypeId;
        if(!title) return this.notify("Selecciona un tipo de moción.", "warning");
        const urlCheck = this.validateStudentDriveUrl
            ? this.validateStudentDriveUrl(elUrl.value, elUrl, { required: true, label: 'el acta de moción' })
            : { valid: Boolean(this.cleanInput(elUrl.value)), url: this.cleanInput(elUrl.value) };
        if (!urlCheck.valid) return;
        if (this.requireDrivePermCheck && !this.requireDrivePermCheck('motion-perm-check')) return;
        const driveUrl = urlCheck.url;
        const doSendMotion = async () => {
            if (this.acquireActionLock && !this.acquireActionLock('submit-motion-' + state.user.coId, 1500)) return;
            return this._withModalSubmitBusy('btn-submit-motion', async () => {
        
        const co = state.data.companies[state.user.coId];
        if (!co) return auth.logout();
        co.votingMotions = co.votingMotions || [];
        
        const effRole = this.getEffectiveRole(co);
        const authorLabel = (state.user.role !== effRole) ? `${state.user.role} (${effRole})` : effRole;
        const newMotion = { 
            id: 'MOT-'+Date.now(), 
            title, 
            motionTypeId,
            driveUrl, 
            authorRole: effRole,
            submittedBy: state.user.role,
            date: new Date().toLocaleString(), 
            status: 'ABIERTA', 
            votes: {} 
        };
        const prevUpdatedAt = co.updatedAt;
        co.votingMotions.unshift(newMotion);
        co.updatedAt = Date.now();
        state.saveLocalOnly();

        const ok = (typeof state.pushToCloud === 'function') ? await state.pushToCloud(false) : true;
        if (ok === false) {
            co.votingMotions = co.votingMotions.filter(x => x.id !== newMotion.id);
            co.updatedAt = prevUpdatedAt;
            state.saveLocalOnly();
            return this.notify("❌ No se pudo registrar la moción en el servidor. Revisa tu conexión e inténtalo de nuevo.", "error");
        }

        ui.pushNotification(state.user.coId, 'ALL', `🗳️ Nueva moción en Asamblea propuesta por ${authorLabel}: "${title}". Entra con tu PIN para votar.`, 'info', { view: 'resolutions' });
        state.save();
        this.closeModal(); 
        this.notify("Votación publicada en la Asamblea.", "success");
        this.render();
            });
        };
        return this.runWithDriveAccessGate(driveUrl, elUrl, { label: 'el acta de moción', submitBtnId: 'btn-submit-motion' }, () => {
            if (!skipConfirm && typeof this.confirmAction === 'function') {
                return this.confirmAction(
                    '🗳️ Confirmar nueva votación',
                    `Tema: ${title}.\nSerá visible para toda la empresa para que vote cada socio.`,
                    doSendMotion,
                    'Sí, Publicar Votación'
                );
            }
            return doSendMotion();
        });
    },

    async voteMotion(id, vote, skipConfirm = false) {
        if (!state.user) return;
        const coId = state.user.coId;
        const co = state.data.companies[coId];
        if (!co) return auth.logout();
        co.votingMotions = co.votingMotions || [];
        
        const allowedVotes = ['A_FAVOR', 'EN_CONTRA', 'NO_ESTOY_SEGURO'];
        if (!allowedVotes.includes(vote)) return;

        const m = co.votingMotions.find(x => x.id === id);
        if(m) {
            if (m.status === 'CERRADA') return this.notify("Esta votación ya está cerrada.", "warning");
            if (!skipConfirm && typeof this.confirmHUD === 'function') {
                const voteLabelMap = { A_FAVOR: '✓ A FAVOR', EN_CONTRA: '✗ EN CONTRA', NO_ESTOY_SEGURO: '? NO ESTOY SEGURO' };
                const roleName = this.getDeptDisplayName ? this.getDeptDisplayName(state.user.role) : state.user.role;
                return this.confirmHUD(
                    "Confirmar Voto en Asamblea",
                    `Vas a votar ${voteLabelMap[vote] || vote} como ${roleName} en "${m.title || 'esta moción'}". Tu voto es definitivo y no podrá modificarse.`,
                    () => this.voteMotion(id, vote, true),
                    "Confirmar Voto",
                    false
                );
            }
            const lockKey = 'vote-motion-' + id;
            if (this.acquireActionLock && !this.acquireActionLock(lockKey, 15000)) return;
            try {
            const prevVotes = { ...(m.votes || {}) };
            const prevUpd = m.updatedAt;
            const prevCoUpd = co.updatedAt;
            const nowTs = Date.now();
            m.votes = m.votes || {};
            m.votes[state.user.role] = vote;
            m.updatedAt = nowTs;
            co.updatedAt = nowTs;
            state.saveLocalOnly();
            this.render();
            let res = { success: true };
            try {
                if (typeof state.executeAction === 'function') {
                    res = await state.executeAction('VOTE_MOTION', { id, vote });
                }
            } catch (e) {
                res = { success: false, error: e?.message || 'Error de red' };
            }
            if (!res || !(res.success || res.ok)) {
                const coFresh = state.data.companies?.[coId];
                const mFresh = coFresh?.votingMotions?.find(x => x.id === id);
                if (mFresh && mFresh.status !== 'CERRADA') {
                    mFresh.votes = prevVotes;
                    mFresh.updatedAt = prevUpd;
                    if (coFresh) coFresh.updatedAt = prevCoUpd;
                }
                state.saveLocalOnly();
                this.render();
                return this.notify(`❌ ${res?.error || 'No se pudo registrar el voto en el servidor.'}`, "error");
            }
            state.saveLocalOnly();
            this.render();
            this.notify("✅ Voto registrado.", "success");
            } finally {
                if (typeof this.releaseActionLock === 'function') this.releaseActionLock(lockKey);
            }
        }
    },

    async resolveMotion(id, skipConfirm = false) {
        if (!state.user || this.getEffectiveRole() !== 'CEO') return this.notify("Solo el CEO puede cerrar votaciones.", "warning");
        const co = state.data.companies[state.user.coId];
        if (!co) return auth.logout();
        co.votingMotions = co.votingMotions || [];
        
        const m = co.votingMotions.find(x => x.id === id);
        if(m) {
            if (m.status === 'CERRADA') return this.notify("Esta votación ya está cerrada.", "warning");
            const votes = Object.values(m.votes || {});
            const total = Object.keys(m.votes || {}).length;
            if (total === 0) {
                return this.notify("⚠️ No se puede cerrar una votación sin ningún voto emitido.", "warning");
            }
            const hasActiveAux = Boolean(co.auxRoleDept || co.auxRoleRequest?.status === 'APROBADO' || (co.roles && co.roles.AUXILIAR));
            const totalRoles = hasActiveAux ? 6 : 5;
            const y = votes.filter(v => v === 'A_FAVOR' || v === 'A FAVOR').length;
            const n = votes.filter(v => v === 'EN_CONTRA' || v === 'EN CONTRA').length;
            if (y === n && state.user?.role !== 'CEO') {
                return this.notify("⚖️ Empate técnico: solo el CEO titular puede ejercer el voto de calidad para desempatar.", "warning");
            }
            if (!skipConfirm && total < totalRoles && typeof this.confirmHUD === 'function') {
                return this.confirmHUD(
                    "Forzar Cierre de Votación",
                    `Aún faltan socios por votar (${total}/${totalRoles}). ¿Confirmas cerrar el escrutinio con los votos emitidos hasta ahora?`,
                    () => this.resolveMotion(id, true),
                    "Sí, Cerrar Votación",
                    true
                );
            }
            if (this.acquireActionLock && !this.acquireActionLock('resolve-motion-' + id, 1500)) return;
            const prevState = { result: m.result, status: m.status, updatedAt: m.updatedAt, coUpdatedAt: co.updatedAt };
            if(y > n) { m.result = 'APROBADA'; m.status = 'CERRADA'; }
            else if(n > y) { m.result = 'RECHAZADA'; m.status = 'CERRADA'; }
            else {
                return this.promptTieBreaker(id);
            }
            const nowTs = Date.now();
            m.updatedAt = nowTs;
            co.updatedAt = nowTs;
            state.saveLocalOnly();

            const ok = (typeof state.pushToCloud === 'function') ? await state.pushToCloud(false) : true;
            if (ok === false) {
                m.result = prevState.result;
                m.status = prevState.status;
                m.updatedAt = prevState.updatedAt;
                co.updatedAt = prevState.coUpdatedAt;
                state.saveLocalOnly();
                return this.notify("❌ No se pudo sincronizar el cierre de votación con el servidor. Inténtalo de nuevo.", "error");
            }

            ui.pushNotification(state.user.coId, 'ALL', `🗳️ Moción "${m.title || 'Asamblea'}" cerrada: ${m.result}.`, m.result === 'APROBADA' ? 'success' : 'error', { view: 'resolutions' });
            state.save(state.user.coId);
            this.notify(`✅ Votación cerrada: ${m.result}.`, m.result === 'APROBADA' ? 'success' : 'info');
            this.render();
        }
    },

    promptTieBreaker(id) {
        if (!state.user || state.user.role !== 'CEO') {
            return this.notify("⚖️ Empate técnico: solo el CEO titular puede ejercer el voto de calidad para desempatar.", "warning");
        }
        const co = state.data.companies?.[state.user.coId];
        const m = co?.votingMotions?.find(x => x.id === id);
        if (!m || Object.keys(m.votes || {}).length === 0) {
            return this.notify("⚠️ No se puede cerrar una votación sin ningún voto emitido.", "warning");
        }
        const html = `
            <p class="text-xs text-slate-200 mb-2">La votación ha resultado en empate. Como CEO titular, debes ejercer tu voto de calidad para desempatar.</p>
        `;
        const actions = `
            <button type="button" onclick="ui.executeTieBreaker('${this.escapeJsArg(id)}', 'APROBADA')" class="w-full sm:w-auto min-h-[44px] bg-mars-green text-black font-bold px-5 py-2.5 text-xs uppercase hover:bg-white transition-colors">Aprobar</button>
            <button type="button" onclick="ui.executeTieBreaker('${this.escapeJsArg(id)}', 'RECHAZADA')" class="w-full sm:w-auto min-h-[44px] bg-mars-magenta text-white font-bold px-5 py-2.5 text-xs uppercase hover:bg-white hover:text-mars-magenta transition-colors">Rechazar</button>
        `;
        this.showModal("Voto de Calidad (CEO Titular)", html, actions);
    },

    async executeTieBreaker(id, result) {
        if (!state.user || state.user.role !== 'CEO') {
            return this.notify("⚖️ Empate técnico: solo el CEO titular puede ejercer el voto de calidad para desempatar.", "warning");
        }
        const co = state.data.companies[state.user.coId];
        if (!co) return auth.logout();
        co.votingMotions = co.votingMotions || [];
        
        const m = co.votingMotions.find(x => x.id === id);
        if(m) {
            if (m.status === 'CERRADA') return this.notify("Esta votación ya está cerrada.", "warning");
            if (Object.keys(m.votes || {}).length === 0) {
                return this.notify("⚠️ No se puede cerrar una votación sin ningún voto emitido.", "warning");
            }
            if (this.acquireActionLock && !this.acquireActionLock('tiebreak-motion-' + id, 1500)) return;
            const prevState = { result: m.result, status: m.status, updatedAt: m.updatedAt, coUpdatedAt: co.updatedAt };
            const nowTs = Date.now();
            m.result = result;
            m.status = 'CERRADA';
            m.updatedAt = nowTs;
            co.updatedAt = nowTs;
            state.saveLocalOnly();

            const ok = (typeof state.pushToCloud === 'function') ? await state.pushToCloud(false) : true;
            if (ok === false) {
                m.result = prevState.result;
                m.status = prevState.status;
                m.updatedAt = prevState.updatedAt;
                co.updatedAt = prevState.coUpdatedAt;
                state.saveLocalOnly();
                return this.notify("❌ No se pudo sincronizar el voto de calidad con el servidor. Inténtalo de nuevo.", "error");
            }

            ui.pushNotification(state.user.coId, 'ALL', `🗳️ Moción "${m.title || 'Asamblea'}" cerrada por voto de calidad: ${m.result}.`, m.result === 'APROBADA' ? 'success' : 'error', { view: 'resolutions' });
            state.save(state.user.coId);
            this.closeModal();
            this.notify(`✅ Votación cerrada por voto de calidad: ${m.result}.`, m.result === 'APROBADA' ? 'success' : 'info');
            this.render();
        }
    },

    viewCampaigns(el) {
        if (!el || !state.user) return;
        const co = state.data.companies[state.user.coId];
        if (!co) return auth.logout();

        co.marketingCampaigns = co.marketingCampaigns || [];
        const mktPackages = typeof MARKETING_PACKAGES !== 'undefined' ? MARKETING_PACKAGES : [];
        const effRole = this.getEffectiveRole(co);
        const isMktUser = Boolean(state.user && (effRole === 'MARKETING' || state.user.isCoordinator || (state.user.role && String(state.user.role).toUpperCase().startsWith('COORD'))));
        const isBankrupt = Boolean(this.isCompanyBankrupt && this.isCompanyBankrupt(co));
        const hasPendingMktPack = co.marketingCampaigns.some(c => c && c.status === 'PENDIENTE_FINANZAS');

        const freeBalMktView = (typeof state.getFreeVirtualBalance === 'function') ? state.getFreeVirtualBalance(co) : Number(co.balance || 0);
        const packagesGridHtml = mktPackages.map(pkg => {
            const pPrice = Number(pkg.price || 0);
            const pAcc = Math.max(1, Number(pkg.actions || 1));
            const perAcc = pPrice / pAcc;
            const includesPrint = ['MK-TRA', 'MK-HYB', 'MK-SUP'].includes(pkg.id);
            const afterFree = freeBalMktView - pPrice;
            return `
            <div class="bg-black/80 border border-mars-border p-3.5 flex flex-col justify-between hover:border-mars-yellow transition-all">
                <div>
                    <div class="flex justify-between items-center text-xs font-bold uppercase mb-1.5 gap-2 flex-wrap">
                        <span class="text-mars-cyan">${this.escapeHTML(pkg.type)}</span>
                        <span class="bg-mars-yellow/20 text-mars-yellow px-2 py-0.5">${pAcc} ACCIONES · ${perAcc.toFixed(1)} €v/acc</span>
                    </div>
                    <div class="flex items-center gap-1.5 flex-wrap mb-1">
                        <h4 class="font-orbitron text-white text-xs sm:text-sm font-bold uppercase">${this.escapeHTML(pkg.name)}</h4>
                        ${includesPrint ? `<span class="px-1.5 py-0.5 text-[11px] font-mono font-bold bg-cyan-950/60 border border-cyan-500/40 text-cyan-300 rounded inline-flex items-center gap-1">${typeof marsIcon === 'function' ? marsIcon('newspaper', 'w-3.5 h-3.5 shrink-0') : ''}<span>Incluye Órbita. Impresa</span></span>` : ''}
                    </div>
                    <p class="text-xs text-slate-300 leading-relaxed mb-3">${this.escapeHTML(pkg.desc)}</p>
                </div>
                <div class="flex flex-wrap justify-between items-center border-t border-slate-800 pt-2.5 gap-2">
                    <div>
                        <span class="text-mars-green font-mono font-black text-sm block">${pPrice} €v</span>
                        <span class="text-[11px] font-mono ${afterFree <= 0 ? 'text-red-300' : 'text-slate-300'}">Saldo libre: ${freeBalMktView.toFixed(0)} ➔ ${afterFree.toFixed(0)} €v</span>
                    </div>
                    ${isMktUser 
                        ? (isBankrupt
                            ? `<button type="button" onclick="ui.notifyBankruptcyLock()" class="min-h-[44px] inline-flex items-center justify-center gap-1 bg-slate-800 border border-red-500/40 text-slate-400 px-3.5 py-2 text-xs font-black uppercase cursor-not-allowed">${typeof marsIcon === 'function' ? marsIcon('lock', 'w-4 h-4 shrink-0') : ''} Bloqueado (≤ 0 €v)</button>`
                            : (hasPendingMktPack
                                ? `<button type="button" disabled class="min-h-[44px] bg-slate-800 border border-amber-500/40 text-amber-200 px-3.5 py-2 text-xs font-black uppercase cursor-not-allowed inline-flex items-center justify-center gap-1">${typeof marsIcon === 'function' ? marsIcon('clock', 'w-3.5 h-3.5 shrink-0') : ''}<span>Esperando a Finanzas</span></button>`
                                : (afterFree < 0
                                    ? `<button type="button" onclick="ui.notify('Necesitas ${Math.ceil(Math.abs(afterFree))} €v libres más para contratar este paquete. Consigue liquidez con contratos, patrocinios o elige un pack más económico.', 'warning')" class="min-h-[44px] inline-flex items-center justify-center gap-1 bg-slate-800 border border-red-500/40 text-red-200 px-3.5 py-2 text-xs font-bold uppercase hover:border-red-400 transition-colors">${typeof marsIcon === 'function' ? marsIcon('lock', 'w-4 h-4 shrink-0') : ''} Faltan ${Math.ceil(Math.abs(afterFree))} €v libres</button>`
                                    : `<button type="button" onclick="ui.modalRequestMktPackage('${this.escapeJsArg(pkg.id)}')" class="min-h-[44px] bg-mars-yellow text-black px-3.5 py-2 text-xs font-black uppercase hover:bg-white transition-colors">Contratar</button>`)))
                        : `<span class="min-h-[44px] inline-flex items-center justify-center bg-slate-900 text-slate-400 px-3.5 py-2 text-xs font-bold uppercase border border-slate-700 cursor-not-allowed">Solo Marketing</span>`
                    }
                </div>
            </div>`;
        }).join('');

        let campaignsHtml = co.marketingCampaigns.map(c => {
            const isLegacy = !c.packageId;
            if (isLegacy) {
                return `
                <div class="bg-black/50 border border-mars-border/50 p-3 mb-2">
                    <div class="flex justify-between items-center border-b border-mars-border/30 pb-2 mb-2 gap-2">
                        <span class="text-mars-cyan font-bold uppercase text-xs break-words">${this.escapeHTML(c.title)}</span>
                        <span class="text-xs text-slate-300">${this.escapeHTML(c.date)}</span>
                    </div>
                    ${(() => { const safeCampUrl1 = (c.driveUrl && typeof GOOGLE_DRIVE_REGEX !== 'undefined' && GOOGLE_DRIVE_REGEX.test(c.driveUrl) && this.sanitizeDriveUrl) ? this.sanitizeDriveUrl(c.driveUrl) : ''; return safeCampUrl1
                        ? `<div class="mb-2"><a href="${safeCampUrl1}" target="_blank" rel="noopener noreferrer" class="min-h-[44px] inline-flex items-center gap-1.5 px-3 py-1.5 text-xs bg-cyan-950/40 text-cyan-400 border border-cyan-500/30 rounded hover:bg-cyan-900/50 transition-colors font-mono"><span>Ver propuesta de campaña en Docs ↗</span></a></div>`
                        : ''; })()}
                    ${(() => { const safeCreatUrl = this.sanitizeDriveUrl(c.url); return safeCreatUrl ? `<a href="${safeCreatUrl}" target="_blank" rel="noopener noreferrer" class="min-h-[44px] inline-flex items-center gap-1 text-xs text-mars-yellow hover:underline">${typeof marsIcon === 'function' ? marsIcon('file-text', 'w-4 h-4 shrink-0') : ''} Ver Creatividad</a>` : ''; })()}
                </div>`;
            }

            const status = c.status || 'PENDIENTE_FINANZAS';
            const usedActions = (c.executedActions || []).length;
            const totalActions = c.totalActions || 3;
            const remaining = Math.max(0, totalActions - usedActions);

            const stBadge = status === 'ACTIVO' 
                ? 'bg-mars-green/20 text-mars-green border-mars-green' 
                : ((status === 'DENEGADO' || status === 'RECHAZADO') ? 'bg-mars-magenta/20 text-mars-magenta border-mars-magenta' : 'bg-mars-yellow/20 text-mars-yellow border-mars-yellow');

            const isCEO = Boolean(state.user && (effRole === 'CEO' || state.user.admin || state.user.isCoordinator));
            const isMarketing = Boolean(state.user && (effRole === 'MARKETING' || state.user.admin || state.user.isCoordinator));

            const executedListHtml = (c.executedActions || []).map((act, idx) => {
                const actId = act.id || ('ACT-' + idx);
                const actStatus = act.status || 'VALIDADO_CEO';
                const actFeedback = act.feedback || '';
                const actUrl = act.url || act.driveUrl || '';
                const safeUrl = this.sanitizeDriveUrl(actUrl);

                let statusBadge = '';
                if (actStatus === 'PENDIENTE_CEO') {
                    statusBadge = `<span class="bg-mars-yellow/20 text-mars-yellow border border-mars-yellow/40 px-2 py-0.5 text-xs font-bold rounded">1/3 · Esperando al CEO</span>`;
                } else if (actStatus === 'APROBADO_DOCENTE') {
                    const gradedByLbl = act.gradedBy ? ` (${this.escapeHTML(act.gradedBy)})` : '';
                    statusBadge = `<span class="bg-mars-green/25 text-mars-green border border-mars-green px-2 py-0.5 text-xs font-bold rounded inline-flex items-center gap-1">${typeof marsIcon === 'function' ? marsIcon('check-circle', 'w-3.5 h-3.5 shrink-0') : ''}<span>Aprobada${gradedByLbl}</span></span>`;
                } else if (actStatus === 'VALIDADO_CEO') {
                    statusBadge = `<span class="bg-amber-950/60 text-amber-300 border border-amber-500/60 px-2 py-0.5 text-xs font-bold rounded">2/3 · Revisando profe (LEN/LYE)</span>`;
                } else if (actStatus === 'RECHAZADO_CEO') {
                    statusBadge = `<span class="bg-mars-magenta/20 text-mars-magenta border border-mars-magenta/40 px-2 py-0.5 text-xs font-bold rounded inline-flex items-center gap-1">${typeof marsDot === 'function' ? marsDot('red') : ''}<span>Devuelta por el CEO</span></span>`;
                }

                const actScoreChip = (act.teacherScore !== undefined && act.teacherScore !== null && Number.isFinite(Number(act.teacherScore)))
                    ? `<span class="bg-emerald-950/60 text-emerald-300 border border-emerald-500/50 px-2 py-0.5 text-xs font-mono font-bold rounded inline-flex items-center gap-1">${typeof marsIcon === 'function' ? marsIcon('star', 'w-3.5 h-3.5 shrink-0') : ''}<span>${Number(act.teacherScore)}/10</span></span>`
                    : '';
                const actOrbitaChip = act.publishedInOrbita
                    ? `<span class="bg-cyan-950/60 text-cyan-300 border border-cyan-500/50 px-2 py-0.5 text-xs font-mono font-bold rounded inline-flex items-center gap-1">${typeof marsIcon === 'function' ? marsIcon('newspaper', 'w-3.5 h-3.5 shrink-0') : ''}<span>En Órbita.</span></span>`
                    : '';

                let actionControls = '';
                if (actStatus === 'PENDIENTE_CEO' && isCEO) {
                    actionControls = `
                        <div class="flex items-center gap-1.5 shrink-0 flex-wrap">
                            <button type="button" onclick="ui.decideMktAction('${this.escapeJsArg(c.id)}', '${this.escapeJsArg(actId)}', true)" class="min-h-[44px] bg-mars-green text-black px-3 py-1.5 text-xs font-black uppercase hover:bg-white transition-all shadow-sm rounded-sm">✓ Aprobar</button>
                            <button type="button" onclick="ui.modalRejectMktAction('${this.escapeJsArg(c.id)}', '${this.escapeJsArg(actId)}')" class="min-h-[44px] bg-mars-magenta text-white px-3 py-1.5 text-xs font-black uppercase hover:bg-white hover:text-black transition-all shadow-sm rounded-sm">↩ Devolver</button>
                        </div>
                    `;
                } else if (actStatus === 'RECHAZADO_CEO' && isMarketing) {
                    actionControls = `
                        <div class="shrink-0">
                            <button type="button" onclick="ui.modalResubmitMktAction('${this.escapeJsArg(c.id)}', '${this.escapeJsArg(actId)}')" class="min-h-[44px] inline-flex items-center justify-center gap-1 bg-mars-yellow text-black px-3 py-1.5 text-xs font-black uppercase hover:bg-white transition-all shadow-sm rounded-sm">${typeof marsIcon === 'function' ? marsIcon('file-edit', 'w-4 h-4 shrink-0') : ''} Corregir y reenviar</button>
                        </div>
                    `;
                }

                const cleanActDesc = String(act.desc || '').trim();
                const showActDesc = Boolean(cleanActDesc && cleanActDesc !== String(act.title || '').trim() && !/^Acción oficial de marketing:/i.test(cleanActDesc));

                return `
                <div class="bg-slate-900/90 border border-slate-800 p-3 rounded text-xs flex flex-col md:flex-row md:justify-between md:items-center gap-2">
                    <div class="overflow-hidden min-w-0 space-y-1">
                        <div class="flex items-center gap-2 flex-wrap">
                            <span class="text-mars-cyan font-bold uppercase break-words">#${idx + 1}: ${this.escapeHTML(act.title)}</span>
                            ${statusBadge}
                            ${actScoreChip}
                            ${actOrbitaChip}
                        </div>
                        ${showActDesc ? `<span class="text-slate-300 italic block break-words">"${this.escapeHTML(cleanActDesc)}"</span>` : ''}
                        ${act.date ? `<span class="text-[11px] text-slate-400 block font-mono">Fecha: ${this.escapeHTML(act.date)}</span>` : ''}
                        ${actStatus === 'RECHAZADO_CEO' ? `
                            <div class="text-[11px] text-mars-magenta font-mono">Motivo devolución CEO: "${this.escapeHTML(actFeedback || 'Revisión requerida por CEO')}"</div>
                            ${(() => { const safeActRetUrl = this.sanitizeDriveUrl(act.returnDriveUrl); return safeActRetUrl ? `<div class="mt-1"><a href="${safeActRetUrl}" target="_blank" rel="noopener noreferrer" class="min-h-[44px] inline-flex items-center gap-1 px-3 py-1.5 text-xs bg-red-950/60 border border-red-500/50 text-red-300 hover:bg-red-900/60 hover:text-white rounded transition-colors font-mono font-bold mt-1">${typeof marsIcon === 'function' ? marsIcon('file-text', 'w-4 h-4 shrink-0') : ''}<span>Ver Correcciones del CEO en Drive ↗</span></a></div>` : ''; })()}
                        ` : ''}
                        ${(actStatus === 'PENDIENTE_CEO' && !isCEO) ? `
                        <details class="mt-2 bg-black/50 border border-slate-800 p-2 rounded text-xs">
                            <summary class="min-h-[44px] flex items-center gap-2 cursor-pointer text-amber-300 font-mono font-bold select-none">${typeof marsIcon === 'function' ? marsIcon('handshake', 'w-4 h-4 shrink-0') : ''} ¿El CEO no ha revisado esta acción?</summary>
                            <div class="mt-2 pt-2 border-t border-slate-800 text-slate-300 space-y-2 font-sans">
                                <p>• Mientras el CEO revisa la acción, puedes preparar la siguiente en Google Docs o consultar <strong>Órbita.</strong></p>
                                <button type="button" onclick="ui.modalReportInactivity()" class="min-h-[44px] inline-flex items-center justify-center gap-1 px-3 py-1.5 bg-red-950/70 border border-red-500/50 text-red-200 hover:bg-red-800 text-xs font-bold uppercase rounded">${typeof marsIcon === 'function' ? marsIcon('shield-alert', 'w-4 h-4 shrink-0') : ''} Avisar al profesor</button>
                            </div>
                        </details>` : ''}
                    </div>
                    <div class="flex items-center gap-2 flex-wrap shrink-0">
                        ${safeUrl ? `<a href="${safeUrl}" data-doc-url="${this.escapeAttr(actUrl)}" onclick="ui.markDocOpened(this.dataset.docUrl)" target="_blank" rel="noopener noreferrer" class="min-h-[44px] inline-flex items-center bg-cyan-950/40 text-cyan-400 border border-cyan-500/30 px-3 py-1.5 text-xs font-bold uppercase hover:bg-cyan-900/50 rounded-sm">Abrir en Drive ↗</a>` : ''}
                        ${actionControls}
                    </div>
                </div>`;
            }).join('');

            const packStatusLabel = status === 'PENDIENTE_FINANZAS'
                ? '⏳ TURNO DE FINANZAS'
                : (status === 'ACTIVO'
                    ? '✓ ACTIVO'
                    : ((status === 'DENEGADO' || status === 'RECHAZADO') ? '❌ DENEGADO POR FINANZAS' : status));

            return `
            <div class="bg-black/70 border ${status === 'ACTIVO' ? 'border-mars-green/50' : ((status === 'DENEGADO' || status === 'RECHAZADO') ? 'border-mars-magenta/60' : 'border-mars-border')} p-4 mb-3">
                <div class="flex justify-between items-start border-b border-slate-800 pb-2 mb-2 flex-wrap gap-2">
                    <div>
                        <span class="text-xs font-black uppercase px-2 py-0.5 border ${stBadge}">${this.escapeHTML(packStatusLabel)}</span>
                        <h4 class="text-white font-orbitron font-bold uppercase text-xs sm:text-sm mt-1.5 break-words">${this.escapeHTML(c.packageName)} — ${this.escapeHTML(c.title)}</h4>
                    </div>
                    <div class="text-right">
                        <span class="text-mars-green font-mono font-bold text-xs sm:text-sm">${(Number(c.price ?? c.cost) || 0).toFixed(2)} €v</span>
                        <span class="block text-xs text-slate-300">${this.escapeHTML(c.date)}</span>
                    </div>
                </div>
                ${c.requestReason ? `<p class="text-xs text-slate-200 bg-slate-950/70 border border-slate-800 px-2.5 py-2 rounded mb-3 break-words"><strong class="text-mars-cyan uppercase">Motivo elegido:</strong> ${this.escapeHTML(c.requestReason)}</p>` : ''}
                ${(() => { const safeCampUrl2 = (c.driveUrl && typeof GOOGLE_DRIVE_REGEX !== 'undefined' && GOOGLE_DRIVE_REGEX.test(c.driveUrl) && this.sanitizeDriveUrl) ? this.sanitizeDriveUrl(c.driveUrl) : ''; return safeCampUrl2
                    ? `<div class="mb-3"><a href="${safeCampUrl2}" target="_blank" rel="noopener noreferrer" class="min-h-[44px] inline-flex items-center gap-1.5 px-3 py-1.5 text-xs bg-cyan-950/40 text-cyan-400 border border-cyan-500/30 rounded hover:bg-cyan-900/50 transition-colors font-mono"><span>Ver propuesta de campaña en Docs ↗</span></a></div>`
                    : ''; })()}
                ${status === 'PENDIENTE_FINANZAS' ? `
                <details class="bg-slate-950/80 border border-slate-800 p-2.5 mt-2 rounded text-xs">
                    <summary class="min-h-[44px] flex items-center gap-2 cursor-pointer text-amber-300 font-mono font-bold select-none">${typeof marsIcon === 'function' ? marsIcon('handshake', 'w-4 h-4 shrink-0') : ''} ¿Finanzas aún no ha aprobado? Qué adelantar hoy</summary>
                    <div class="mt-2 pt-2 border-t border-slate-800 text-slate-300 space-y-2">
                        <p>• Prepara en Google Docs el borrador de tu próxima creatividad o revisa tus entregables de Marca y Lengua.</p>
                        ${this.renderDocTemplateBtn ? `<div class="pt-0.5">${this.renderDocTemplateBtn('DOC_12_ACCION_MKT', '📄 Plantilla Oficial de Acción (Adelantar Borrador)')}</div>` : ''}
                        <button type="button" onclick="ui.modalReportInactivity()" class="min-h-[44px] inline-flex items-center justify-center gap-1 px-3 py-1.5 bg-red-950/70 border border-red-500/50 text-red-200 hover:bg-red-800 text-xs font-bold uppercase rounded">${typeof marsIcon === 'function' ? marsIcon('lock', 'w-4 h-4 shrink-0') : ''} Si el bloqueo persiste: Avisar al profesorado (Confidencial) ➔</button>
                    </div>
                </details>` : ''}
                ${(status === 'DENEGADO' || status === 'RECHAZADO') ? `
                <div class="bg-red-950/40 border border-red-500/50 p-3 mt-2 rounded text-xs space-y-2">
                    <p class="text-red-200 font-sans"><strong class="text-mars-magenta uppercase">Motivo de Finanzas:</strong> "${this.escapeHTML(c.rejectReason || 'Ajustar presupuesto o tipo de pack antes de volver a solicitar.')}"</p>
                    ${(this.getEffectiveRole(co) === 'MARKETING' || state.user?.isCoordinator || String(state.user?.role || '').toUpperCase().startsWith('COORD')) ? (
                        (this.isCompanyBankrupt && this.isCompanyBankrupt(co))
                            ? `<button type="button" onclick="ui.notifyBankruptcyLock()" class="min-h-[44px] inline-flex items-center justify-center gap-1 bg-slate-800 border border-mars-magenta/60 text-red-300 px-3.5 py-2 text-xs font-black uppercase cursor-not-allowed">${typeof marsIcon === 'function' ? marsIcon('lock', 'w-4 h-4 shrink-0') : ''} Bloqueado: Números Rojos (≤ 0 €v)</button>`
                            : (hasPendingMktPack
                                ? `<button type="button" disabled class="min-h-[44px] bg-slate-800 border border-amber-500/40 text-amber-200 px-3.5 py-2 text-xs font-black uppercase cursor-not-allowed inline-flex items-center justify-center gap-1">${typeof marsIcon === 'function' ? marsIcon('clock', 'w-3.5 h-3.5 shrink-0') : ''}<span>Esperando a Finanzas</span></button>`
                                : `<button type="button" onclick="ui.modalRequestMktPackage('${this.escapeJsArg(c.packageId || '')}')" class="min-h-[44px] inline-flex items-center justify-center gap-1 bg-amber-400 text-black px-3.5 py-2 text-xs font-black uppercase hover:bg-white transition-colors">${typeof marsIcon === 'function' ? marsIcon('refresh', 'w-4 h-4 shrink-0') : ''} Volver a solicitar pack</button>`)
                    ) : ''}
                </div>` : ''}
                ${status === 'ACTIVO' ? `
                <div class="bg-slate-950 border border-slate-800 p-3 mt-2">
                    <div class="flex flex-wrap justify-between items-center gap-2 mb-2">
                        <div class="flex items-center gap-2 flex-wrap">
                            <span class="text-xs font-bold uppercase text-mars-yellow">Acciones Consumidas: ${usedActions} / ${totalActions}</span>
                            ${['MK-TRA', 'MK-HYB', 'MK-SUP'].includes(c.packageId) ? `<button type="button" onclick="ui.newsSectionTab='marsket'; ui.navigate('news')" class="min-h-[44px] inline-flex items-center justify-center gap-1 px-2.5 py-1 bg-slate-900 border border-mars-cyan/60 text-mars-cyan hover:bg-mars-cyan hover:text-black text-xs font-bold uppercase rounded transition-colors">${typeof marsIcon === 'function' ? marsIcon('newspaper', 'w-4 h-4 shrink-0') : ''} Ver en Órbita. ➔</button>` : ''}
                        </div>
                        ${remaining > 0 ? ((this.getEffectiveRole(co) === 'MARKETING' || state.user?.isCoordinator || String(state.user?.role || '').toUpperCase().startsWith('COORD')) ? `<button type="button" onclick="ui.modalConsumeMktAction('${this.escapeJsArg(c.id)}')" class="min-h-[44px] bg-mars-cyan text-black px-3.5 py-2 text-xs font-black uppercase hover:bg-white transition-colors">+ Publicar Acción (${remaining} disp.)</button>` : `<span class="text-xs text-slate-400 font-sans">Solo Dpto. Marketing (o su Auxiliar vinculado) · ${remaining} disp.</span>`) : `<span class="text-xs text-mars-green font-bold uppercase">✓ Cupo Completado</span>`}
                    </div>
                    <div class="space-y-2 mt-2">
                        ${executedListHtml || '<p class="text-xs text-slate-400 italic">Aún no has registrado acciones dentro de este paquete.</p>'}
                    </div>
                </div>` : ''}
            </div>`;
        }).join('') || '<p class="text-slate-300 italic text-xs">👆 Elige arriba un paquete y pulsa Contratar para enviarlo a Finanzas.</p>';

        const wrapper = document.createElement('div');
        const hasCampaigns = Array.isArray(co.marketingCampaigns) && co.marketingCampaigns.length > 0;
        const hasActiveOrPendingCamp = co.marketingCampaigns.some(c => c && (c.status === 'ACTIVO' || c.status === 'PENDIENTE_FINANZAS'));
        const activeCampaignsSectionHtml = `
                <div class="${hasCampaigns ? 'mb-6 pb-6 border-b' : 'border-t pt-4'} border-mars-border">
                    <h3 class="font-orbitron text-mars-cyan text-xs sm:text-sm uppercase tracking-wider mb-3 border-b border-mars-border pb-1.5">Mis Paquetes y Acciones Ejecutadas</h3>
                    <div>
                        ${!hasActiveOrPendingCamp ? `
                        <div class="bg-mars-yellow/10 border-l-4 border-l-mars-yellow border border-mars-yellow/30 p-3.5 mb-3 text-xs font-sans">
                            <div class="flex items-center gap-2 mb-1">
                                <span class="text-mars-yellow font-bold uppercase inline-flex items-center gap-1">${typeof marsIcon === 'function' ? marsIcon('zap', 'w-4 h-4 shrink-0') : ''}<span>Circuito Oficial de Acciones Publicitarias:</span></span>
                            </div>
                            <p class="text-slate-200 leading-relaxed mb-2">
                                Para publicar acciones comerciales y registrar su ficha técnica oficial, tu empresa debe contratar previamente un <strong class="text-mars-yellow">Paquete de Campaña</strong> y solicitar la aprobación presupuestaria a <strong class="text-mars-cyan">Finanzas</strong>.
                            </p>
                            ${this.renderDocTemplateBtn ? `<div class="mb-2">${this.renderDocTemplateBtn('DOC_12_ACCION_MKT', '📄 Plantilla Oficial de Acción (Adelantar Borrador)')}</div>` : ''}
                            <div class="grid grid-cols-1 sm:grid-cols-3 gap-2 pt-2 border-t border-slate-800 text-xs text-slate-300">
                                <div><strong>1.</strong> Pide el pack (sin Docs)</div>
                                <div><strong>2.</strong> Finanzas aprueba</div>
                                <div><strong>3.</strong> Publica cada acción (con Docs)</div>
                            </div>
                        </div>` : ''}
                        ${campaignsHtml}
                    </div>
                </div>`;
        const packagesShowcaseHtml = hasActiveOrPendingCamp
            ? `<details class="bg-black/50 border border-slate-800 rounded p-3 my-4">
                <summary class="min-h-[44px] flex items-center justify-between gap-2 cursor-pointer select-none text-xs font-orbitron font-bold text-mars-yellow uppercase hover:text-white">
                    <span>➕ Ver catálogo de Paquetes Publicitarios (${mktPackages.length} niveles)${hasPendingMktPack ? ' · (1 pendiente)' : ''}</span>
                    <span class="text-mars-cyan shrink-0 whitespace-nowrap">▼ Ver</span>
                </summary>
                <div class="grid grid-cols-1 sm:grid-cols-2 gap-3 mt-3 pt-3 border-t border-slate-800">
                    ${packagesGridHtml}
                </div>
               </details>`
            : `<div class="grid grid-cols-1 sm:grid-cols-2 gap-3 my-4">
                    ${packagesGridHtml}
               </div>`;

        wrapper.className = 'w-full';
        wrapper.innerHTML = `
            ${(state.user.role === 'AUXILIAR' && !this.isMarketingHubRole?.(co) && typeof this.renderAuxParityPill === 'function') ? this.renderAuxParityPill(co) : ''}
            <div id="mkt-campaigns-section" class="terminal-border bg-mars-card p-4 sm:p-6 border-t-4 border-t-mars-yellow w-full">
                <div class="flex flex-wrap justify-between items-center gap-2 mb-3">
                    <div>
                        <h2 class="font-orbitron text-mars-yellow text-base sm:text-lg uppercase tracking-tighter">Campañas y Paquetes Publicitarios</h2>
                        <p class="text-xs text-slate-300 mt-1 leading-relaxed">Contrata un paquete (con visto bueno de Finanzas) y registra tus acciones promocionales en Google Drive.</p>
                    </div>
                    <div class="flex items-center gap-2 flex-wrap">
                        ${!(this.isMarketingHubRole && this.isMarketingHubRole(co)) ? `<button type="button" onclick="ui.navigate('brand')" class="min-h-[44px] px-3 py-1.5 bg-slate-900 border border-slate-700 text-slate-200 hover:border-mars-cyan hover:text-mars-cyan font-bold text-xs uppercase rounded-sm">← Volver a Marca</button>` : ''}
                        <span class="text-xs bg-mars-yellow/10 text-mars-yellow border border-mars-yellow px-2.5 py-1 font-bold uppercase">Requiere Finanzas</span>
                    </div>
                </div>
                <div class="bg-cyan-950/25 border border-cyan-500/30 p-2.5 mb-4 rounded flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs">
                    <span class="text-cyan-200 font-sans inline-flex items-start gap-1.5">${typeof marsIcon === 'function' ? marsIcon('lightbulb', 'w-4 h-4 text-amber-300 shrink-0 mt-0.5') : ''}<span>Los <strong>Paquetes de Campaña</strong> invierten <code class="text-mars-yellow font-mono">€v</code> para impulsar vuestra visibilidad y presencia de marca. El <strong>Anuncio publicitario</strong> obligatorio de Lengua (Fase II) es <strong>gratuito (0 €v)</strong> y se entrega en Entregables.</span></span>
                    <button type="button" onclick="ui.navigate('role_deliverables')" class="min-h-[44px] shrink-0 px-3 py-1.5 bg-slate-900 border border-mars-cyan/60 text-mars-cyan hover:bg-mars-cyan hover:text-black font-bold uppercase text-xs rounded">Mis Entregables ➔</button>
                </div>
                ${hasCampaigns ? (activeCampaignsSectionHtml + packagesShowcaseHtml) : (packagesShowcaseHtml + activeCampaignsSectionHtml)}
            </div>
        `;
        el.appendChild(wrapper);
    },

    viewBrand(el) {
        if (!el || !state.user) return;
        const co = state.data.companies[state.user.coId];
        if (!co) return auth.logout();
        
        const docs = co.deliverables || {};
        co.flightTests = co.flightTests || [];
        co.orders = co.orders || [];
        co.marketingCampaigns = co.marketingCampaigns || [];
        co.brandApproval = co.brandApproval || { status: 'APROBADO', pendingLogo: null, pendingSlogan: "", feedback: "" };
        
        const wrapper = document.createElement('div');
        
        const hasAnyBrandSubmission = Boolean(co.slogan || co.logo || co.pendingSlogan || co.brandApproval?.driveUrl || co.brandApproval?.expId);
        const rawBrandSt = co.brandApproval?.status || 'APROBADO';

        let bestFlightHtml = '<p class="text-slate-300 italic text-xs">Aún no hay ensayos de vuelo registrados por el Dpto. Técnico.</p>';
        if (co.flightTests.length > 0) {
            const mappedFlights = co.flightTests.map(ft => {
                const hRaw = ft.heightMm !== undefined ? Number(ft.heightMm) : (Number(ft.heightM || 0) * 1000);
                const hMm = (ft.verified && ft.heightVerifiedMm != null && Number.isFinite(Number(ft.heightVerifiedMm)) && Number(ft.heightVerifiedMm) > 0) ? Number(ft.heightVerifiedMm) : hRaw;
                const cVal = (ft.verified && ft.costVerifiedEurV != null && Number.isFinite(Number(ft.costVerifiedEurV)) && Number(ft.costVerifiedEurV) > 0) ? Number(ft.costVerifiedEurV) : Number(ft.costEurV || 0);
                const eVal = (ft.verified && cVal > 0) ? (hMm / cVal) : Number(ft.efficiency || 0);
                return { ft, hMm, cVal, eVal };
            }).sort((a, b) => b.eVal - a.eVal);
            const { ft: bestFlight, hMm: h_mm, cVal: bestCost, eVal: bestEff } = mappedFlights[0];
            const safeBestVideo = this.sanitizeDriveUrl ? this.sanitizeDriveUrl(bestFlight.videoUrl) : '';
            
            bestFlightHtml = `
                <div class="bg-black p-3 border border-mars-border">
                    <p class="text-xs text-mars-yellow uppercase font-bold mb-1">Mejor Ensayo Registrado${bestFlight.verified ? ' · ✅ Oficial' : ''}</p>
                    <div class="flex justify-between items-center gap-2">
                        <div>
                            <p class="text-white font-bold text-xs sm:text-sm break-words">${this.escapeHTML(bestFlight.bottle)}</p>
                            <p class="text-xs text-slate-300">Coste: ${bestCost.toFixed(2)} €v | Altura: ${h_mm.toFixed(0)} mm</p>
                        </div>
                        <div class="text-right shrink-0">
                            <p class="text-xs text-slate-300 uppercase">Eficiencia (E)</p>
                            <p class="text-mars-green font-mono font-bold text-lg">${bestEff.toFixed(2)}</p>
                        </div>
                    </div>
                    ${safeBestVideo ? `<div class="mt-2 pt-2 border-t border-slate-800"><a href="${safeBestVideo}" target="_blank" rel="noopener noreferrer" class="min-h-[44px] w-full sm:w-auto inline-flex items-center justify-center gap-1 px-3 py-2 bg-cyan-950/70 border border-mars-cyan/60 text-mars-cyan hover:bg-mars-cyan hover:text-black font-bold text-xs uppercase rounded transition-colors">${typeof marsIcon === 'function' ? marsIcon('video', 'w-4 h-4 shrink-0') : ''} Ver Vídeo Cálculo E en Drive ↗</a></div>` : ''}
                </div>
            `;
        }

        const totalDevCost = co.orders.filter(o => o.status === 'EJECUTADO').reduce((sum, o) => sum + (Number(o.total) || 0), 0);
        const grossCosts = state.getCompanyGrossOperatingCosts ? state.getCompanyGrossOperatingCosts(co) : 0;
        const sponsorAmt = state.getCompanySponsorAmount ? state.getCompanySponsorAmount(co) : 0;
        const opCosts = state.getCompanyOperatingCosts ? state.getCompanyOperatingCosts(co) : { gross: grossCosts, sponsorReduction: sponsorAmt, net: grossCosts };
        const netOpCosts = (opCosts && typeof opCosts.net === 'number') ? opCosts.net : ((typeof opCosts === 'number') ? opCosts : grossCosts);
        const sponsorTierLabel = co.sponsorAwarded ? (co.sponsorData?.tier || co.sponsorAwarded || 'SPONSOR') : null;

        const coCode = co.code || state.user.coId;
        const expId = (co.brandApproval && co.brandApproval.expId) || ('PROP-SLOGAN-' + coCode + '-001');
        const estadoActual = (!hasAnyBrandSubmission && rawBrandSt === 'APROBADO') ? 'SIN_PROPUESTA' : rawBrandSt;
        const estadoBadgeLabel = estadoActual === 'SIN_PROPUESTA' ? 'SIN PROPUESTA' : estadoActual.replace(/_/g, ' ');
        const isBrandBankrupt = Boolean(this.isCompanyBankrupt && this.isCompanyBankrupt(co));
        const isBrandLockedInReview = (estadoActual === 'PENDIENTE_CEO' || estadoActual === 'PENDIENTE');

        const doc11Btn = ui.renderDocTemplateBtn ? ui.renderDocTemplateBtn('DOC_11_SLOGAN', '📄 Modelo Oficial Propuesta de Eslogan') : '';

        const brandStepIdx = (estadoActual === 'APROBADO') ? 3 : ((estadoActual === 'PENDIENTE') ? 2 : ((estadoActual === 'PENDIENTE_CEO') ? 1 : 0));
        const brandTrackerHtml = ui.renderWorkflowTracker ? ui.renderWorkflowTracker(['1. Marketing (Eslogan/Logo)', '2. Aval CEO', '3. Coordinación'], brandStepIdx) : '';

        const curMktPhase = (typeof this.getCurrentPhaseKey === 'function') ? this.getCurrentPhaseKey() : 'I';
        const getMktDelPhase = (d) => (typeof this.getDeliverablePhase === 'function') ? this.getDeliverablePhase(d.key) : (d.phase || 'I');
        const activeMktDelDef = (typeof DELIVERABLES_DEF !== 'undefined' ? DELIVERABLES_DEF : []).find(d => d && d.role === 'MARKETING' && getMktDelPhase(d) === curMktPhase && !co.deliverables?.[d.key]?.driveUrl);
        const activeMktDelLabel = activeMktDelDef ? this.escapeHTML(activeMktDelDef.shortName || activeMktDelDef.name) : 'tu próximo entregable de Entregables';

        let unifiedBrandStatusHtml = '';
        if (estadoActual === 'PENDIENTE_CEO') {
            if (this.getEffectiveRole(co) === 'CEO') {
                unifiedBrandStatusHtml = `
                <div class="bg-mars-yellow/15 border-2 border-mars-yellow p-4 mb-4 rounded space-y-2">
                    ${brandTrackerHtml}
                    <span class="text-xs bg-mars-yellow text-black font-black px-2 py-0.5 uppercase block w-fit">Paso 2: Aval del CEO Requerido</span>
                    <p class="text-xs text-white font-sans">Marketing ha presentado esta propuesta. Revisa el documento Drive y decide si avalarla ante Coordinación Docente:</p>
                    <div>
                        ${(() => { const safeBrandCeoUrl = this.sanitizeDriveUrl(co.brandApproval.driveUrl); return safeBrandCeoUrl ? `<a href="${safeBrandCeoUrl}" data-doc-url="${this.escapeAttr(co.brandApproval.driveUrl)}" onclick="ui.markDocOpened(this.dataset.docUrl)" target="_blank" rel="noopener noreferrer" class="min-h-[44px] inline-flex items-center gap-1 px-3 py-1.5 text-xs bg-cyan-950/40 text-cyan-400 border border-cyan-500/30 rounded hover:bg-cyan-900/50 transition-colors font-mono font-bold">${typeof marsIcon === 'function' ? marsIcon('file-text', 'w-4 h-4 shrink-0') : ''}<span>Abrir Propuesta de Slogan en Google Drive ↗</span></a>` : ''; })()}
                        ${(() => {
                            const rawPendLogo = String(co.brandApproval?.pendingLogo || '').trim();
                            if (!rawPendLogo || !/^(\/?api\/media\/|https?:\/\/)/i.test(rawPendLogo)) return '';
                            const logoPreviewSrc = this.getDirectDriveImageUrl ? this.getDirectDriveImageUrl(rawPendLogo) : rawPendLogo;
                            return `<div class="mt-2.5 flex items-center gap-3 p-2 bg-black/50 border border-slate-700 rounded w-fit"><img src="${this.escapeAttr(logoPreviewSrc)}" alt="Logo propuesto" width="44" height="44" onerror="this.style.display='none';" class="w-11 h-11 object-contain bg-white rounded border border-slate-600 p-0.5 shrink-0"><div class="text-[11px] font-sans text-slate-200"><strong class="text-mars-cyan block uppercase">Logo propuesto por Marketing</strong><span>Comprueba que se ve nítido antes de avalarlo.</span></div></div>`;
                        })()}
                    </div>
                    <div class="flex flex-wrap gap-2 pt-1">
                        <button type="button" onclick="ui.endorseBrandProposal('${this.escapeJsArg(state.user.coId)}')" class="min-h-[44px] bg-mars-green text-black px-4 py-2 text-xs font-black uppercase hover:bg-white transition-all inline-flex items-center justify-center gap-1.5">${typeof marsIcon === 'function' ? marsIcon('check-circle', 'w-4 h-4 shrink-0') : ''}<span>Avalar y elevar a Coordinación</span></button>
                        <button type="button" onclick="ui.returnBrandProposalToMkt('${this.escapeJsArg(state.user.coId)}')" class="min-h-[44px] bg-slate-800 border border-mars-magenta text-mars-magenta hover:bg-mars-magenta hover:text-white px-4 py-2 text-xs font-bold uppercase transition-all">↩ Devolver a Marketing</button>
                    </div>
                </div>`;
            } else {
                unifiedBrandStatusHtml = `
                <div class="bg-mars-yellow/10 border border-mars-yellow/60 p-3.5 mb-4 rounded space-y-2 text-xs">
                    ${brandTrackerHtml}
                    <span class="text-mars-yellow font-bold uppercase inline-flex items-center gap-1">${typeof marsIcon === 'function' ? marsIcon('clock', 'w-3.5 h-3.5 shrink-0') : ''}<span>Paso 2: En revisión del CEO</span></span>
                    <p class="text-slate-200 font-sans">Tu propuesta de Slogan y Logo está esperando el aval del CEO antes de pasar a Coordinación Docente.</p>
                    <details class="bg-black/60 border border-slate-800 p-2.5 rounded">
                        <summary class="min-h-[44px] flex items-center gap-2 cursor-pointer text-amber-300 font-mono font-bold select-none">${typeof marsIcon === 'function' ? marsIcon('handshake', 'w-4 h-4 shrink-0') : ''} ¿El CEO aún no ha revisado? Qué adelantar hoy</summary>
                        <div class="mt-2 pt-2 border-t border-slate-800 text-slate-300 space-y-2">
                            <p>• Prepara tu plan de campaña en <strong class="inline-flex items-center gap-1">${typeof marsIcon === 'function' ? marsIcon('megaphone', 'w-3.5 h-3.5 shrink-0') : ''}<span>Campañas</span></strong> o avanza el entregable <strong>${activeMktDelLabel}</strong>.</p>
                            <div class="flex flex-wrap gap-2">
                                <button type="button" onclick="ui.navigate('campaigns', { anchorId: 'mkt-campaigns-section' })" class="min-h-[44px] inline-flex items-center justify-center gap-1 px-3 py-1.5 bg-slate-900 border border-mars-yellow/60 text-mars-yellow hover:bg-mars-yellow hover:text-black text-xs font-bold uppercase rounded">${typeof marsIcon === 'function' ? marsIcon('megaphone', 'w-4 h-4 shrink-0') : ''} Ir a Campañas ➔</button>
                                <button type="button" onclick="ui.modalReportInactivity()" class="min-h-[44px] inline-flex items-center justify-center gap-1 px-3 py-1.5 bg-red-950/70 border border-red-500/50 text-red-200 hover:bg-red-800 text-xs font-bold uppercase rounded">${typeof marsIcon === 'function' ? marsIcon('lock', 'w-4 h-4 shrink-0') : ''} Si el bloqueo persiste: Buzón Confidencial ➔</button>
                            </div>
                        </div>
                    </details>
                </div>`;
            }
        } else if (estadoActual === 'PENDIENTE') {
            unifiedBrandStatusHtml = `
            <div class="bg-mars-cyan/15 border border-mars-cyan/60 p-3.5 mb-4 rounded space-y-2 text-xs">
                ${brandTrackerHtml}
                <span class="text-mars-cyan font-bold uppercase inline-flex items-center gap-1">${typeof marsIcon === 'function' ? marsIcon('clock', 'w-3.5 h-3.5 shrink-0') : ''}<span>Paso 3: En revisión por Coordinación Docente</span></span>
                <p class="text-slate-200 font-sans">Avalado por el CEO y enviado a Coordinación para su validación final y publicación en tu perfil.</p>
            </div>`;
        } else if (estadoActual === 'DEVUELTO_CEO') {
            const isWithdrawnByMkt = Boolean(co.brandApproval?.withdrawnByMkt);
            unifiedBrandStatusHtml = `
            <div class="bg-mars-magenta/15 border border-mars-magenta p-3.5 mb-4 rounded space-y-2 text-xs">
                ${brandTrackerHtml}
                <span class="${isWithdrawnByMkt ? 'text-amber-300' : 'text-mars-magenta'} font-black uppercase inline-flex items-center gap-1">${isWithdrawnByMkt ? `${typeof marsIcon === 'function' ? marsIcon('file-edit', 'w-3.5 h-3.5 shrink-0') : ''}<span>Propuesta retirada por Marketing para editar</span>` : '<span>↩ Devuelta por el CEO para subsanar</span>'}</span>
                <p class="text-slate-200 break-words font-sans">Motivo: "${this.escapeHTML(co.brandApproval.feedback || 'Revisar criterios en Google Docs antes de reenviar.')}"</p>
                ${(() => { const safeBrandRetCeo = (co.brandApproval.returnDriveUrl && typeof GOOGLE_DRIVE_REGEX !== 'undefined' && GOOGLE_DRIVE_REGEX.test(co.brandApproval.returnDriveUrl)) ? this.sanitizeDriveUrl(co.brandApproval.returnDriveUrl) : ''; return safeBrandRetCeo ? `<a href="${safeBrandRetCeo}" target="_blank" rel="noopener noreferrer" class="inline-flex items-center gap-1 min-h-[44px] px-3 py-1.5 bg-red-950/60 text-red-200 border border-red-500/50 rounded font-mono text-xs hover:bg-red-900/60">${typeof marsIcon === 'function' ? marsIcon('file-text', 'w-4 h-4 shrink-0') : ''}<span>Ver Correcciones del CEO en Drive ↗</span></a>` : ''; })()}
            </div>`;
        } else if (estadoActual === 'RECHAZADO') {
            unifiedBrandStatusHtml = `
            <div class="bg-mars-magenta/15 border border-mars-magenta p-3.5 mb-4 rounded space-y-2 text-xs">
                ${brandTrackerHtml}
                <span class="text-mars-magenta font-black uppercase inline-flex items-center gap-1">${typeof marsIcon === 'function' ? marsIcon('x-circle', 'w-3.5 h-3.5 shrink-0') : ''}<span>Propuesta Rechazada por Coordinación</span></span>
                <p class="text-slate-200 break-words font-sans">Motivo: "${this.escapeHTML(co.brandApproval.feedback || 'Incumplimiento de criterios oficiales.')}"</p>
                ${(() => { const safeBrandRetCoord = (co.brandApproval.returnDriveUrl && typeof GOOGLE_DRIVE_REGEX !== 'undefined' && GOOGLE_DRIVE_REGEX.test(co.brandApproval.returnDriveUrl)) ? this.sanitizeDriveUrl(co.brandApproval.returnDriveUrl) : ''; return safeBrandRetCoord ? `<a href="${safeBrandRetCoord}" target="_blank" rel="noopener noreferrer" class="inline-flex items-center gap-1 min-h-[44px] px-3 py-1.5 bg-red-950/60 text-red-200 border border-red-500/50 rounded font-mono text-xs hover:bg-red-900/60">${typeof marsIcon === 'function' ? marsIcon('file-text', 'w-4 h-4 shrink-0') : ''}<span>Ver Dictamen de Coordinación en Drive ↗</span></a>` : ''; })()}
            </div>`;
        } else if (!hasAnyBrandSubmission || (!co.slogan && !co.logo && !co.pendingSlogan && !co.brandApproval?.driveUrl)) {
            unifiedBrandStatusHtml = `
            <div class="bg-cyan-950/30 border border-mars-cyan/50 p-3 mb-4 rounded space-y-2 text-xs">
                ${brandTrackerHtml}
                <div class="flex flex-wrap justify-between items-center gap-2">
                    <span class="text-mars-cyan font-bold uppercase inline-flex items-center gap-1">${typeof marsIcon === 'function' ? marsIcon('palette', 'w-4 h-4 shrink-0') : ''}<span>Identidad Corporativa Pendiente de Propuesta</span></span>
                    <span class="text-slate-300 font-sans">Envía tu Eslogan y Logo abajo para revisión del CEO y Coordinación.</span>
                </div>
            </div>`;
        } else {
            unifiedBrandStatusHtml = `
            <div class="bg-mars-green/10 border border-mars-green/50 p-3 mb-4 rounded space-y-2 text-xs">
                ${brandTrackerHtml}
                <div class="flex flex-wrap justify-between items-center gap-2">
                    <span class="text-mars-green font-bold uppercase">✓ Marca Oficial Verificada por Coordinación</span>
                    <span class="text-slate-300 font-sans">Cambios nuevos requerirán re-aprobación</span>
                </div>
            </div>`;
        }

        const canShowBrandCardBtn = Boolean(
            state.user?.admin ||
            state.user?.isCoordinator ||
            ((typeof gamification !== 'undefined' && gamification.isFeatureEnabled) &&
                (gamification.isFeatureEnabled('cards', state.data?.config, co, co.id || state.user?.coId) ||
                 gamification.isFeatureEnabled('medals', state.data?.config, co, co.id || state.user?.coId)))
        );
        const canShowBrandLeagueBtn = Boolean(
            typeof gamification !== 'undefined' && gamification.isFeatureEnabled &&
            (gamification.isFeatureEnabled('league', state.data?.config, co, co.id || state.user?.coId) ||
             gamification.isFeatureEnabled('duels', state.data?.config, co, co.id || state.user?.coId))
        );
        const activeMktInvBrand = (co.marketingCampaigns || []).filter(c => c.status === 'ACTIVO').reduce((s, c) => s + (Number(c.price || c.cost) || 0), 0);
        const rocketDataInnerHtml = `
            <div class="space-y-3">
                <div class="bg-black p-3 border border-mars-border grid grid-cols-2 gap-2">
                    <div>
                        <span class="text-[11px] text-mars-cyan uppercase font-bold block">Inversión I+D Ejecutada</span>
                        <span class="text-mars-cyan font-mono font-bold text-sm sm:text-base">${totalDevCost.toFixed(2)} €v</span>
                    </div>
                    <div class="text-right border-l border-slate-800 pl-2">
                        <span class="text-[11px] text-mars-yellow uppercase font-bold block">Inversión Marketing</span>
                        <span class="text-mars-yellow font-mono font-bold text-sm sm:text-base">${activeMktInvBrand.toFixed(2)} €v</span>
                    </div>
                </div>
                <div class="bg-black p-3 border border-slate-800 space-y-1.5">
                    <div class="flex justify-between items-center text-xs">
                        <span class="text-slate-300 uppercase">Coste Operativo Bruto:</span>
                        <span class="text-white font-mono font-bold">${grossCosts.toFixed(2)} €v</span>
                    </div>
                    ${(sponsorAmt > 0 && sponsorTierLabel) ? `
                    <div class="flex justify-between items-center text-xs">
                        <span class="text-mars-yellow uppercase font-bold">Reducción Patrocinio ${this.getSponsorTierBadge ? this.getSponsorTierBadge(sponsorTierLabel) : `(${this.escapeHTML(sponsorTierLabel)})`}:</span>
                        <span class="text-mars-yellow font-mono font-bold">-${sponsorAmt.toFixed(2)} €v</span>
                    </div>` : ''}
                    <div class="flex justify-between items-center text-xs border-t border-slate-800 pt-1.5">
                        <span class="text-mars-green font-bold uppercase">Coste Operativo Neto:</span>
                        <span class="text-mars-green font-mono font-bold text-sm">${netOpCosts.toFixed(2)} €v</span>
                    </div>
                </div>
                ${bestFlightHtml}
                <div class="bg-slate-900/90 border border-amber-500/40 p-3 rounded flex flex-col sm:flex-row justify-between items-start sm:items-center gap-2 text-xs">
                    <div class="min-w-0">
                        <span class="text-amber-300 font-bold uppercase inline-flex items-center gap-1">${typeof marsIcon === 'function' ? marsIcon('trophy', 'w-4 h-4 shrink-0') : ''}<span>Objetivo Estratégico & Patrocinios</span></span>
                        <span class="text-xs text-slate-300 font-sans">Aporta al Premio «Mejor Estrategia de Marketing» en Fase V y consulta patrocinios desde Fase I.</span>
                    </div>
                    <button type="button" onclick="ui.navigate('contracts', { subTab: 'sponsors', anchorId: 'contracts-sponsor-section' })" class="min-h-[44px] inline-flex items-center justify-center gap-1 shrink-0 px-3 py-1.5 bg-black border border-amber-400/60 text-amber-300 hover:bg-amber-400 hover:text-black font-bold text-xs uppercase rounded transition-all">${typeof marsIcon === 'function' ? marsIcon('handshake', 'w-4 h-4 shrink-0') : ''} Patrocinios ➔</button>
                </div>
            </div>`;

        const brandQuickLinksHtml = (canShowBrandLeagueBtn || canShowBrandCardBtn) ? `
            <div class="flex flex-wrap items-center gap-2">
                ${canShowBrandLeagueBtn ? `<button type="button" onclick="ui.openStudentLeagueView()" class="min-h-[44px] inline-flex items-center justify-center gap-1 px-3 py-1.5 bg-emerald-950/70 border border-emerald-400/60 text-emerald-300 hover:bg-emerald-400 hover:text-black font-bold uppercase text-xs rounded transition-colors">${typeof marsIcon === 'function' ? marsIcon('trophy', 'w-4 h-4 shrink-0') : ''} Ver Clasificación</button>` : ''}
                ${canShowBrandCardBtn ? `<button type="button" onclick="ui.openCompanyCardModal('${this.escapeJsArg(co.id || state.user.coId)}', true)" class="min-h-[44px] px-3 py-1.5 bg-slate-900 border border-amber-400/60 text-amber-300 hover:bg-amber-400 hover:text-black font-bold uppercase text-xs rounded transition-colors">🃏 Ver Mi Carta Oficial</button>` : ''}
            </div>` : '';

        wrapper.innerHTML = `
        <div class="space-y-6">
            ${(state.user.role === 'AUXILIAR' && !this.isMarketingHubRole?.(co) && typeof this.renderAuxParityPill === 'function') ? this.renderAuxParityPill(co) : ''}
            <div class="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            <div class="lg:col-span-7 space-y-6 w-full overflow-x-clip">
                <!-- Bloque Oficial Registro Mercantil // Aprobación Eslogan y Logo -->
                <div id="brand-slogan-section" class="terminal-border bg-mars-card p-4 sm:p-6 border-t-4 border-t-mars-cyan w-full">
                    <div class="border-b border-mars-border pb-3 mb-4 flex items-center gap-3.5 min-w-0">
                        ${this.renderCompanyLogoHtml(co, 'w-14 h-14 sm:w-16 sm:h-16')}
                        <div class="min-w-0 flex-1">
                            <div class="flex flex-wrap justify-between items-center gap-2 mb-1">
                                <span class="text-[11px] font-mono text-mars-cyan tracking-wider uppercase font-bold inline-flex items-center gap-1">${typeof marsIcon === 'function' ? marsIcon('tag', 'w-3.5 h-3.5 shrink-0') : ''}<span>Eslogan y Logo</span></span>
                                <span class="text-[11px] font-bold px-2 py-0.5 uppercase ${estadoActual==='APROBADO'?'bg-mars-green/20 text-mars-green border border-mars-green':(estadoActual==='SIN_PROPUESTA'?'bg-slate-800 text-mars-cyan border border-mars-cyan/50':'bg-mars-yellow/20 text-mars-yellow border border-mars-yellow')}">${this.escapeHTML(estadoBadgeLabel)}</span>
                            </div>
                            <h2 class="font-orbitron text-white text-sm sm:text-base font-bold uppercase break-words">${this.escapeHTML(co.name)}</h2>
                        </div>
                    </div>

                    ${unifiedBrandStatusHtml}

                    ${(() => {
                        const pendingLogoRaw = String(co.brandApproval?.pendingLogo || '').trim();
                        const showingPendingLogo = Boolean(pendingLogoRaw && estadoActual !== 'APROBADO');
                        const rawLogo = showingPendingLogo ? pendingLogoRaw : (co.logo || pendingLogoRaw || '');
                        const logoSrc = (rawLogo && this.getDirectDriveImageUrl) ? this.getDirectDriveImageUrl(rawLogo) : rawLogo;
                        if (!co.slogan && !logoSrc) return '';
                        return `
                        <div class="bg-mars-green/10 border border-mars-green/50 p-3 mb-4 text-xs flex flex-wrap items-center justify-between gap-3">
                            <div class="flex items-center gap-3 min-w-0 flex-1">
                                ${logoSrc ? `<img src="${this.escapeAttr(logoSrc)}" alt="Logo ${this.escapeAttr(co.name || '')}" onerror="this.style.display='none'; const fb = this.nextElementSibling; if (fb) fb.classList.remove('hidden');" class="w-12 h-12 rounded border border-mars-cyan/50 bg-black object-cover shrink-0"><div class="hidden px-2.5 py-1.5 bg-amber-950/70 border border-amber-500/60 text-amber-200 text-[11px] rounded font-sans inline-flex items-start gap-1">${typeof marsIcon === 'function' ? marsIcon('alert-triangle', 'w-3.5 h-3.5 shrink-0 mt-0.5') : ''}<span>No se puede cargar el logo: revisa que sea un archivo de imagen y tenga permiso «Fomento centros de enseñanza (Lector)».</span></div>` : ''}
                                <div class="min-w-0">
                                    <span class="text-mars-green font-bold uppercase inline-flex items-center gap-1 mb-0.5">${showingPendingLogo ? `${typeof marsIcon === 'function' ? marsIcon('image', 'w-3.5 h-3.5 shrink-0') : ''}<span>Vista previa de nuevo Logo (en trámite)</span>` : (co.slogan ? '<span>✓ Eslogan Corporativo Oficial Activo:</span>' : `${typeof marsIcon === 'function' ? marsIcon('image', 'w-3.5 h-3.5 shrink-0') : ''}<span>Vista previa de Logo:</span>`)}</span>
                                    ${co.slogan ? `<p class="text-white font-orbitron font-bold italic text-sm break-words">"${this.escapeHTML(co.slogan)}"</p>` : `<p class="text-slate-300 font-mono text-[11px]">Pendiente de eslogan oficial</p>`}
                                </div>
                            </div>
                            <button type="button" onclick="ui.newsSectionTab='quien'; ui.navigate('news')" class="min-h-[44px] inline-flex items-center justify-center gap-1 px-3 py-1.5 bg-slate-900 border border-mars-cyan/60 text-mars-cyan hover:bg-mars-cyan hover:text-black text-xs font-bold uppercase rounded transition-colors shrink-0">${typeof marsIcon === 'function' ? marsIcon('newspaper', 'w-4 h-4 shrink-0') : ''} Ver en Órbita. ➔</button>
                        </div>`;
                    })()}

                    ${(hasAnyBrandSubmission || co.slogan || co.logo) ? `
                    <details class="bg-cyan-950/25 border border-cyan-500/30 mb-4 rounded text-xs">
                        <summary class="min-h-[44px] px-3 py-2 flex items-center justify-between gap-2 cursor-pointer text-cyan-200 font-sans font-semibold select-none">
                            <span class="inline-flex items-center gap-1.5">${typeof marsIcon === 'function' ? marsIcon('info', 'w-4 h-4 shrink-0') : ''}<span>Cómo entregar 1A/1B Marca o actualizar Eslogan y Logo</span></span>
                            <span class="text-mars-cyan shrink-0">▾</span>
                        </summary>
                        <div class="px-3 pb-3 pt-1 border-t border-cyan-500/20 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                            <span class="text-cyan-200 font-sans">Al entregar <strong>1A / 1B. Marca</strong> en <strong>Entregables</strong> queda listo para la Carta Oficial. Usa el formulario de abajo para cambiar tu Eslogan o Logo en cualquier fase.</span>
                            <button type="button" onclick="ui.navigate('role_deliverables')" class="min-h-[44px] shrink-0 px-3 py-1.5 bg-slate-900 border border-mars-cyan/60 text-mars-cyan hover:bg-mars-cyan hover:text-black font-bold uppercase text-xs rounded">Mis Entregables ➔</button>
                        </div>
                    </details>` : `
                    <div class="bg-cyan-950/25 border border-cyan-500/30 p-2.5 mb-4 rounded flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs">
                        <span class="text-cyan-200 font-sans inline-flex items-start gap-1.5">${typeof marsIcon === 'function' ? marsIcon('info', 'w-4 h-4 shrink-0 mt-0.5') : ''}<span>Al entregar <strong>1A / 1B. Marca</strong> en <strong>Entregables</strong> (con vuestro Eslogan y Logo dentro del Google Doc) queda listo para la Carta Oficial. Usa el formulario de abajo para proponer o cambiar vuestro Eslogan o Logo en cualquier fase.</span></span>
                        <button type="button" onclick="ui.navigate('role_deliverables')" class="min-h-[44px] shrink-0 px-3 py-1.5 bg-slate-900 border border-mars-cyan/60 text-mars-cyan hover:bg-mars-cyan hover:text-black font-bold uppercase text-xs rounded">Mis Entregables ➔</button>
                    </div>`}

                    <!-- Formulario de Propuesta (Marketing) -->
                    <div class="bg-slate-950 p-4 border border-slate-800 space-y-3">
                        <span class="text-xs text-mars-cyan font-bold uppercase block">Enviar o actualizar propuesta</span>
                        ${(() => {
                            const isMktBrand = this.getEffectiveRole(co) === 'MARKETING' || Boolean(state.user?.admin);
                            if (isBrandLockedInReview) {
                                return `
                                <div class="bg-black/60 border border-amber-500/40 p-3 rounded text-xs text-slate-200 space-y-2 font-sans">
                                    <p class="inline-flex items-start gap-1.5">${typeof marsIcon === 'function' ? marsIcon('lock', 'w-4 h-4 shrink-0 mt-0.5') : ''}<span>Propuesta actualmente en trámite (<strong>${this.escapeHTML(estadoBadgeLabel)}</strong>). Para evitar sobrescrituras accidentales, el envío está bloqueado mientras se revisa.</span></p>
                                    ${(() => { const safeSentBrandUrl = this.sanitizeDriveUrl(co.brandApproval?.driveUrl); return safeSentBrandUrl ? `<a href="${safeSentBrandUrl}" target="_blank" rel="noopener noreferrer" class="min-h-[44px] inline-flex items-center gap-1 px-3 py-1.5 text-xs bg-cyan-950/60 text-cyan-300 border border-cyan-500/40 rounded font-mono">${typeof marsIcon === 'function' ? marsIcon('file-text', 'w-4 h-4 shrink-0') : ''}<span>Ver Propuesta Enviada ↗</span></a>` : ''; })()}
                                    ${(estadoActual === 'PENDIENTE_CEO' && isMktBrand) ? `
                                        <button type="button" onclick="ui.withdrawBrandProposalByMkt()" class="min-h-[44px] inline-flex items-center justify-center gap-1 w-full bg-slate-900 border border-amber-400 text-amber-300 hover:bg-amber-400 hover:text-black px-4 py-2 text-xs font-bold uppercase transition-all">${typeof marsIcon === 'function' ? marsIcon('file-edit', 'w-4 h-4 shrink-0') : ''} Retirar del CEO para editar</button>
                                    ` : ''}
                                </div>`;
                            }
                            if (!isMktBrand) {
                                return `
                                <div class="bg-black/60 border border-slate-800 p-3 rounded text-xs text-slate-300 font-sans">
                                    Solo el <strong>Departamento de Marketing</strong> (o su Auxiliar vinculado) puede presentar propuestas de Eslogan y Logo al CEO.
                                </div>`;
                            }
                            const activeBrandType = ['SLOGAN', 'LOGO', 'AMBOS'].includes(String(this.brandChangeType || '').toUpperCase())
                                ? String(this.brandChangeType).toUpperCase()
                                : ((co.slogan || co.logo) ? 'SLOGAN' : 'AMBOS');
                            const activeBrandTypeLabel = activeBrandType === 'SLOGAN'
                                ? `${typeof marsIcon === 'function' ? marsIcon('file-edit', 'w-3.5 h-3.5 shrink-0') : ''}<span>Solicitud: Cambio de Eslogan</span>`
                                : (activeBrandType === 'LOGO' ? `${typeof marsIcon === 'function' ? marsIcon('image', 'w-3.5 h-3.5 shrink-0') : ''}<span>Solicitud: Cambio de Logo</span>` : `${typeof marsIcon === 'function' ? marsIcon('palette', 'w-3.5 h-3.5 shrink-0') : ''}<span>Solicitud: Eslogan y Logo</span>`);
                            return `
                            <div class="mb-3 space-y-2">
                                <span class="text-[11px] text-slate-300 font-sans block">¿Qué quieres modificar o enviar? Elige una opción y pega abajo vuestro Google Doc (con el eslogan y/o el logo dentro):</span>
                                <div class="grid grid-cols-1 sm:grid-cols-3 gap-2">
                                    <button type="button" data-change-type="AMBOS" aria-pressed="${activeBrandType === 'AMBOS'}" onclick="ui.selectBrandChangeType('AMBOS')" class="min-h-[44px] inline-flex items-center justify-center gap-1 px-2.5 py-2 rounded border text-xs font-bold transition-colors ${activeBrandType === 'AMBOS' ? 'bg-mars-cyan/15 border-mars-cyan text-mars-cyan' : 'bg-slate-900 border-slate-700 text-slate-300 hover:border-mars-cyan'}">${typeof marsIcon === 'function' ? marsIcon('palette', 'w-4 h-4 shrink-0') : ''} Eslogan y Logo</button>
                                    <button type="button" data-change-type="SLOGAN" aria-pressed="${activeBrandType === 'SLOGAN'}" onclick="ui.selectBrandChangeType('SLOGAN')" class="min-h-[44px] inline-flex items-center justify-center gap-1 px-2.5 py-2 rounded border text-xs font-bold transition-colors ${activeBrandType === 'SLOGAN' ? 'bg-mars-cyan/15 border-mars-cyan text-mars-cyan' : 'bg-slate-900 border-slate-700 text-slate-300 hover:border-mars-cyan'}">${typeof marsIcon === 'function' ? marsIcon('file-edit', 'w-4 h-4 shrink-0') : ''} Solo Eslogan</button>
                                    <button type="button" data-change-type="LOGO" aria-pressed="${activeBrandType === 'LOGO'}" onclick="ui.selectBrandChangeType('LOGO')" class="min-h-[44px] inline-flex items-center justify-center gap-1 px-2.5 py-2 rounded border text-xs font-bold transition-colors ${activeBrandType === 'LOGO' ? 'bg-mars-cyan/15 border-mars-cyan text-mars-cyan' : 'bg-slate-900 border-slate-700 text-slate-300 hover:border-mars-cyan'}">${typeof marsIcon === 'function' ? marsIcon('image', 'w-4 h-4 shrink-0') : ''} Solo Logo</button>
                                </div>
                                <div class="text-[11px] font-mono text-mars-yellow inline-flex items-center gap-1 flex-wrap">${activeBrandTypeLabel} <span>· Abierto en Fases I–IV</span></div>
                            </div>
                            <div class="mb-2">
                                ${doc11Btn}
                            </div>
                            <div>
                                <label for="brand-slogan-drive-url" class="text-xs text-mars-yellow uppercase font-bold block mb-1.5">Enlace al Google Doc con vuestro Eslogan / Logo (Obligatorio)</label>
                                ${(() => {
                                    const dt = this.renderDriveTestBtnHtml ? this.renderDriveTestBtnHtml('brand-slogan-drive-url', 'brand-slogan-perm-check') : { btn: '', checkbox: '' };
                                    const brandDraftVal = (this._brandDraftCoId === co.id && typeof this._brandDraftUrl === 'string') ? this._brandDraftUrl : (co.brandApproval?.driveUrl || '');
                                    const brandDraftPerm = Boolean(this._brandDraftCoId === co.id && this._brandDraftPermChecked);
                                    return `
                                    <div class="flex flex-col sm:flex-row gap-2">
                                        <input type="url" id="brand-slogan-drive-url" value="${this.escapeHTML(brandDraftVal)}" placeholder="https://docs.google.com/document/d/..." onfocus="this.scrollIntoView({ behavior: 'smooth', block: 'center' })" class="flex-1 min-h-[44px] bg-slate-900 border border-mars-yellow/60 p-2.5 text-base sm:text-xs text-white font-mono outline-none focus:border-mars-yellow" required>
                                        ${dt.btn || ''}
                                    </div>
                                    <label class="mars-checkbox-label flex items-start gap-2.5 cursor-pointer p-2.5 bg-black/50 border border-slate-800 rounded min-h-[44px] mt-2">
                                        <input type="checkbox" id="brand-slogan-perm-check" ${brandDraftPerm ? 'checked' : ''} class="mars-touch-input">
                                        <span class="mars-checkbox-visual mt-0.5"></span>
                                        <span class="text-xs text-slate-200 font-sans">Confirmo que en Google Drive he marcado <strong>«Fomento centros de enseñanza (Lector)»</strong> para que el equipo y el profesor puedan abrirlo.</span>
                                    </label>`;
                                })()}
                            </div>
                            <button type="button" id="btn-submit-brand" onclick="ui.submitBrandProposalToCEO()" class="w-full min-h-[44px] inline-flex items-center justify-center gap-1 bg-mars-cyan text-black px-4 py-2.5 text-xs font-black uppercase tracking-wider hover:bg-white transition-all shadow-[0_0_10px_rgba(0,255,204,0.3)]">${typeof marsIcon === 'function' ? marsIcon('upload', 'w-4 h-4 shrink-0') : ''} Enviar propuesta al CEO</button>
                            <div id="company-logo-live-warning" class="hidden"></div>
                            <div id="company-logo-live-preview" class="hidden"></div>`;
                        })()}
                    </div>
                </div>
            </div>

            <!-- Columna Derecha: Accesos rápidos + Datos del cohete y costes (sin desglose IGE ni Radar Anónimo) -->
            <div class="lg:col-span-5 space-y-6 w-full">
                ${(this.isMarketingHubRole && this.isMarketingHubRole(co)) ? `
                    <div class="terminal-border bg-cyan-950/25 border border-mars-cyan/40 p-3.5 rounded text-xs text-slate-200 font-sans">
                        <strong>¿Qué pasa después?</strong> Al enviar tu propuesta de logo o eslogan, pasa primero al CEO para su visto bueno y después a Coordinación para aprobar la marca en la Liga (sin coste).
                    </div>
                    <details class="terminal-border bg-mars-card p-4 sm:p-5 border-t-4 border-t-mars-green w-full">
                        <summary class="cursor-pointer min-h-[44px] flex items-center justify-between gap-2 select-none">
                            <span class="font-orbitron text-mars-green text-sm sm:text-base uppercase tracking-tighter inline-flex items-center gap-1.5">${typeof marsIcon === 'function' ? marsIcon('bar-chart', 'w-4 h-4 shrink-0') : ''}<span>Datos del cohete y costes para tus anuncios</span></span>
                            <span class="text-xs font-mono text-mars-cyan shrink-0 whitespace-nowrap">▼ Ver</span>
                        </summary>
                        <div class="mt-3 pt-3 border-t border-slate-800">
                            ${rocketDataInnerHtml}
                        </div>
                    </details>
                ` : `
                    <div class="terminal-border bg-mars-card p-4 sm:p-6 border-t-4 border-t-mars-yellow w-full">
                        <div class="flex flex-col sm:flex-row justify-between items-start sm:items-center mb-4 border-b border-mars-border pb-3 gap-2">
                            <div>
                                <span class="text-xs font-bold uppercase text-mars-yellow bg-mars-yellow/10 border border-mars-yellow/40 px-2.5 py-1 tracking-wider">[DIFUSIÓN Y MEDIOS]</span>
                                <h2 class="font-orbitron text-white text-base uppercase tracking-tighter mt-2">Campañas Publicitarias y Difusión</h2>
                            </div>
                            <span class="text-xs bg-black text-mars-yellow border border-mars-yellow px-2.5 py-1 font-bold font-mono">B2C • Escolar</span>
                        </div>
                        <p class="text-xs text-slate-300 mb-4 leading-relaxed">
                            Contrata paquetes de marketing para promocionar tu prototipo ante la comunidad educativa, ganar tracción comercial y maximizar el impacto público del proyecto.
                        </p>
                        ${(() => {
                            const activeCamps = (co.marketingCampaigns || []).filter(c => c.status === 'ACTIVO');
                            const pendingCamps = (co.marketingCampaigns || []).filter(c => c.status === 'PENDIENTE_FINANZAS');
                            const validatedActions = activeCamps.reduce((sum, c) => sum + (c.executedActions || []).filter(a => a && (a.status === 'VALIDADO_CEO' || a.status === 'APROBADO_DOCENTE')).length, 0);
                            const coordApprovedActions = activeCamps.reduce((sum, c) => sum + (c.executedActions || []).filter(a => a && a.status === 'APROBADO_DOCENTE').length, 0);
                            const activeMktSpend = activeCamps.reduce((sum, c) => sum + (Number(c.price || c.cost) || 0), 0);
                            return `
                            <div class="space-y-2.5 mb-5">
                                <div class="bg-black/60 border border-slate-800 p-3 rounded flex justify-between items-center gap-2 text-xs">
                                    <span class="text-slate-300">Campañas Activas / Contratadas</span>
                                    <span class="text-mars-yellow font-mono font-bold">${activeCamps.length} (${activeMktSpend.toFixed(2)} €v)</span>
                                </div>
                                <div class="bg-black/60 border border-slate-800 p-3 rounded flex justify-between items-center gap-2 text-xs">
                                    <span class="text-slate-300">Acciones de campaña aprobadas</span>
                                    <span class="text-mars-green font-mono font-bold">${validatedActions}${coordApprovedActions > 0 ? ` (${coordApprovedActions} aprobadas por profe)` : ''}</span>
                                </div>
                                <div class="bg-black/60 border border-slate-800 p-3 rounded flex justify-between items-center gap-2 text-xs">
                                    <span class="text-slate-300">Solicitudes en Revisión de Finanzas</span>
                                    <span class="text-amber-400 font-mono font-bold">${pendingCamps.length}</span>
                                </div>
                            </div>`;
                        })()}
                        ${brandQuickLinksHtml ? `<div class="mb-4">${brandQuickLinksHtml}</div>` : ''}
                        <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
                            ${(this.getEffectiveRole(co) === 'MARKETING' || state.user?.isCoordinator || String(state.user?.role || '').toUpperCase().startsWith('COORD')) ? (
                                isBrandBankrupt
                                    ? `<button type="button" onclick="ui.notifyBankruptcyLock()" class="min-h-[44px] bg-slate-900 border border-mars-magenta/60 text-red-300 px-4 py-2.5 text-xs font-black uppercase tracking-wider cursor-not-allowed flex items-center justify-center gap-1">${typeof marsIcon === 'function' ? marsIcon('lock', 'w-4 h-4 shrink-0') : ''}<span>Bloqueado (Saldo ≤ 0 €v)</span></button>`
                                    : `<button type="button" onclick="ui.modalRequestMktPackage()" class="min-h-[44px] bg-mars-yellow text-black px-4 py-2.5 text-xs font-black uppercase tracking-wider hover:bg-white transition-all shadow-[0_0_12px_rgba(255,204,0,0.3)] flex items-center justify-center gap-1.5"><span>+ Contratar Paquete</span></button>`
                            ) : `<span class="min-h-[44px] bg-slate-900/60 border border-slate-800 text-slate-400 px-3 py-2 text-xs font-mono flex items-center justify-center">Solo Dpto. Marketing</span>`}
                            <button type="button" onclick="ui.navigate('campaigns', { anchorId: 'mkt-campaigns-section' })" class="min-h-[44px] bg-slate-900 text-mars-yellow border border-mars-yellow/60 px-4 py-2.5 text-xs font-bold uppercase tracking-wider hover:bg-mars-yellow hover:text-black transition-all flex items-center justify-center gap-1.5">
                                <span class="inline-flex items-center gap-1.5">${typeof marsIcon === 'function' ? marsIcon('radio', 'w-4 h-4 shrink-0') : ''}<span>Ver Mis Campañas →</span></span>
                            </button>
                        </div>
                    </div>

                    <details class="terminal-border bg-mars-card p-4 sm:p-5 border-t-4 border-t-mars-green w-full">
                        <summary class="cursor-pointer min-h-[44px] flex items-center justify-between gap-2 select-none">
                            <span class="font-orbitron text-mars-green text-sm sm:text-base uppercase tracking-tighter inline-flex items-center gap-1.5">${typeof marsIcon === 'function' ? marsIcon('bar-chart', 'w-4 h-4 shrink-0') : ''}<span>Datos del cohete y costes para tus anuncios</span></span>
                            <span class="text-xs font-mono text-mars-cyan shrink-0 whitespace-nowrap">▼ Ver</span>
                        </summary>
                        <div class="mt-3 pt-3 border-t border-slate-800">
                            ${rocketDataInnerHtml}
                        </div>
                    </details>
                `}
            </div>
        </div>
        </div>`;
        el.appendChild(wrapper);
    },

    modalNewMktCamp(pkgId = null) {
        return this.modalRequestMktPackage(pkgId);
    },

    updateMktRequestModalPreview() {
        const elTier = document.getElementById('campaign-tier');
        if (!elTier) return;
        const mktPackages = typeof MARKETING_PACKAGES !== 'undefined' ? MARKETING_PACKAGES : [];
        const pkg = mktPackages.find(x => x.id === elTier.value);
        if (!pkg) return;

        const sEl = document.getElementById('campaign-price-display');
        const dEl = document.getElementById('campaign-pkg-desc');
        const aEl = document.getElementById('campaign-after-display');
        const wEl = document.getElementById('campaign-lowbal-warning');
        if (sEl) sEl.textContent = pkg.price + ' €v';
        if (dEl) dEl.textContent = pkg.desc || '';
        if (aEl) {
            const fb = Number(aEl.getAttribute('data-free') || 0);
            const aft = fb - Number(pkg.price || 0);
            aEl.textContent = aft.toFixed(2) + ' €v';
            aEl.className = 'font-mono font-bold whitespace-nowrap ' + (aft <= 0 ? 'text-red-300' : 'text-mars-green');
            if (wEl) wEl.classList.toggle('hidden', aft > 0);
            const submitPackBtn = document.getElementById('btn-submit-mkt-pack');
            if (submitPackBtn) {
                const cannotAfford = fb < Number(pkg.price || 0);
                submitPackBtn.disabled = cannotAfford;
                submitPackBtn.textContent = cannotAfford ? `🔒 Saldo libre insuficiente (< ${Number(pkg.price || 0).toFixed(0)} €v)` : 'Enviar Solicitud a Finanzas';
                submitPackBtn.className = cannotAfford
                    ? 'min-h-[44px] bg-slate-800 text-slate-400 cursor-not-allowed px-5 py-2.5 text-xs font-black uppercase w-full sm:w-auto'
                    : 'min-h-[44px] bg-mars-yellow text-black px-5 py-2.5 text-xs font-black uppercase hover:bg-white transition-all w-full sm:w-auto';
            }
        }

        const elReason = document.getElementById('campaign-reason');
        const elPrintNote = document.getElementById('campaign-print-note');
        const printOnlyReason = (typeof MKT_PRINT_ONLY_REASON !== 'undefined')
            ? MKT_PRINT_ONLY_REASON
            : 'Publicar un anuncio en la edición impresa de «Órbita.»';
        const isSat = pkg.id === 'MK-SAT';
        if (elReason) {
            const printOpt = Array.from(elReason.options || []).find(o => o.value === printOnlyReason);
            if (printOpt) {
                printOpt.hidden = isSat;
                printOpt.disabled = isSat;
            }
            if (isSat && elReason.value === printOnlyReason) {
                elReason.value = '';
            }
        }
        if (elPrintNote) elPrintNote.classList.toggle('hidden', !isSat);
    },

    modalRequestMktPackage(pkgId = null) {
        if (!state.user) return;
        const isCoord = Boolean(state.user.isCoordinator || String(state.user.role || '').startsWith('COORD'));
        if (this.getEffectiveRole() !== 'MARKETING' && !isCoord) {
            return this.notify("Solo el Departamento de Marketing puede contratar paquetes publicitarios.", "warning");
        }
        const coCheck = state.data.companies?.[state.user.coId];
        if (coCheck && this.isCompanyBankrupt && this.isCompanyBankrupt(coCheck)) {
            return this.notifyBankruptcyLock();
        }
        if (!isCoord && coCheck && (coCheck.marketingCampaigns || []).some(c => c && c.status === 'PENDIENTE_FINANZAS')) {
            return this.notify("⏳ Ya tenéis un paquete publicitario pendiente de autorización en Finanzas. Esperad a que Finanzas lo apruebe o deniegue antes de solicitar otro.", "warning");
        }
        const mktPackages = typeof MARKETING_PACKAGES !== 'undefined' ? MARKETING_PACKAGES : [];
        const selectedId = pkgId || mktPackages[0]?.id;
        const selectedPkg = mktPackages.find(p => p.id === selectedId) || mktPackages[0];
        const isInitialSat = selectedPkg?.id === 'MK-SAT';

        const optionsHtml = mktPackages.map(p => `
            <option value="${this.escapeHTML(p.id)}" data-price="${p.price}" ${p.id === selectedId ? 'selected' : ''}>
                ${this.escapeHTML(p.name)} (${this.escapeHTML(p.type)}) - ${p.price} €v [${p.actions} acciones]
            </option>
        `).join('');

        const printOnlyReason = (typeof MKT_PRINT_ONLY_REASON !== 'undefined')
            ? MKT_PRINT_ONLY_REASON
            : 'Publicar un anuncio en la edición impresa de «Órbita.»';
        const reasonsList = (typeof MKT_PACK_REQUEST_REASONS_DEF !== 'undefined' && Array.isArray(MKT_PACK_REQUEST_REASONS_DEF))
            ? MKT_PACK_REQUEST_REASONS_DEF
            : [
                'Dar a conocer nuestra marca y producto en MARS-KET',
                'Cumplir un contrato comercial o patrocinio',
                printOnlyReason,
                'Subir puntuación en Marca y Comunicación (IGE)',
                'Lanzar nuestra primera campaña y sumar acciones',
                'Optimizar el precio por acción (€v/acción) del pack',
                'Reforzar la visibilidad antes de cerrar fase o la final',
                'Promocionar la startup tras el prototipo o los vuelos'
            ];
        const reasonOptionsHtml = reasonsList.map(r => {
            const hideOpt = isInitialSat && r === printOnlyReason;
            return `<option value="${this.escapeHTML(r)}"${hideOpt ? ' hidden disabled' : ''}>${this.escapeHTML(r)}</option>`;
        }).join('');

        const coObj = state.data.companies?.[state.user.coId];
        const freeBalMkt = (coObj && typeof state.getFreeVirtualBalance === 'function') ? state.getFreeVirtualBalance(coObj) : Number(coObj?.balance || 0);
        const initAfter = freeBalMkt - (selectedPkg ? Number(selectedPkg.price) : 0);

        const html = `
            <div class="space-y-3">
                <div>
                    <label for="campaign-tier" class="text-xs text-mars-yellow uppercase font-bold block mb-1.5">Elige tu Pack de Publicidad</label>
                    <select id="campaign-tier" onchange="ui.updateMktRequestModalPreview()" class="w-full min-h-[44px] bg-slate-900 border border-mars-yellow/50 p-2.5 text-base sm:text-xs text-white outline-none focus:border-mars-yellow">
                        ${optionsHtml}
                    </select>
                    <p id="campaign-pkg-desc" class="text-xs text-slate-300 font-sans mt-1.5">${selectedPkg ? this.escapeHTML(selectedPkg.desc) : ''}</p>
                </div>
                <div class="bg-slate-900/80 border border-slate-800 p-3 rounded space-y-1.5">
                    <div class="flex justify-between items-center gap-2">
                        <div>
                            <span class="text-xs text-slate-300 uppercase font-bold block">Coste del Pack</span>
                            <p class="text-xs text-slate-400 mt-0.5">Solo se cobra si Finanzas aprueba la solicitud.</p>
                        </div>
                        <span id="campaign-price-display" class="text-cyan-400 font-mono font-bold text-base sm:text-lg whitespace-nowrap">${selectedPkg ? selectedPkg.price : 0} €v</span>
                    </div>
                    <div class="flex justify-between items-center gap-2 text-xs font-mono border-t border-slate-800 pt-1.5">
                        <span class="text-slate-300">Saldo libre estimado tras aprobación (${freeBalMkt.toFixed(2)} €v):</span>
                        <span id="campaign-after-display" data-free="${freeBalMkt.toFixed(2)}" class="font-mono font-bold whitespace-nowrap ${initAfter <= 0 ? 'text-red-300' : 'text-mars-green'}">${initAfter.toFixed(2)} €v</span>
                    </div>
                    <p id="campaign-lowbal-warning" class="${initAfter <= 0 ? '' : 'hidden'} text-xs text-red-300 font-sans pt-1">⚠️ Con este pack quedaríais en ≤ 0 €v (Números Rojos) o sin saldo libre suficiente.</p>
                </div>
                <div>
                    <label for="campaign-reason" class="text-xs text-mars-cyan uppercase font-bold block mb-1.5">Motivo principal de la solicitud *</label>
                    <select id="campaign-reason" class="w-full min-h-[44px] bg-slate-900 border border-mars-cyan/60 p-2.5 text-base sm:text-xs text-white outline-none focus:border-mars-cyan" required>
                        <option value="" disabled selected>— Elige el motivo principal —</option>
                        ${reasonOptionsHtml}
                    </select>
                    <p id="campaign-print-note" class="${isInitialSat ? '' : 'hidden'} text-xs text-amber-300 font-sans mt-1.5">El Pack Satélite es 100 % online; el anuncio en papel solo entra en Prensa, Híbrido o Supernova.</p>
                    <p class="text-xs text-slate-300 font-sans bg-slate-900/70 border border-slate-800 p-2.5 rounded mt-2">ℹ️ Sin Google Docs para pedir el pack. El enlace de Drive solo se pedirá después, al publicar cada acción.</p>
                </div>
            </div>
        `;
        const cannotAffordInit = selectedPkg ? (freeBalMkt < Number(selectedPkg.price || 0)) : false;
        const actions = `<button type="button" id="btn-submit-mkt-pack" ${cannotAffordInit ? 'disabled' : ''} onclick="ui.confirmRequestMktPackage()" class="min-h-[44px] inline-flex items-center justify-center gap-1 ${cannotAffordInit ? 'bg-slate-800 text-slate-400 cursor-not-allowed' : 'bg-mars-yellow text-black hover:bg-white transition-all'} px-5 py-2.5 text-xs font-black uppercase w-full sm:w-auto">${cannotAffordInit ? `${typeof marsIcon === 'function' ? marsIcon('lock', 'w-4 h-4 shrink-0') : ''} Saldo libre insuficiente (< ${Number(selectedPkg.price || 0).toFixed(0)} €v)` : 'Enviar Solicitud a Finanzas'}</button>`;
        this.showModal("Contratar Paquete Publicitario", html, actions);
    },

    async confirmRequestMktPackage(pkgId = null, skipConfirm = false) {
        if (!state.user) return;
        const isCoord = Boolean(state.user.isCoordinator || String(state.user.role || '').startsWith('COORD'));
        if (this.getEffectiveRole() !== 'MARKETING' && !isCoord) {
            return this.notify("Solo el Departamento de Marketing (o su Auxiliar vinculado) puede solicitar paquetes publicitarios.", "warning");
        }
        const coCheck = state.data.companies?.[state.user.coId];
        if (coCheck && this.isCompanyBankrupt && this.isCompanyBankrupt(coCheck)) {
            return this.notifyBankruptcyLock();
        }
        const mktPackages = typeof MARKETING_PACKAGES !== 'undefined' ? MARKETING_PACKAGES : [];
        const elTier = document.getElementById('campaign-tier');
        const elReason = document.getElementById('campaign-reason');

        const finalPkgId = (elTier ? elTier.value : pkgId) || mktPackages[0]?.id;
        const pkg = mktPackages.find(p => p.id === finalPkgId);
        if (!pkg) return this.notify("Paquete publicitario no encontrado.", "error");

        const budget = pkg.price;
        const printOnlyReason = (typeof MKT_PRINT_ONLY_REASON !== 'undefined')
            ? MKT_PRINT_ONLY_REASON
            : 'Publicar un anuncio en la edición impresa de «Órbita.»';
        const reasonsList = (typeof MKT_PACK_REQUEST_REASONS_DEF !== 'undefined' && Array.isArray(MKT_PACK_REQUEST_REASONS_DEF))
            ? MKT_PACK_REQUEST_REASONS_DEF
            : [
                'Dar a conocer nuestra marca y producto en MARS-KET',
                'Cumplir un contrato comercial o patrocinio',
                printOnlyReason,
                'Subir puntuación en Marca y Comunicación (IGE)',
                'Lanzar nuestra primera campaña y sumar acciones',
                'Optimizar el precio por acción (€v/acción) del pack',
                'Reforzar la visibilidad antes de cerrar fase o la final',
                'Promocionar la startup tras el prototipo o los vuelos'
            ];
        const requestReason = elReason ? String(elReason.value || '').trim() : '';
        if (!requestReason || !reasonsList.includes(requestReason)) {
            if (elReason) elReason.focus();
            return this.notify("⚠️ Elige el motivo principal para solicitar este paquete.", "warning");
        }
        if (pkg.id === 'MK-SAT' && requestReason === printOnlyReason) {
            if (elReason) elReason.focus();
            return this.notify("⚠️ El Pack Satélite es 100 % online y no incluye anuncio en «Órbita.» impresa.", "warning");
        }

        const co = state.data.companies[state.user.coId];
        if (!co) return auth.logout();
        if (this.isCompanyBankrupt && this.isCompanyBankrupt(co)) {
            return this.notifyBankruptcyLock();
        }
        if (!isCoord && (co.marketingCampaigns || []).some(c => c && c.status === 'PENDIENTE_FINANZAS')) {
            return this.notify("⏳ Ya tenéis un paquete publicitario pendiente de autorización en Finanzas. Esperad a que Finanzas lo apruebe o deniegue antes de solicitar otro.", "warning");
        }
        const freeBalMkt = (typeof state.getFreeVirtualBalance === 'function') ? state.getFreeVirtualBalance(co) : Number(co.balance || 0);
        if (freeBalMkt < Number(budget)) {
            return this.notify(`Saldo libre insuficiente (${freeBalMkt.toFixed(2)} €v libres contando pedidos comprometidos en taller): el pack cuesta ${Number(budget).toFixed(2)} €v. Elige un pack más económico o espera a ingresar fondos.`, "error");
        }
        const doSendMktPack = async () => {
            if (this.acquireActionLock && !this.acquireActionLock('mkt-pack-' + finalPkgId, 1500)) return;
            return this._withModalSubmitBusy('btn-submit-mkt-pack', async () => {

        const nowMktTs = Date.now();
        const newCamp = {
            id: 'MKT-' + nowMktTs,
            packageId: pkg.id,
            packageName: pkg.name,
            packageTier: pkg.type,
            price: budget,
            totalActions: pkg.actions,
            executedActions: [],
            title: `Campaña ${pkg.name} (${pkg.type})`,
            requestReason: requestReason,
            driveUrl: '',
            status: 'PENDIENTE_FINANZAS',
            date: new Date().toLocaleString(),
            timestamp: nowMktTs,
            updatedAt: nowMktTs
        };

        let res = null;
        try {
            res = await state.executeAction('UPDATE_MARKETING', { campaign: newCamp, requestReason: requestReason });
        } catch(e) {}
        if (!res || (!res.ok && !res.success)) {
            return this.notify("❌ " + (res?.error || res?.message || "No se pudo enviar la solicitud a Finanzas."), "error");
        }

        const coFresh = state.data.companies[state.user.coId] || co;
        coFresh.marketingCampaigns = coFresh.marketingCampaigns || [];
        if (!coFresh.marketingCampaigns.some(c => String(c.id) === String(newCamp.id))) {
            coFresh.marketingCampaigns.unshift(newCamp);
        }
        coFresh.updatedAt = Math.max(Number(coFresh.updatedAt) || 0, nowMktTs);
        const effMktPack = this.getEffectiveRole(coFresh);
        const actorLabelPack = (state.user.role !== effMktPack) ? `${state.user.role} (${effMktPack})` : 'Marketing';
        ui.pushNotification(state.user.coId, 'FINANZAS', `${actorLabelPack} solicita aprobar el paquete "${pkg.name}" por ${budget} €v. Motivo: ${requestReason}.`, 'warning', { view: 'finance' });
        state.saveLocalOnly();
        this.closeModal();
        this.notify(`✅ Solicitud del ${pkg.name} enviada a Finanzas para su aprobación.`, "success");
        this.render();
            });
        };
        if (!skipConfirm && typeof this.confirmAction === 'function') {
            const afterFree = Math.max(0, freeBalMkt - Number(budget));
            return this.confirmAction(
                '📢 Confirmar solicitud de paquete',
                `Paquete: ${pkg.name} · Coste: ${Number(budget).toFixed(2)} €v · Saldo libre estimado tras aprobación: ${afterFree.toFixed(2)} €v.\nPasará a Finanzas para aprobación (no se cobra aún).`,
                doSendMktPack,
                'Sí, Enviar a Finanzas'
            );
        }
        return doSendMktPack();
    },

    modalAddMktAction(campId) {
        return this.modalConsumeMktAction(campId);
    },

    modalConsumeMktAction(campId) {
        if (!state.user) return;
        const co = state.data.companies[state.user.coId];
        if (!co || !co.marketingCampaigns) return;
        if (this.getEffectiveRole(co) !== 'MARKETING' && !state.user.admin) {
            return this.notify("Solo el Departamento de Marketing puede entregar acciones publicitarias.", "warning");
        }

        const camp = co.marketingCampaigns.find(c => String(c.id) === String(campId));
        if (!camp || camp.status !== 'ACTIVO') return this.notify("El paquete no está activo.", "warning");

        const used = (camp.executedActions || []).length;
        const total = camp.totalActions || 3;
        if (used >= total) return this.notify("Ya has agotado todas las acciones de este paquete.", "warning");

        let standardizedActions = [
            "Campaña en Redes Sociales (Reel / Post Oficial)",
            "Cartelera / Póster Físico para Pasillos del Centro",
            "Folleto Informativo / Flyer Impreso de Stand",
            "Banner Digital Promocional en Web / Portal",
            "Artículo promocional en boletín escolar",
            "Pitch / Vídeo Promocional del Prototipo Aeroespacial",
            "Merchandising y Ambientación de Stand de Venta",
            "Cuña Publicitaria de Audio / Emisión por Megafonía"
        ];
        if (camp.packageId === 'MK-SAT') {
            standardizedActions = [
                "Publicación Digital en Redes Sociales (Post / Reel)",
                "Banner Promocional Digital para Web / Plataforma",
                "Campaña de Mailing y Difusión Digital",
                "Teaser / Vídeo Corto de Lanzamiento"
            ];
        } else if (camp.packageId === 'MK-TRA') {
            standardizedActions = [
                "📰 Publicidad en Periódico Impreso (Órbita.)",
                "Diseño e Impresión de Póster de Pasillos",
                "Reparto de Flyers y Folletos Físicos",
                "Artículo promocional en tablón escolar",
                "Cartelería Física para Stand de Venta"
            ];
        } else if (camp.packageId === 'MK-HYB') {
            standardizedActions = [
                "📰 Publicidad en Periódico Impreso (Órbita.)",
                "[Online] Campaña en Redes Sociales",
                "[Online] Banner Promocional Digital",
                "[Físico] Póster Gran Formato para Pasillos",
                "[Físico] Flyers y Trípticos Informativos"
            ];
        } else if (camp.packageId === 'MK-SUP') {
            standardizedActions = [
                "📰 Publicidad en Periódico Impreso (Órbita.)",
                "Campaña Multiplataforma Integral",
                "Vídeo / Teaser Oficial de Apogeo",
                "Presentación promocional y artículo en boletín",
                "Merchandising Oficial y Stand Premium",
                "Emisión de Cuña de Audio por Megafonía",
                "Presentación en Directo y Pitch Escolar"
            ];
        }

        const actionsOpts = standardizedActions.map(act => `<option value="${this.escapeHTML(act)}">${this.escapeHTML(act)}</option>`).join('');
        const doc12Btn = ui.renderDocTemplateBtn ? ui.renderDocTemplateBtn('DOC_12_ACCION_MKT', '📄 Modelo Oficial de Acción Publicitaria') : '';

        const html = `
            <p class="text-xs text-slate-200 mb-3">Registrando acción <strong>#${used + 1} de ${total}</strong> del paquete <span class="text-mars-yellow font-bold">${this.escapeHTML(camp.packageName)}</span>.</p>
            <div class="mb-3">
                ${doc12Btn}
            </div>
            <div class="bg-mars-yellow/10 border border-mars-yellow/40 p-2.5 text-xs text-slate-200 mb-3 space-y-1">
                <p>ℹ️ <strong>Cómo se aprueba esta acción:</strong></p>
                <p>Primero la revisa y avala <strong>Dirección General (CEO)</strong>. Después, la aprueban directamente <strong>Lengua (LEN)</strong> o <strong>Liderazgo (LYE)</strong>.</p>
            </div>
            <div class="space-y-3">
                <div>
                    <label for="mkt-action-type" class="text-xs text-mars-cyan uppercase font-bold block mb-1">Acción Estandarizada del Paquete</label>
                    <select id="mkt-action-type" class="w-full min-h-[44px] bg-slate-900 border border-mars-cyan p-2.5 text-base sm:text-xs text-white outline-none focus:border-mars-cyan">
                        ${actionsOpts}
                    </select>
                    <p class="text-xs text-slate-400 font-sans mt-1">Si eliges «Órbita.», vuestro anuncio podrá salir en el periódico del proyecto usando 1 acción del pack (0 €v extra).</p>
                </div>
                <div>
                    <label for="mkt-drive-url" class="text-xs text-mars-cyan uppercase font-bold block mb-1">Enlace a Evidencia Oficial (Google Drive / Docs)</label>
                    ${(() => {
                        const dt = this.renderDriveTestBtnHtml ? this.renderDriveTestBtnHtml('mkt-drive-url', 'mkt-action-perm-check') : { btn: '', checkbox: '' };
                        return `
                        <div class="flex flex-col sm:flex-row gap-2">
                            <input type="url" id="mkt-drive-url" placeholder="https://docs.google.com/... o https://drive.google.com/..." onfocus="this.scrollIntoView({ behavior: 'smooth', block: 'center' })" class="flex-1 min-h-[44px] bg-slate-900 border border-mars-cyan p-2.5 text-base sm:text-xs text-white outline-none focus:border-mars-cyan font-mono" required>
                            ${dt.btn || ''}
                        </div>
                        <div class="mt-2">${dt.checkbox || ''}</div>`;
                    })()}
                </div>
            </div>
        `;
        const actions = `<button type="button" id="btn-submit-mkt-act" onclick="ui.confirmConsumeMktAction('${this.escapeJsArg(camp.id)}')" class="min-h-[44px] w-full sm:w-auto bg-mars-cyan text-black px-5 py-2.5 text-xs font-black uppercase hover:bg-white transition-all">Entregar Acción al CEO</button>`;
        this.showModal("Ejecutar Acción Publicitaria", html, actions);
    },

    async confirmConsumeMktAction(campId, skipConfirm = false) {
        if (!state.user) return;
        if (this.getEffectiveRole() !== 'MARKETING' && !state.user.admin) {
            return this.notify("Solo el Departamento de Marketing (o su Auxiliar vinculado) puede entregar acciones publicitarias.", "warning");
        }
        const elType = document.getElementById('mkt-action-type');
        const elUrl = document.getElementById('mkt-drive-url');
        if (!elType || !elUrl) return;

        const actionType = this.cleanInput(elType.value);
        if (!actionType) return this.notify("Debes seleccionar la acción estandarizada.", "warning");
        const urlCheck = this.validateStudentDriveUrl
            ? this.validateStudentDriveUrl(elUrl.value, elUrl, { required: true, label: 'la acción publicitaria' })
            : { valid: Boolean(this.cleanInput(elUrl.value)), url: this.cleanInput(elUrl.value) };
        if (!urlCheck.valid) return;
        if (this.requireDrivePermCheck && !this.requireDrivePermCheck('mkt-action-perm-check')) return;
        const url = urlCheck.url;

        const co = state.data.companies[state.user.coId];
        if (!co || !co.marketingCampaigns) return;

        const camp = co.marketingCampaigns.find(c => String(c.id) === String(campId));
        if (!camp) return;

        const currentUsed = (camp.executedActions || []).length;
        const totalAllowed = camp.totalActions || 3;
        if (currentUsed >= totalAllowed) return this.notify("Ya has agotado el cupo de acciones de este paquete.", "warning");
        const doSendMktAct = async () => {
            if (this.acquireActionLock && !this.acquireActionLock('mkt-act-' + campId, 1500)) return;
            return this._withModalSubmitBusy('btn-submit-mkt-act', async () => {

        const nowActTs = Date.now();
        const newAction = {
            id: 'ACT-' + nowActTs,
            title: actionType,
            desc: 'Acción oficial de marketing: ' + actionType,
            url: url,
            driveUrl: url,
            date: new Date().toLocaleDateString(),
            status: 'PENDIENTE_CEO',
            feedback: '',
            createdAt: nowActTs,
            updatedAt: nowActTs
        };

        let res = null;
        try {
            res = await state.executeAction('UPDATE_MARKETING', {
                campaignId: campId,
                actionItem: newAction
            });
        } catch(e) {
            console.warn("[ACTION] Error sincronizando entrega de acción publicitaria:", e);
        }
        if (!res || (!res.ok && !res.success)) {
            return this.notify("❌ " + (res?.error || res?.message || "No se pudo registrar la acción publicitaria en el servidor."), "error");
        }

        const coFresh = state.data.companies[state.user.coId] || co;
        const campFresh = (coFresh.marketingCampaigns || []).find(c => String(c.id) === String(campId));
        if (campFresh) {
            campFresh.executedActions = campFresh.executedActions || [];
            if (!campFresh.executedActions.some(a => String(a.id) === String(newAction.id))) {
                campFresh.executedActions.push(newAction);
            }
            campFresh.updatedAt = Math.max(Number(campFresh.updatedAt) || 0, nowActTs);
        }
        coFresh.updatedAt = Math.max(Number(coFresh.updatedAt) || 0, nowActTs);

        const effMktAct = this.getEffectiveRole(coFresh);
        const actorLabelMktAct = (state.user.role !== effMktAct) ? `${state.user.role} (${effMktAct})` : 'Marketing';
        ui.pushNotification(state.user.coId, 'CEO', `${actorLabelMktAct} ha presentado la acción "${actionType}" para su revisión y validación.`, 'info', { view: 'dashboard' });

        state.saveLocalOnly();
        this.closeModal();
        this.notify("✅ Acción publicitaria entregada al CEO para su validación.", "success");
        this.render();
            });
        };
        return this.runWithDriveAccessGate(url, elUrl, { label: 'la acción publicitaria', submitBtnId: 'btn-submit-mkt-act' }, () => {
            if (!skipConfirm && typeof this.confirmAction === 'function') {
                const leftAfter = Math.max(0, totalAllowed - currentUsed - 1);
                return this.confirmAction(
                    '📤 Confirmar entrega de acción',
                    `Acción: ${actionType} · Acciones que quedarán en este paquete: ${leftAfter} de ${totalAllowed}.\nPasará a revisión del CEO antes de llegar al profesorado.`,
                    doSendMktAct,
                    'Sí, Entregar al CEO'
                );
            }
            return doSendMktAct();
        });
    },

    async decideMktAction(campId, actId, approved, skipReadCheck = false) {
        if (approved) {
            const co = state.user?.coId ? state.data?.companies?.[state.user.coId] : null;
            const camp = (co?.marketingCampaigns || []).find(c => String(c.id) === String(campId));
            const act = (camp?.executedActions || []).find(a => String(a.id) === String(actId));
            const docUrl = String(act?.driveUrl || act?.url || '').trim();
            if (!skipReadCheck && typeof this.confirmDocOpenedBeforeAction === 'function') {
                return this.confirmDocOpenedBeforeAction(docUrl, () => this.decideMktAction(campId, actId, true, true), 'Sí, Aprobar Acción');
            }
            if (this.acquireActionLock && !this.acquireActionLock('decide-mkt-' + campId + '-' + actId, 1500)) return;
            await state.decideMktAction(campId, actId, true);
        } else {
            this.modalRejectMktAction(campId, actId);
        }
    },

    modalRejectMktAction(campId, actId) {
        if (!state.user) return;
        const reasons = (typeof CEO_RETURN_REASONS !== 'undefined' ? CEO_RETURN_REASONS : [
            { id: "ENLACE_INVALIDO", label: "Enlace a Google Drive inexistente o con formato incorrecto" },
            { id: "PERMISOS_BLOQUEADOS", label: "Documento sin permisos de acceso/lectura para el equipo docente" },
            { id: "PLANTILLA_INCORRECTA", label: "No se ha utilizado la plantilla oficial corporativa/curricular" },
            { id: "CHECKLIST_INCOMPLETO", label: "Faltan apartados obligatorios según la guía de la materia" },
            { id: "DISCREPANCIA_DATOS", label: "Discrepancia entre datos de la app y el documento adjunto" },
            { id: "REVISION_PENDIENTE", label: "Requiere subsanación técnica interna antes de elevar a evaluación" }
        ]);

        const opts = reasons.map(r => `<option value="${this.escapeHTML(r.label)}">${this.escapeHTML(r.label)}</option>`).join('');

        const html = `
            <div class="space-y-3 font-sans text-xs">
                <div class="bg-mars-magenta/10 border-l-4 border-mars-magenta p-3 rounded">
                    <p class="text-white font-bold mb-1">Devolución de Acción Publicitaria al Dpto. Marketing</p>
                    <p class="text-slate-300">Selecciona el motivo e indica el enlace al documento de Google Drive con las correcciones u observaciones.</p>
                </div>
                <div>
                    <label for="reject-mkt-reason-select" class="text-xs text-mars-magenta uppercase font-bold block mb-1">Motivo</label>
                    <select id="reject-mkt-reason-select" class="w-full min-h-[44px] bg-slate-900 border border-mars-magenta p-2.5 text-base sm:text-xs text-white outline-none focus:border-white">
                        ${opts}
                    </select>
                </div>
                <div>
                    <label for="reject-mkt-drive-url" class="text-xs text-mars-yellow uppercase font-bold block mb-1">Enlace a Google Drive con observaciones / correcciones (Obligatorio)</label>
                    ${(() => {
                        const dt = this.renderDriveTestBtnHtml ? this.renderDriveTestBtnHtml('reject-mkt-drive-url', 'reject-mkt-perm-check') : { btn: '', checkbox: '' };
                        return `
                        <div class="flex flex-col sm:flex-row gap-2">
                            <input type="url" id="reject-mkt-drive-url" placeholder="https://docs.google.com/... o https://drive.google.com/..." class="flex-1 min-h-[44px] bg-slate-900 border border-mars-yellow p-2.5 text-base sm:text-xs text-white font-mono outline-none focus:border-white" required>
                            ${dt.btn || ''}
                        </div>
                        <div class="mt-2">${dt.checkbox || ''}</div>`;
                    })()}
                    <p class="text-[11px] text-slate-400 mt-1 font-sans">Sin texto libre. Incluye las observaciones en tu Google Drive con acceso <strong>«Fomento centros de enseñanza (Lector)»</strong>.</p>
                </div>
            </div>
        `;
        const actions = `
            <button type="button" id="btn-reject-mkt-action" onclick="ui.confirmRejectMktAction('${this.escapeJsArg(campId)}', '${this.escapeJsArg(actId)}')" class="min-h-[44px] bg-mars-magenta text-white px-5 py-2 text-xs font-black uppercase hover:bg-white hover:text-black transition-all">Confirmar Devolución</button>
        `;
        this.showModal("Devolver Acción al Dpto. Marketing", html, actions);
    },

    async confirmRejectMktAction(campId, actId) {
        const sel = document.getElementById('reject-mkt-reason-select');
        const reason = sel ? this.cleanInput(sel.value) : 'Revisión requerida por CEO';
        const elUrl = document.getElementById('reject-mkt-drive-url');
        const urlCheck = this.validateStudentDriveUrl
            ? this.validateStudentDriveUrl(elUrl ? elUrl.value : '', elUrl, { required: true, label: 'observaciones en Docs' })
            : { valid: Boolean(elUrl && this.cleanInput(elUrl.value)), url: elUrl ? this.cleanInput(elUrl.value) : '' };
        if (!urlCheck.valid) return;
        if (this.requireDrivePermCheck && !this.requireDrivePermCheck('reject-mkt-perm-check')) return;
        return this.runWithDriveAccessGate(urlCheck.url, elUrl, { label: 'las observaciones en Docs', submitBtnId: 'btn-reject-mkt-action' }, async () => {
            if (this.acquireActionLock && !this.acquireActionLock('reject-mkt-' + campId + '-' + actId, 1500)) return;
            const ok = await state.decideMktAction(campId, actId, false, reason, urlCheck.url);
            if (ok) this.closeModal();
        });
    },

    modalResubmitMktAction(campId, actId) {
        if (!state.user) return;
        const co = state.data.companies[state.user.coId];
        if (!co || !Array.isArray(co.marketingCampaigns)) return;
        if (this.getEffectiveRole(co) !== 'MARKETING' && !state.user.admin) {
            return this.notify("Solo el Departamento de Marketing puede subsanar acciones publicitarias.", "warning");
        }
        const camp = co.marketingCampaigns.find(c => String(c.id) === String(campId));
        if (!camp || !Array.isArray(camp.executedActions)) return;
        const act = camp.executedActions.find(a => String(a.id) === String(actId));
        if (!act) return;

        const doc12Btn = ui.renderDocTemplateBtn ? ui.renderDocTemplateBtn('DOC_12_ACCION_MKT', '📄 Modelo Oficial de Acción Publicitaria') : '';
        const currentUrl = act.url || act.driveUrl || '';
        const safeModalActRetUrl = this.sanitizeDriveUrl(act.returnDriveUrl);
        const ceoCorrectionsBtn = safeModalActRetUrl ? `
            <div class="bg-red-950/40 border border-red-500/40 p-2.5 rounded mb-2">
                <p class="text-[11px] text-red-200 font-bold mb-1">Anotaciones del CEO en Google Drive:</p>
                <a href="${safeModalActRetUrl}" target="_blank" rel="noopener noreferrer" class="min-h-[44px] inline-flex items-center gap-1 text-xs text-mars-cyan hover:underline font-mono">${typeof marsIcon === 'function' ? marsIcon('file-text', 'w-4 h-4 shrink-0') : ''}<span>Abrir Correcciones del CEO en Google Drive ↗</span></a>
            </div>
        ` : '';

        const html = `
            <div class="space-y-3 font-sans text-xs">
                <div class="bg-mars-yellow/10 border-l-4 border-l-mars-yellow p-3">
                    <p class="text-white font-bold mb-1">Subsanación de Acción: ${this.escapeHTML(act.title)}</p>
                    <p class="text-slate-300">Motivo de devolución del CEO: <span class="text-mars-magenta font-bold">"${this.escapeHTML(act.feedback || 'Sin motivo especificado')}"</span></p>
                </div>
                ${ceoCorrectionsBtn}
                <div class="mb-2">
                    ${doc12Btn}
                </div>
                <div>
                    <label for="resubmit-mkt-drive-url" class="text-xs text-mars-cyan uppercase font-bold block mb-1">Nuevo enlace corregido de Google Drive</label>
                    ${(() => {
                        const dt = this.renderDriveTestBtnHtml ? this.renderDriveTestBtnHtml('resubmit-mkt-drive-url', 'resubmit-mkt-perm-check') : { btn: '', checkbox: '' };
                        return `
                        <div class="flex flex-col sm:flex-row gap-2">
                            <input type="url" id="resubmit-mkt-drive-url" value="${this.escapeHTML(currentUrl)}" placeholder="https://docs.google.com/..." onfocus="this.scrollIntoView({ behavior: 'smooth', block: 'center' })" class="flex-1 min-h-[44px] bg-slate-900 border border-mars-cyan p-2.5 text-base sm:text-xs text-white outline-none focus:border-white font-mono" required>
                            ${dt.btn || ''}
                        </div>
                        <div class="mt-2">${dt.checkbox || ''}</div>`;
                    })()}
                </div>
            </div>
        `;
        const actions = `
            <button type="button" id="btn-submit-mkt-resub" onclick="ui.confirmResubmitMktAction('${this.escapeJsArg(campId)}', '${this.escapeJsArg(actId)}')" class="min-h-[44px] w-full sm:w-auto bg-mars-yellow text-black px-5 py-2 text-xs font-black uppercase hover:bg-white transition-all">Reenviar al CEO</button>
        `;
        this.showModal("Subsanar y Reenviar Acción", html, actions);
    },

    async confirmResubmitMktAction(campId, actId) {
        if (!state.user) return;
        if (this.getEffectiveRole() !== 'MARKETING' && !state.user.admin) {
            return this.notify("Solo el Departamento de Marketing (o su Auxiliar vinculado) puede subsanar acciones publicitarias.", "warning");
        }
        const el = document.getElementById('resubmit-mkt-drive-url');
        if (!el) return;
        const urlCheck = this.validateStudentDriveUrl
            ? this.validateStudentDriveUrl(el.value, el, { required: true, label: 'la acción corregida' })
            : { valid: Boolean(this.cleanInput(el.value)), url: this.cleanInput(el.value) };
        if (!urlCheck.valid) return;
        if (this.requireDrivePermCheck && !this.requireDrivePermCheck('resubmit-mkt-perm-check')) return;
        return this.runWithDriveAccessGate(urlCheck.url, el, { label: 'la acción corregida', submitBtnId: 'btn-submit-mkt-resub' }, async () => {
            if (this.acquireActionLock && !this.acquireActionLock('resubmit-mkt-' + actId, 1500)) return;
            return this._withModalSubmitBusy('btn-submit-mkt-resub', async () => {
                const ok = await state.resubmitMktAction(campId, actId, urlCheck.url);
                if (ok) this.closeModal();
            });
        });
    },

    saveBrandIdentityText() {
        return this.submitBrandProposalToCEO();
    },

    saveCompanyLogoDrive() {
        return this.submitBrandProposalToCEO();
    },

    handleLogoUpload(e) {
        this.notify("Sube tu logotipo a Google Drive y preséntalo junto al Eslogan desde el botón «Enviar propuesta al CEO».", "info");
    },

    checkLogoDriveInputLive(inputEl) {
        const warnEl = document.getElementById('company-logo-live-warning');
        const prevEl = document.getElementById('company-logo-live-preview');
        const clearPrev = () => {
            if (!prevEl) return;
            prevEl.classList.add('hidden');
            prevEl.innerHTML = '';
        };
        if (!warnEl || !inputEl) return;
        const val = String(inputEl.value || '').trim();
        if (!val || /^\/?api\/media\//i.test(val)) {
            warnEl.classList.add('hidden');
            warnEl.textContent = '';
            clearPrev();
            return;
        }
        if (/docs\.google\.com\//i.test(val) || /drive\.google\.com\/drive\/(?:u\/\d+\/)?folders\//i.test(val)) {
            warnEl.textContent = '⚠️ Has pegado un Google Doc o una carpeta. El logo debe ser un archivo de imagen (.png, .jpg, .webp) en Drive con enlace tipo drive.google.com/file/d/...';
            warnEl.classList.remove('hidden');
            clearPrev();
            return;
        }
        const isDriveOk = typeof GOOGLE_DRIVE_REGEX !== 'undefined'
            ? GOOGLE_DRIVE_REGEX.test(val)
            : /^https:\/\/(drive|docs)\.google\.com\//i.test(val);
        if (!isDriveOk) {
            warnEl.textContent = '⚠️ El logo debe ser un enlace válido de archivo de imagen alojado en Google Drive (drive.google.com/file/d/...).';
            warnEl.classList.remove('hidden');
            clearPrev();
            return;
        }
        warnEl.classList.add('hidden');
        warnEl.textContent = '';
        if (prevEl && typeof document !== 'undefined') {
            const directSrc = this.getDirectDriveImageUrl ? this.getDirectDriveImageUrl(val) : val;
            prevEl.innerHTML = '';
            prevEl.className = 'mt-2 p-2.5 bg-slate-950 border border-slate-700 rounded flex items-center gap-3';
            const img = document.createElement('img');
            img.width = 48;
            img.height = 48;
            img.alt = 'Vista previa del logo';
            img.className = 'w-12 h-12 object-contain bg-white rounded border border-slate-600 p-0.5 shrink-0';
            const msg = document.createElement('span');
            msg.className = 'text-xs font-sans text-slate-300';
            msg.textContent = '⏳ Comprobando permisos y vista previa del logo...';
            img.onload = () => {
                prevEl.className = 'mt-2 p-2.5 bg-emerald-950/40 border border-emerald-500/60 rounded flex items-center gap-3';
                msg.className = 'text-xs font-sans text-emerald-200 font-bold';
                msg.textContent = '✅ Logo visible correctamente (permisos de Drive verificados).';
            };
            img.onerror = () => {
                img.style.display = 'none';
                prevEl.className = 'mt-2 p-2.5 bg-amber-950/60 border border-amber-500/70 rounded flex items-center gap-3';
                msg.className = 'text-xs font-sans text-amber-200';
                msg.textContent = '⚠️ Imagen bloqueada en Google Drive: abre Compartir ➔ Acceso general ➔ «Fomento centros de enseñanza (Lector)» antes de enviarla al CEO.';
            };
            img.src = directSrc;
            prevEl.appendChild(img);
            prevEl.appendChild(msg);
        }
    },

    async withdrawBrandProposalByMkt(skipConfirm = false) {
        if (!state.user) return;
        const co = state.data.companies[state.user.coId];
        if (!co || !co.brandApproval) return;
        if (this.getEffectiveRole(co) !== 'MARKETING' && !state.user.admin) {
            return this.notify("Solo el Departamento de Marketing puede retirar su propuesta de marca.", "warning");
        }
        if (co.brandApproval.status !== 'PENDIENTE_CEO') {
            return this.notify("Solo puedes retirar una propuesta antes de que el CEO la avale.", "info");
        }
        if (!skipConfirm && typeof this.confirmAction === 'function') {
            return this.confirmAction(
                '↩️ Retirar Propuesta de Marca',
                '¿Seguro que quieres retirar la propuesta de Eslogan/Logo de la bandeja del CEO para editarla?',
                () => this.withdrawBrandProposalByMkt(true),
                'Sí, Retirar para Editar',
                false
            );
        }
        if (this.acquireActionLock && !this.acquireActionLock('withdraw-brand-' + state.user.coId, 1500)) return;
        if (typeof state.executeAction !== 'function') {
            return this.notify("⚠️ Sincronización atómica no disponible.", "error");
        }
        const res = await state.executeAction('WITHDRAW_BRAND_PROPOSAL', { coId: state.user.coId });
        if (!res || !(res.success || res.ok)) {
            this.render();
            return this.notify(`⚠️ ${res?.error || 'No se pudo retirar la propuesta en el servidor.'}`, "error");
        }
        this.notify("✏️ Propuesta desbloqueada para edición.", "info");
        this.render();
    },

    async submitBrandProposalToCEO(skipConfirm = false, precheckedDrive = false) {
        if (!state.user) return;
        const co = state.data.companies[state.user.coId];
        if (!co) return auth.logout();
        if (this.getEffectiveRole(co) !== 'MARKETING' && !state.user.admin) {
            return this.notify("Solo el Departamento de Marketing (o su Auxiliar vinculado) puede presentar propuestas de marca.", "warning");
        }
        if (co.brandApproval && (co.brandApproval.status === 'PENDIENTE_CEO' || co.brandApproval.status === 'PENDIENTE')) {
            return this.notify("La propuesta ya se encuentra en revisión. Retírala primero si necesitas modificarla.", "warning");
        }

        const elDrive = document.getElementById('brand-slogan-drive-url');

        const sloganCheck = this.validateStudentDriveUrl
            ? this.validateStudentDriveUrl(elDrive ? elDrive.value : '', elDrive, { required: true, label: 'la propuesta de Eslogan y Logo' })
            : { valid: Boolean(elDrive && this.cleanInput(elDrive.value)), url: elDrive ? this.cleanInput(elDrive.value) : '' };
        if (!sloganCheck.valid) return;
        const driveUrl = sloganCheck.url;
        const logoUrl = '';
        const changeType = ['SLOGAN', 'LOGO', 'AMBOS'].includes(String(this.brandChangeType || '').toUpperCase())
            ? String(this.brandChangeType).toUpperCase()
            : ((co.slogan || co.logo) ? 'SLOGAN' : 'AMBOS');

        if (this.requireDrivePermCheck && !this.requireDrivePermCheck('brand-slogan-perm-check')) return;
        const changeTypeLabel = changeType === 'SLOGAN' ? 'Solo Eslogan' : (changeType === 'LOGO' ? 'Solo Logo' : 'Eslogan y Logo');
        if (!precheckedDrive) {
            return this.runWithDriveAccessGate(driveUrl, elDrive, { label: 'la propuesta de Eslogan y Logo', submitBtnId: 'btn-submit-brand' }, () => {
                if (!skipConfirm && typeof this.confirmAction === 'function') {
                    return this.confirmAction(
                        '🎨 Confirmar envío de marca',
                        `Tipo de propuesta: ${changeTypeLabel}.\nEl formulario quedará bloqueado mientras el CEO revisa la propuesta.`,
                        () => this.submitBrandProposalToCEO(true, true),
                        'Sí, Enviar al CEO'
                    );
                }
                return this.submitBrandProposalToCEO(true, true);
            });
        }
        if (!skipConfirm && typeof this.confirmAction === 'function') {
            return this.confirmAction(
                '🎨 Confirmar envío de marca',
                `Tipo de propuesta: ${changeTypeLabel}.\nEl formulario quedará bloqueado mientras el CEO revisa la propuesta.`,
                () => this.submitBrandProposalToCEO(true, true),
                'Sí, Enviar al CEO'
            );
        }
        if (this.acquireActionLock && !this.acquireActionLock('submit-brand-' + state.user.coId, 1500)) return;
        if (typeof state.executeAction !== 'function') {
            return this.notify("⚠️ Sincronización atómica no disponible.", "error");
        }
        return this._withModalSubmitBusy('btn-submit-brand', async () => {
        const res = await state.executeAction('SUBMIT_BRAND_PROPOSAL', {
            coId: state.user.coId,
            driveUrl,
            logoUrl,
            changeType
        });
        if (!res || !(res.success || res.ok)) {
            this.render();
            return this.notify(`⚠️ ${res?.error || 'No se pudo enviar la propuesta al servidor.'}`, "error");
        }
        if (!logoUrl && co.brandApproval && !/^\/?api\/media\//i.test(String(co.brandApproval.pendingLogo || co.logo || ''))) {
            co.brandApproval.pendingLogo = null;
            if (typeof state.saveLocalOnly === 'function') state.saveLocalOnly();
        }
        this._brandDraftUrl = null;
        this._brandDraftCoId = null;
        this._brandDraftPermChecked = false;
        this.render();
        this.notify("✅ Propuesta presentada al CEO exitosamente. En espera de su aval.", "success");
        });
    },

    async endorseBrandProposal(cid, skipReadCheck = false) {
        const targetCid = cid || state.user?.coId;
        const co = targetCid ? state.data.companies[targetCid] : null;
        if (!state.user || (this.getEffectiveRole(co) !== 'CEO' && !state.user.admin)) {
            return this.notify("Solo Dirección General (CEO) puede avalar esta propuesta.", "warning");
        }
        if (!co || !co.brandApproval) return;
        if (co.brandApproval.status !== 'PENDIENTE_CEO') {
            return this.notify("Esta propuesta de marca ya fue avalada o procesada.", "info");
        }
        const docUrl = String(co.brandApproval.driveUrl || '').trim();
        if (!skipReadCheck && typeof this.confirmDocOpenedBeforeAction === 'function') {
            return this.confirmDocOpenedBeforeAction(docUrl, () => this.endorseBrandProposal(cid, true), 'Sí, Avalar y Elevar');
        }
        if (this.acquireActionLock && !this.acquireActionLock('endorse-brand-' + targetCid, 1500)) return;
        if (typeof state.executeAction !== 'function') {
            return this.notify("⚠️ Sincronización atómica no disponible.", "error");
        }

        const res = await state.executeAction('ENDORSE_BRAND_PROPOSAL', { coId: targetCid });
        if (!res || !(res.success || res.ok)) {
            this.render();
            return this.notify(`⚠️ ${res?.error || 'No se pudo avalar la propuesta en el servidor.'}`, "error");
        }
        this.render();
        this.notify("✅ Propuesta de Slogan avalada y elevada a Coordinación Docente.", "success");
    },

    returnBrandProposalToMkt(cid) {
        const targetCid = cid || state.user?.coId;
        const co = targetCid ? state.data.companies[targetCid] : null;
        if (!state.user || (this.getEffectiveRole(co) !== 'CEO' && !state.user.admin)) {
            return this.notify("Solo Dirección General (CEO) puede devolver esta propuesta.", "warning");
        }
        if (!co || !co.brandApproval) return;

        const reasons = [
            { id: "SLOGAN_LONGITUD", label: "El slogan excede la longitud o impacto comercial recomendado" },
            { id: "DISCREPANCIA_VALORES", label: "No representa fielmente la misión o identidad de la startup" },
            { id: "DOC_11_INCOMPLETO", label: "El Modelo DOC_11 en Google Docs está incompleto o sin acceso «Fomento centros de enseñanza (Lector)»" },
            { id: "FALTA_JUSTIFICACION", label: "Falta justificación lingüística y de posicionamiento de mercado" },
            { id: "REVISION_INTERNA", label: "Marketing debe revisar la propuesta antes de elevarla al Claustro" }
        ];

        const optionsHtml = reasons.map(r => `<option value="${this.escapeHTML(r.label)}">${this.escapeHTML(r.label)}</option>`).join('');

        const dtRet = this.renderDriveTestBtnHtml ? this.renderDriveTestBtnHtml('ceo-brand-return-drive-url', 'ceo-brand-return-perm-check') : { btn: '', checkbox: '' };
        const html = `
            <div class="space-y-3 font-sans">
                <p class="text-xs text-slate-300 leading-relaxed">Selecciona el motivo para devolver la propuesta de Eslogan y Logo a Marketing (sin texto libre).</p>
                <div>
                    <label for="ceo-brand-return-reason" class="text-xs text-mars-yellow font-bold uppercase block mb-1">Motivo de devolución</label>
                    <select id="ceo-brand-return-reason" class="w-full min-h-[44px] bg-slate-900 border border-mars-yellow p-2.5 text-base sm:text-xs text-white outline-none focus:border-white">
                        ${optionsHtml}
                    </select>
                </div>
                <div>
                    <label for="ceo-brand-return-drive-url" class="text-xs text-mars-cyan font-bold uppercase block mb-1">Enlace a Google Drive con observaciones (Opcional)</label>
                    <div class="flex flex-col sm:flex-row gap-2">
                        <input type="url" id="ceo-brand-return-drive-url" placeholder="https://docs.google.com/document/d/..." class="flex-1 min-h-[44px] bg-slate-900 border border-mars-cyan/60 p-2.5 text-base sm:text-xs text-white font-mono outline-none focus:border-white">
                        ${dtRet.btn || ''}
                    </div>
                    <label class="mars-checkbox-label flex items-start gap-2.5 cursor-pointer p-2.5 bg-black/50 border border-slate-800 rounded min-h-[44px] mt-2">
                        <input type="checkbox" id="ceo-brand-return-perm-check" class="mars-touch-input">
                        <span class="mars-checkbox-visual mt-0.5"></span>
                        <span class="text-xs text-slate-200 font-sans">Si adjunto enlace, confirmo que en Google Drive he marcado <strong>«Fomento centros de enseñanza (Lector)»</strong>.</span>
                    </label>
                </div>
            </div>
        `;
        const actions = `<button type="button" id="btn-return-brand-proposal" onclick="ui.confirmReturnBrandProposalToMkt('${this.escapeJsArg(targetCid)}')" class="min-h-[44px] bg-red-700 text-white font-black px-5 py-2.5 text-xs uppercase hover:bg-white hover:text-red-700 transition-all border border-red-500">Confirmar Devolución</button>`;
        this.showModal("Supervisión CEO: Devolver Propuesta de Eslogan y Logo", html, actions);
    },

    async confirmReturnBrandProposalToMkt(cid) {
        const targetCid = cid || state.user?.coId;
        const co = targetCid ? state.data.companies[targetCid] : null;
        if (!state.user || (this.getEffectiveRole(co) !== 'CEO' && !state.user.admin)) return;
        if (!co || !co.brandApproval) return;
        const sel = document.getElementById('ceo-brand-return-reason');
        const feedback = sel ? sel.value : "Revisar propuesta en Google Docs.";
        const elUrl = document.getElementById('ceo-brand-return-drive-url');
        const urlCheck = this.validateStudentDriveUrl
            ? this.validateStudentDriveUrl(elUrl ? elUrl.value : '', elUrl, { required: false, label: 'observaciones en Docs' })
            : { valid: true, url: elUrl ? this.cleanInput(elUrl.value) : '' };
        if (!urlCheck.valid) return;
        const returnDriveUrl = urlCheck.url;
        if (returnDriveUrl && this.requireDrivePermCheck && !this.requireDrivePermCheck('ceo-brand-return-perm-check')) return;
        return this.runWithDriveAccessGate(returnDriveUrl, elUrl, { label: 'las observaciones en Docs', submitBtnId: 'btn-return-brand-proposal' }, async () => {
        if (this.acquireActionLock && !this.acquireActionLock('return-brand-' + targetCid, 1500)) return;
        if (typeof state.executeAction !== 'function') {
            return this.notify("⚠️ Sincronización atómica no disponible.", "error");
        }

        const res = await state.executeAction('RETURN_BRAND_PROPOSAL', {
            coId: targetCid,
            feedback,
            returnDriveUrl: returnDriveUrl || ''
        });
        if (!res || !(res.success || res.ok)) {
            this.render();
            return this.notify(`⚠️ ${res?.error || 'No se pudo devolver la propuesta en el servidor.'}`, "error");
        }
        this.closeModal();
        this.render();
        this.notify("Propuesta devuelta al Departamento de Marketing.", "info");
        });
    },

    _normalizePeerEvalRoleClient(role) {
        const up = String(role || '').trim().toUpperCase();
        if (up === 'OPERACIONES') return 'OPERACIONES_IA';
        return up;
    },

    _getPeerEvalRolesForCompanyClient(co, myRawRole) {
        const roles = ['CEO', 'TECNICO', 'FINANZAS', 'MARKETING', 'OPERACIONES_IA'];
        const hasAux = Boolean(
            co?.hasActiveAuxiliar === true
            || myRawRole === 'AUXILIAR'
            || (String(co?.auxRoleRequest?.status || '').toUpperCase() === 'APROBADO')
            || (String(co?.auxRoleRequest?.status || '').toUpperCase() !== 'INACTIVO' && co?.auxRoleDept && String(co.auxRoleDept).trim() !== '')
        );
        if (hasAux) roles.push('AUXILIAR');
        return roles;
    },

    _getPeerEvalDraft(coId, rawRole, phase) {
        const key = `${coId}:${rawRole}:${phase}`;
        if (!this._peerEvalDraft || this._peerEvalDraft.key !== key) {
            this._peerEvalDraft = { key, ratings: {}, mvpRole: '' };
        }
        return this._peerEvalDraft;
    },

    setPeerEvalScore(coId, phase, targetRole, score) {
        const myRawRole = this._normalizePeerEvalRoleClient(state.user?.role);
        if (!coId || !phase || !targetRole || !myRawRole) return;
        const numScore = Number(score);
        if (!Number.isInteger(numScore) || numScore < 0 || numScore > 3) return;
        if (targetRole === myRawRole && numScore === 0) return;
        const draft = this._getPeerEvalDraft(coId, myRawRole, phase);
        const prev = draft.ratings[targetRole] || { score: null, reasonCode: '' };
        const nextReason = (numScore === 1 || numScore === 2) ? (prev.reasonCode || '') : '';
        draft.ratings[targetRole] = { score: numScore, reasonCode: nextReason };
        if (numScore === 0 && draft.mvpRole === targetRole) {
            draft.mvpRole = '';
        }
        this.render();
    },

    setPeerEvalReason(coId, phase, targetRole, reasonCode) {
        const myRawRole = this._normalizePeerEvalRoleClient(state.user?.role);
        if (!coId || !phase || !targetRole || !myRawRole) return;
        const allowed = ['PUNTUALIDAD', 'CALIDAD', 'APOYO'];
        const clean = allowed.includes(String(reasonCode || '').toUpperCase()) ? String(reasonCode).toUpperCase() : '';
        const draft = this._getPeerEvalDraft(coId, myRawRole, phase);
        if (!draft.ratings[targetRole]) return;
        draft.ratings[targetRole].reasonCode = clean;
        this.render();
    },

    setPeerEvalMvp(coId, phase, mvpRole) {
        const myRawRole = this._normalizePeerEvalRoleClient(state.user?.role);
        if (!coId || !phase || !myRawRole) return;
        const normMvp = this._normalizePeerEvalRoleClient(mvpRole);
        const draft = this._getPeerEvalDraft(coId, myRawRole, phase);
        draft.mvpRole = (normMvp && normMvp !== myRawRole) ? normMvp : '';
        this.render();
    },

    submitStudentPeerEval(coId, phase) {
        if (!state.user || state.user.admin || state.user.isVip) return;
        const co = state.data?.companies?.[coId];
        if (!co) return;
        const myRawRole = this._normalizePeerEvalRoleClient(state.user.role);
        const activePhase = String(state.data?.config?.peerEvalPhase || 'OFF').trim().toUpperCase();
        if (!['I', 'II', 'III', 'IV'].includes(activePhase) || activePhase !== phase) {
            return this.notify('La coevaluación no está abierta para esta fase.', 'warning');
        }
        const scrollToPeerEl = (elId) => {
            const targetEl = typeof document !== 'undefined' ? document.getElementById(elId) : null;
            if (targetEl && typeof targetEl.scrollIntoView === 'function') {
                targetEl.scrollIntoView({ behavior: 'smooth', block: 'center' });
            }
        };
        const expectedRoles = this._getPeerEvalRolesForCompanyClient(co, myRawRole);
        const draft = this._getPeerEvalDraft(coId, myRawRole, phase);
        const ratingsPayload = {};
        for (const r of expectedRoles) {
            const entry = draft.ratings[r];
            if (!entry || entry.score === null || entry.score === undefined) {
                const label = this.getDeptDisplayName ? this.getDeptDisplayName(r) : r;
                scrollToPeerEl(`peer-role-card-${r}`);
                return this.notify(`Falta valorar el puesto: ${label}.`, 'warning');
            }
            const sc = Number(entry.score);
            if (r === myRawRole && sc === 0) {
                scrollToPeerEl(`peer-role-card-${r}`);
                return this.notify('Tu autoevaluación debe ser 🟢, 🟡 o 🔴.', 'warning');
            }
            if ((sc === 1 || sc === 2) && !['PUNTUALIDAD', 'CALIDAD', 'APOYO'].includes(String(entry.reasonCode || ''))) {
                const label = this.getDeptDisplayName ? this.getDeptDisplayName(r) : r;
                scrollToPeerEl(`peer-reason-${r}`);
                return this.notify(`Elige el motivo principal para ${label} (🟡/🔴).`, 'warning');
            }
            ratingsPayload[r] = {
                score: sc,
                reasonCode: (sc === 1 || sc === 2) ? entry.reasonCode : null
            };
        }
        const eligibleMvps = expectedRoles.filter(r => r !== myRawRole && Number(draft.ratings[r]?.score) > 0);
        if (eligibleMvps.length === 0) {
            return this.notify('Debe haber al menos un compañero activo (no vacante) para elegir ⭐ MVP.', 'warning');
        }
        if (!draft.mvpRole || !eligibleMvps.includes(draft.mvpRole)) {
            scrollToPeerEl('peer-eval-mvp-select');
            return this.notify('Selecciona al compañero ⭐ MVP de esta fase.', 'warning');
        }

        const doSend = async () => {
            if (this.acquireActionLock && !this.acquireActionLock(`peer-eval-${coId}-${phase}`, 2500)) return;
            const res = await state.submitPeerEvaluation(phase, ratingsPayload, draft.mvpRole);
            if (res && res.ok) {
                this._peerEvalDraft = null;
                this.notify(`✅ Coevaluación de Fase ${phase} enviada de forma confidencial.`, 'success');
                this.render();
            } else if (res && res.status === 409 && String(res.error || '').toLowerCase().includes('ya enviaste')) {
                this._peerEvalDraft = null;
                if (state.data?.companies?.[coId]) {
                    const prevSub = Array.isArray(state.data.companies[coId].myPeerEvalSubmittedPhases)
                        ? state.data.companies[coId].myPeerEvalSubmittedPhases
                        : [];
                    if (!prevSub.includes(phase)) {
                        state.data.companies[coId].myPeerEvalSubmittedPhases = [...prevSub, phase];
                    }
                }
                this.notify(`✅ Tu coevaluación de Fase ${phase} ya constaba enviada.`, 'info');
                if (typeof state.fetchFromCloud === 'function') {
                    state.fetchFromCloud(true).catch(() => {});
                }
                this.render();
            } else {
                this.notify(`❌ ${res?.error || 'No se pudo enviar la coevaluación.'}`, 'error');
                this.render();
            }
        };

        const mvpLabel = this.getDeptDisplayName ? this.getDeptDisplayName(draft.mvpRole) : draft.mvpRole;
        if (typeof this.confirmAction === 'function') {
            return this.confirmAction(
                `🚦 Enviar coevaluación · Fase ${phase}`,
                `Es 1 solo envío definitivo y 100 % confidencial (solo lo ve el profesorado).\n⭐ MVP elegido: ${mvpLabel}.\n¿Confirmas tu valoración?`,
                doSend,
                'Sí, Enviar definitivamente'
            );
        }
        return doSend();
    },

    renderStudentPeerEvalCard(co) {
        const coId = state.user?.coId || '';
        const myRawRole = this._normalizePeerEvalRoleClient(state.user?.role);
        const rawPhase = String(state.data?.config?.peerEvalPhase || 'OFF').trim().toUpperCase();
        const activePhase = ['I', 'II', 'III', 'IV'].includes(rawPhase) ? rawPhase : 'OFF';

        if (!co || !coId || !myRawRole || state.user?.admin || state.user?.isVip) {
            return `<div id="peer-eval-card" class="hidden"></div>`;
        }

        if (activePhase === 'OFF') {
            return `
            <div id="peer-eval-card" class="terminal-border bg-mars-card/80 p-4 border-l-4 border-l-slate-600">
                <div class="flex flex-wrap items-center justify-between gap-2">
                    <h3 class="text-sm font-orbitron font-bold text-slate-300 uppercase flex items-center gap-2">${typeof marsIcon === 'function' ? marsIcon('traffic-light', 'w-4 h-4 shrink-0') : ''}<span>Coevaluación de equipo</span></h3>
                    <span class="text-[11px] font-mono px-2 py-0.5 rounded bg-slate-900 border border-slate-700 text-slate-400">Cerrada</span>
                </div>
                <p class="text-xs text-slate-400 font-sans mt-1.5">Coordinación abrirá este cuestionario rápido (25 s · confidencial) al cerrar cada fase.</p>
            </div>`;
        }

        const submittedPhases = Array.isArray(co.myPeerEvalSubmittedPhases) ? co.myPeerEvalSubmittedPhases : [];
        if (submittedPhases.includes(activePhase)) {
            return `
            <div id="peer-eval-card" class="terminal-border bg-emerald-950/25 p-4 border-l-4 border-l-mars-green space-y-1.5">
                <div class="flex flex-wrap items-center justify-between gap-2">
                    <h3 class="text-sm font-orbitron font-bold text-mars-green uppercase flex items-center gap-1.5">${typeof marsIcon === 'function' ? marsIcon('check-circle', 'w-4 h-4 shrink-0') : ''}<span>Coevaluación Fase ${this.escapeHTML(activePhase)} enviada</span></h3>
                    <span class="text-[11px] font-mono px-2 py-0.5 rounded bg-emerald-950/60 border border-emerald-500/50 text-emerald-300">100 % Confidencial</span>
                </div>
                <p class="text-xs text-slate-200 font-sans">Gracias por completar tu valoración de equipo y autoevaluación. Por privacidad en pantalla compartida, tus respuestas no vuelven a mostrarse aquí; solo las consulta el profesorado.</p>
            </div>`;
        }

        const expectedRoles = this._getPeerEvalRolesForCompanyClient(co, myRawRole);
        const draft = this._getPeerEvalDraft(coId, myRawRole, activePhase);
        const roleMeta = {
            CEO: { icon: '👑', label: 'CEO (Dirección)' },
            TECNICO: { icon: '🛠️', label: 'Técnico (I+D)' },
            FINANZAS: { icon: '💰', label: 'Finanzas' },
            MARKETING: { icon: '📢', label: 'Marketing' },
            OPERACIONES_IA: { icon: '📦', label: 'Operaciones' },
            AUXILIAR: { icon: '🤝', label: '6.º Socio Auxiliar' }
        };
        const reasonOpts = [
            { code: 'PUNTUALIDAD', label: 'Plazos / puntualidad en entregas' },
            { code: 'CALIDAD', label: 'Calidad del trabajo entregado' },
            { code: 'APOYO', label: 'Colaboración y comunicación' }
        ];

        const safeCidJs = this.escapeJsArg(coId);
        const safePhJs = this.escapeJsArg(activePhase);

        let completedCount = 0;
        const rowsHtml = expectedRoles.map(role => {
            const meta = roleMeta[role] || { icon: '👤', label: role };
            const isSelf = (role === myRawRole);
            const cur = draft.ratings[role] || { score: null, reasonCode: '' };
            const sc = cur.score;
            const needsReason = (sc === 1 || sc === 2);
            const rowComplete = (sc !== null && sc !== undefined) && (!needsReason || Boolean(cur.reasonCode));
            if (rowComplete) completedCount++;
            const safeRoleJs = this.escapeJsArg(role);

            const btnCls = (val, activeCls) => (sc === val)
                ? `${activeCls} font-black shadow-sm`
                : 'bg-slate-900 border-slate-700 text-slate-300 hover:border-slate-500 hover:text-white';

            return `
            <div id="peer-role-card-${this.escapeAttr(role)}" class="bg-black/60 border ${rowComplete ? 'border-slate-700' : 'border-slate-800'} rounded-lg p-3 space-y-2.5">
                <div class="flex flex-wrap items-center justify-between gap-2">
                    <div class="flex items-center gap-2 min-w-0">
                        <span class="text-mars-cyan leading-none shrink-0">${typeof marsRoleIcon === 'function' ? marsRoleIcon(role, 'w-4 h-4') : meta.icon}</span>
                        <span class="text-xs font-bold text-white uppercase">${this.escapeHTML(meta.label)}</span>
                        ${isSelf ? `<span class="px-2 py-0.5 rounded text-[10px] font-mono font-bold bg-cyan-950/70 border border-mars-cyan/60 text-mars-cyan inline-flex items-center gap-1">${typeof marsIcon === 'function' ? marsIcon('user-check', 'w-3.5 h-3.5 shrink-0') : ''}<span>Tú (Autoevaluación)</span></span>` : ''}
                    </div>
                    ${rowComplete ? '<span class="text-[11px] font-mono text-mars-green font-bold">✓ Listo</span>' : '<span class="text-[11px] font-mono text-amber-300">Pendiente</span>'}
                </div>

                <div class="grid grid-cols-3 ${isSelf ? '' : 'sm:grid-cols-4'} gap-1.5">
                    <button type="button" onclick="ui.setPeerEvalScore('${safeCidJs}', '${safePhJs}', '${safeRoleJs}', 3)" class="min-h-[44px] min-w-0 px-1.5 sm:px-2 py-1.5 rounded border text-xs transition-all inline-flex items-center justify-center gap-1.5 ${btnCls(3, 'bg-emerald-950/80 border-emerald-400 text-emerald-200')}">
                        ${typeof marsDot === 'function' ? marsDot('green') : ''}<span>Cumple</span>
                    </button>
                    <button type="button" onclick="ui.setPeerEvalScore('${safeCidJs}', '${safePhJs}', '${safeRoleJs}', 2)" class="min-h-[44px] min-w-0 px-1.5 sm:px-2 py-1.5 rounded border text-xs transition-all inline-flex items-center justify-center gap-1.5 ${btnCls(2, 'bg-amber-950/80 border-amber-400 text-amber-200')}">
                        ${typeof marsDot === 'function' ? marsDot('yellow') : ''}<span>Irregular</span>
                    </button>
                    <button type="button" onclick="ui.setPeerEvalScore('${safeCidJs}', '${safePhJs}', '${safeRoleJs}', 1)" class="min-h-[44px] min-w-0 px-1.5 sm:px-2 py-1.5 rounded border text-xs transition-all inline-flex items-center justify-center gap-1.5 ${btnCls(1, 'bg-red-950/80 border-red-400 text-red-200')}">
                        ${typeof marsDot === 'function' ? marsDot('red') : ''}<span>No aporta</span>
                    </button>
                    ${!isSelf ? `
                    <button type="button" onclick="ui.setPeerEvalScore('${safeCidJs}', '${safePhJs}', '${safeRoleJs}', 0)" class="col-span-full sm:col-span-1 min-h-[44px] min-w-0 px-1.5 sm:px-2 py-1.5 rounded border text-[11px] transition-all inline-flex items-center justify-center gap-1.5 ${btnCls(0, 'bg-slate-800 border-slate-400 text-white')}">
                        ${typeof marsDot === 'function' ? marsDot('slate') : ''}<span>Vacante</span>
                    </button>` : ''}
                </div>

                ${needsReason ? `
                <div class="pt-1">
                    <label for="peer-reason-${this.escapeAttr(role)}" class="block text-[11px] font-bold text-amber-300 mb-1">Motivo principal (obligatorio para Irregular / No aporta):</label>
                    <select id="peer-reason-${this.escapeAttr(role)}" onchange="ui.setPeerEvalReason('${safeCidJs}', '${safePhJs}', '${safeRoleJs}', this.value)" class="w-full min-h-[44px] bg-slate-900 border ${cur.reasonCode ? 'border-mars-cyan' : 'border-amber-400'} rounded px-3 py-2 text-base sm:text-xs text-white outline-none">
                        <option value="">-- Selecciona un motivo --</option>
                        ${reasonOpts.map(opt => `<option value="${opt.code}" ${cur.reasonCode === opt.code ? 'selected' : ''}>${this.escapeHTML(opt.label)}</option>`).join('')}
                    </select>
                </div>` : ''}
            </div>`;
        }).join('');

        const eligibleMvps = expectedRoles.filter(r => r !== myRawRole && Number(draft.ratings[r]?.score ?? 3) > 0);
        const mvpValid = Boolean(draft.mvpRole && eligibleMvps.includes(draft.mvpRole));
        const allReady = (completedCount === expectedRoles.length && mvpValid);

        return `
        <div id="peer-eval-card" class="terminal-border bg-mars-card p-4 sm:p-5 border-t-4 border-t-mars-cyan space-y-4">
            <div class="flex flex-wrap items-start justify-between gap-2 border-b border-mars-border pb-3">
                <div class="space-y-1">
                    <h3 class="font-orbitron text-mars-cyan text-sm sm:text-base font-bold uppercase tracking-wide flex items-center gap-2">${typeof marsIcon === 'function' ? marsIcon('traffic-light', 'w-4 h-4 shrink-0') : ''}<span>Coevaluación de equipo · Fase ${this.escapeHTML(activePhase)}</span></h3>
                    <p class="text-xs text-slate-200 font-sans">Valora con semáforo a cada puesto y haz tu autoevaluación. <strong>100 % confidencial:</strong> solo el profesorado ve tus respuestas. Sin texto libre.</p>
                </div>
                <span class="px-2.5 py-1 rounded text-[11px] font-mono font-bold bg-slate-900 border border-slate-700 text-slate-200 shrink-0">${completedCount}/${expectedRoles.length} puestos</span>
            </div>

            <div class="space-y-2.5">
                ${rowsHtml}
            </div>

            <div class="bg-slate-950/80 border ${mvpValid ? 'border-mars-yellow/70' : 'border-slate-700'} rounded-lg p-3.5 space-y-2">
                <label for="peer-eval-mvp-select" class="text-xs font-orbitron font-bold text-mars-yellow uppercase flex items-center gap-1.5">${typeof marsIcon === 'function' ? marsIcon('star', 'w-4 h-4 shrink-0') : ''}<span>MVP de la Fase ${this.escapeHTML(activePhase)} (obligatorio)</span></label>
                <p class="text-[11px] text-slate-300 font-sans">¿Qué compañero ha tirado más del equipo en esta fase? (No puedes votarte a ti mismo ni a un puesto vacante).</p>
                <select id="peer-eval-mvp-select" onchange="ui.setPeerEvalMvp('${safeCidJs}', '${safePhJs}', this.value)" class="w-full min-h-[44px] bg-slate-900 border ${mvpValid ? 'border-mars-yellow' : 'border-slate-600'} rounded px-3 py-2 text-base sm:text-xs text-white outline-none">
                    <option value="">-- Elige al compañero MVP --</option>
                    ${eligibleMvps.map(r => {
                        const meta = roleMeta[r] || { icon: '👤', label: r };
                        return `<option value="${this.escapeAttr(r)}" ${draft.mvpRole === r ? 'selected' : ''}>${meta.icon} ${this.escapeHTML(meta.label)}</option>`;
                    }).join('')}
                </select>
            </div>

            <div class="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 pt-1">
                <span class="text-[11px] text-slate-400 font-sans inline-flex items-center gap-1">${typeof marsIcon === 'function' ? marsIcon('lock', 'w-3.5 h-3.5 shrink-0') : ''}<span>1 solo envío definitivo · orientativo para tutoría.</span></span>
                <button type="button" onclick="ui.submitStudentPeerEval('${safeCidJs}', '${safePhJs}')" class="min-h-[44px] px-5 py-2.5 rounded-lg text-xs font-black uppercase tracking-wide transition-colors inline-flex items-center justify-center gap-1.5 ${allReady ? 'bg-mars-cyan text-black hover:bg-white' : 'bg-slate-800 border border-slate-600 text-slate-300 hover:border-mars-cyan'}">
                    ${typeof marsIcon === 'function' ? marsIcon('upload', 'w-4 h-4 shrink-0') : ''}<span>Enviar coevaluación Fase ${this.escapeHTML(activePhase)}</span>
                </button>
            </div>
        </div>`;
    }
});
