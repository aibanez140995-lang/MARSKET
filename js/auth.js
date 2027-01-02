// js/auth.js
// --- MÓDULO DE AUTENTICACIÓN ZERO-TRUST Y AISLAMIENTO DE ÁMBITO GLOBAL (v1.1.24) ---

const auth = (function() {
    const MASTER_SALT = "MARSKET_VAULT_MISSION_2026";
    const MASTER_TEACHER_HASH = "8d3e69f8c6b7588cf32d2ea7cfc2a2977468f7000e84b8d7ebf279ee606992d9";
    const MASTER_TEACHER_DIGEST = "dfd744e45238558921c2450aa8252224a6fae2049f395980a713e36a053045bc";
    const MASTER_TEACHER_DIGESTS = [MASTER_TEACHER_HASH, MASTER_TEACHER_DIGEST];
    const AUTH_PROOF_SALT = "MARSKET_v1019_SESSION_PROOF_SALT";

    let _lastLogoTap = 0;
    let _verifiedCoId = null;
    let _serverCompanyMeta = null;
    let _internalExecutionGuard = false;
    let _lastNavSignature = null;

    async function _generateAuthProof(role, coId, exp, credential) {
        const payload = `${role || ''}|${coId || ''}|${exp || 0}|${credential || ''}|${AUTH_PROOF_SALT}`;
        if (typeof crypto !== 'undefined' && crypto.subtle) {
            const buffer = new TextEncoder().encode(payload);
            const hashBuffer = await crypto.subtle.digest('SHA-256', buffer);
            return Array.from(new Uint8Array(hashBuffer)).map(b => b.toString(16).padStart(2, '0')).join('');
        }
        let h = 0;
        for (let i = 0; i < payload.length; i++) {
            h = ((h << 5) - h) + payload.charCodeAt(i);
            h |= 0;
        }
        return 'proof_' + Math.abs(h).toString(16);
    }

    async function _doCompleteLogin(userObj, entityName, roleName, verifiedCredential, serverToken = null, serverStamp = null) {
        if (typeof state !== 'undefined' && typeof state.cancelPendingSyncQueues === 'function') {
            state.cancelPendingSyncQueues();
        }
        // G4a: Solución transitoria de sesión. Expira a las 8 horas.
        const exp = Date.now() + (8 * 60 * 60 * 1000);
        const isTeacher = !!userObj.admin;
        const isStockGuest = !!userObj.isStockGuest;

        let authStamp = 0;
        let pinStamp = 0;
        let authToken = serverToken || '';

        if (isTeacher) {
            const t = state.data?.config?.teachers?.[userObj.role];
            pinStamp = (serverStamp !== null && serverStamp !== undefined)
                ? (Number(serverStamp) || 0)
                : (t?.pinUpdatedAt || 0);
        } else if (isStockGuest) {
            authStamp = Number(serverStamp) || 0;
        } else {
            const co = state.data?.companies?.[userObj.coId];
            authStamp = (serverStamp !== null && serverStamp !== undefined)
                ? (Number(serverStamp) || 0)
                : (co?.authUpdatedAt || 0);
        }

        if (!authToken && !isStockGuest && typeof state.encodeSecret === 'function') {
            authToken = isTeacher
                ? state.encodeSecret(`T|${userObj.role}|${pinStamp}`)
                : state.encodeSecret(`S|${userObj.coId}|${userObj.role}|${authStamp}`);
        }

        const credential = verifiedCredential || (isTeacher
            ? (state.data?.config?.teachers?.[userObj.role]?.pin || '')
            : (isStockGuest ? '' : (state.getRolePin(state.data?.companies?.[userObj.coId], userObj.role) || '')));

        const authProof = await _generateAuthProof(userObj.role, userObj.coId, exp, credential);

        const sessionPayload = {
            admin: isTeacher,
            isVip: !!userObj.isVip,
            isStockGuest,
            ...(isStockGuest ? {
                guestId: String(userObj.guestId || ''),
                guestCode: String(userObj.guestCode || ''),
                guestAlias: String(userObj.guestAlias || '')
            } : {}),
            role: userObj.role,
            coId: isStockGuest ? null : userObj.coId,
            exp,
            authStamp,
            pinStamp,
            authProof,
            authToken
        };

        state.user = Object.freeze(sessionPayload);
        state.currentUser = state.user;
        state.pin = '';
        if (typeof ui !== 'undefined') {
            ui._peerEvalDraft = null;
            ui._peerEvalReportCache = null;
            ui._peerEvalReportLoading = null;
            ui._peerEvalReportError = null;
            ui._adminPeerEvalPhase = null;
            ui._stockOverviewCache = null;
            ui._stockOverviewLoading = false;
            ui._stockOverviewError = null;
            ui._stockOrderDraft = null;
            ui._stockAdminScope = null;
            ui._stockGuestsList = null;
            ui._stockGuestsLoading = false;
            ui._stockGuestLastCreated = null;
            ui._forceShowStockWelcome = false;
            ui.stockSubTab = 'market';
            ui.stockClassFilter = 'ALL';
            ui.stockSortBy = 'change';
            ui.stockRankTab = isStockGuest ? 'faculty' : 'class';
        }

        // Guardar exclusivamente en sessionStorage, no en localStorage
        try {
            sessionStorage.setItem(state.sessionKey, JSON.stringify(sessionPayload));
            if (authToken) {
                sessionStorage.setItem('marsket_token', authToken);
            }
        } catch (e) {}
        try {
            localStorage.removeItem(state.sessionKey);
        } catch (e) {}

        // Rehidratar estado completo autenticado para Coordinación (desbloquea borrador interno Fase V), lector VIP (solo noticias)
        // o alumnos cuya empresa aún no estuviera descargada localmente (p. ej. tras microcorte de Wi-Fi en el login)
        if ((userObj.isVip || userObj.isStockGuest) && typeof state.fetchFromCloud === 'function') {
            state.data = state.migrate(JSON.parse(JSON.stringify(DEFAULT_STATE)));
            state.lastETag = null;
            await state.fetchFromCloud(true).catch(() => {});
        } else if (isTeacher) {
            state.data = state.migrate(JSON.parse(JSON.stringify(DEFAULT_STATE)));
            state.lastETag = null;
            try { localStorage.removeItem('marsket_unsynced_dirty'); } catch (e) {}
            if (typeof state.fetchFromCloud === 'function') {
                await state.fetchFromCloud(true).catch(e => console.warn("[AUTH] Error hidratando estado docente:", e));
            }
            if (userObj.role && userObj.role.startsWith('COORD') && typeof state.fetchAdminCredentials === 'function') {
                await state.fetchAdminCredentials().catch(e => console.warn("[AUTH] Error hidratando credenciales:", e));
            }
        } else if (!isTeacher && userObj.coId && typeof state.fetchFromCloud === 'function') {
            if (typeof ui !== 'undefined') ui._suppressAutoModalsDuringLogin = true;
            // PC compartido: reiniciar siempre state.data en RAM antes de hidratar para impedir que mergeData mezcle startups/secretos de una sesión docente o rival previa
            const fallbackOwnCoSnap = (state.data?.companies?.[userObj.coId] && typeof state.sanitizeForLocalStorage === 'function')
                ? state.sanitizeForLocalStorage({ companies: { [userObj.coId]: state.data.companies[userObj.coId] } })?.companies?.[userObj.coId] || null
                : null;
            state.data = state.migrate(JSON.parse(JSON.stringify(DEFAULT_STATE)));
            state.lastETag = null;
            state.lastCompanyETag = null;
            await Promise.race([
                state.fetchFromCloud(true).catch(() => {}),
                new Promise(r => setTimeout(r, 15000))
            ]);
            if (!state.data?.companies?.[userObj.coId] && fallbackOwnCoSnap) {
                state.data.companies[userObj.coId] = fallbackOwnCoSnap;
            }
        }

        if (typeof ui.playLoginAnimation === 'function') {
            ui.playLoginAnimation(roleName);
        }
        try {
            if (typeof ui !== 'undefined' && typeof ui.playWelcomeIntro === 'function') {
                ui.playWelcomeIntro({
                    title: entityName || 'MARS-KET 3.0',
                    roleLabel: roleName || ''
                });
            }
        } catch (_e) {}

        if (!userObj.isVip && !userObj.isStockGuest) {
            telemetry.startSession(entityName, roleName);
        }

        // Transición sin CLS (login -> app)
        setTimeout(() => {
            const loginScreen = document.getElementById('login-screen');
            if (typeof ui !== 'undefined' && typeof ui.setHUDVisibility === 'function') {
                ui.setHUDVisibility(true);
            }
            authInstance.buildNav(userObj.admin);

            // Entrada directa a la ventana prioritaria del rol
            if (userObj.isStockGuest) {
                ui.current = 'stock';
                ui.currentSubView = null;
                ui.stockSubTab = 'market';
                ui.stockRankTab = 'faculty';
            } else if (userObj.isVip) {
                ui.current = 'news';
                ui.currentSubView = null;
            } else if (userObj.admin) {
                const isCoordLogin = Boolean(userObj.isCoordinator || (userObj.role && String(userObj.role).startsWith('COORD')));
                ui.adminMode = 'aula';
                ui.adminTab = isCoordLogin ? 'home' : 'eval';
                if (isCoordLogin && !ui.coordEvalView) ui.coordEvalView = 'ACTA';
                ui.evalSelectedCo = '';
                ui.evalSelectedCriterion = 'ALL';
                ui.coordMobileDrawerOpen = false;
                ui.current = 'admin';
            } else {
                const landingByRole = {
                    'TECNICO': 'engineering',
                    'FINANZAS': 'finance',
                    'OPERACIONES_IA': 'cart',
                    'OPERACIONES': 'cart',
                    'CEO': 'dashboard',
                    'MARKETING': 'brand'
                };
                const coLogin = state.data?.companies?.[userObj.coId];
                const auxDept = coLogin?.auxRoleDept;
                const effLoginRole = (userObj.role === 'AUXILIAR' && auxDept) ? auxDept : userObj.role;
                if (userObj.role === 'AUXILIAR' && !auxDept) {
                    ui.roleDeliverablesScope = 'ALL';
                }
                ui.current = 'home';
                ui.engineeringSubTab = (typeof ui.getDefaultEngineeringSubTab === 'function')
                    ? ui.getDefaultEngineeringSubTab(coLogin)
                    : 'tech_workshop';
                ui.ordersDeptFilter = (effLoginRole === 'TECNICO') ? 'TECNICO' : 'ALL';
                ui.currentSubView = null;
            }

            ui.render();

            if (loginScreen) {
                loginScreen.style.opacity = '0';
                setTimeout(() => {
                    loginScreen.style.display = 'none';
                    loginScreen.classList.add('hidden');
                    if (typeof ui !== 'undefined') ui._suppressAutoModalsDuringLogin = false;
                    if (!userObj.isVip && !userObj.isStockGuest && typeof ui.showWelcomeModal === 'function') ui.showWelcomeModal();
                }, 200);
            } else {
                if (typeof ui !== 'undefined') ui._suppressAutoModalsDuringLogin = false;
                if (!userObj.isVip && !userObj.isStockGuest && typeof ui.showWelcomeModal === 'function') ui.showWelcomeModal();
            }
        }, 120);
    }

    const authInstance = {
        get verifiedCoId() {
            return _verifiedCoId;
        },
        set verifiedCoId(val) {
            _verifiedCoId = val;
        },

        generateAuthProof: _generateAuthProof,

        handleLogoTrigger(event) {
            const now = Date.now();
            if (now - _lastLogoTap <= 550) {
                _lastLogoTap = 0;
                this.openTeacherGatewayModal();
            } else {
                _lastLogoTap = now;
                const img = event?.currentTarget;
                if (img && img.classList) {
                    img.classList.add('scale-105');
                    setTimeout(() => img.classList.remove('scale-105'), 250);
                }
            }
        },

        openTeacherGatewayModal() {
            if (typeof ui === 'undefined' || typeof ui.showModal !== 'function') return;
            const body = `
                <div class="space-y-3 font-mono text-xs">
                    <div class="bg-slate-950 border border-mars-cyan/60 p-3 text-slate-200">
                        <p class="text-mars-cyan font-orbitron font-black uppercase text-xs mb-1">TERMINAL DE ACCESO RESTRINGIDO // NIVEL AEE</p>
                        <p class="text-xs text-slate-300 leading-relaxed">Introduzca el código de autorización de misión para desbloquear la consola del Claustro Docente.</p>
                    </div>
                    <div>
                        <label for="teacher-master-code-input" class="text-xs text-mars-yellow font-bold uppercase block mb-1.5">CÓDIGO DE AUTORIZACIÓN DE MISIÓN</label>
                        <input type="password" id="teacher-master-code-input" autocomplete="off" placeholder="••••••••" onkeydown="if(event.key==='Enter') auth.verifyMasterCode()" class="w-full bg-black border-2 border-mars-cyan p-3 text-base sm:text-sm text-mars-cyan font-mono tracking-widest outline-none focus:shadow-neon-cyan min-h-[44px]">
                    </div>
                </div>
            `;
            const actions = `<button type="button" onclick="auth.verifyMasterCode()" class="bg-mars-cyan text-black font-black px-5 py-2.5 text-xs uppercase tracking-widest hover:bg-white transition-all min-h-[44px]">[ VERIFICAR AUTORIZACIÓN ]</button>`;
            ui.showModal("CÓDIGO DE AUTORIZACIÓN DE MISIÓN", body, actions);
        },

        async verifyMasterCode(rawOverride) {
            const inputEl = document.getElementById('teacher-master-code-input');
            const inputCode = typeof rawOverride === 'string'
                ? rawOverride.trim()
                : (inputEl ? ui.cleanInput(inputEl.value) : '');
            if (!inputCode) {
                if (inputEl) ui.highlightInvalidField('', inputEl);
                return ui.notify("❌ CÓDIGO DE AUTORIZACIÓN REQUERIDO.", "error");
            }

            // 1. Verificación centralizada en servidor CDMON (Zero-Trust, sin exponer literales en cliente)
            try {
                const res = await fetch('/api/state', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({ action: 'verify_teacher_master', code: inputCode })
                });
                if (res.ok) {
                    const json = await res.json();
                    if (json.verified) {
                        ui.closeModal();
                        this.activateTeacherLogin();
                        return true;
                    }
                } else if (res.status === 403) {
                    if (inputEl) ui.highlightInvalidField(inputCode, inputEl);
                    ui.notify("❌ AUTORIZACIÓN DENEGADA // CREDENCIAL DE MISIÓN NO VÁLIDA.", "error");
                    return false;
                } else if (res.status === 429) {
                    ui.notify("⏳ Demasiados intentos fallidos. Espera 5 minutos e inténtalo de nuevo.", "warning");
                    return false;
                }
            } catch (e) {}

            // 2. Fallback criptográfico local Web Crypto solo si el servidor no responde
            if (typeof crypto !== 'undefined' && crypto.subtle) {
                try {
                    const buffer = new TextEncoder().encode(inputCode + MASTER_SALT);
                    const hashBuffer = await crypto.subtle.digest('SHA-256', buffer);
                    const hashHex = Array.from(new Uint8Array(hashBuffer)).map(b => b.toString(16).padStart(2, '0')).join('');

                    if (MASTER_TEACHER_DIGESTS.includes(hashHex)) {
                        ui.closeModal();
                        this.activateTeacherLogin();
                        return true;
                    }
                } catch (e) {}
            }

            if (inputEl) {
                ui.highlightInvalidField(inputCode, inputEl);
            }
            ui.notify("❌ AUTORIZACIÓN DENEGADA // CREDENCIAL DE MISIÓN NO VÁLIDA.", "error");
            return false;
        },

        async validateCompanyCode() {
            const input = document.getElementById('login-company-code');
            if (!input) return;
            const cleanVal = typeof ui !== 'undefined' && ui.cleanInput ? ui.cleanInput(input.value) : input.value.trim();
            const code = cleanVal.replace(/\s+/g, '').toUpperCase();
            if (!code) return ui.notify("Introduce el Código de Acceso de tu Startup (ej: AST-1010).", "warning");

            // 1. Validación centralizada en servidor (Zero-Trust; VIP-0000 directo)
            let matchedCoId = null;
            let networkFailed = false;
            let rateLimited = false;
            if (code === 'VIP-0000') {
                matchedCoId = 'vip_reader';
                _serverCompanyMeta = { hasAux: false, isVip: true, name: 'Lector Invitado · Órbita.' };
            }

            if (!matchedCoId) {
                for (let attempt = 0; attempt < 2 && !matchedCoId; attempt++) {
                    networkFailed = false;
                    try {
                        const res = await fetch('/api/state', {
                            method: 'POST',
                            headers: { 'Content-Type': 'application/json' },
                            body: JSON.stringify({ action: 'validate_company_code', code })
                        });
                        if (res.ok) {
                            const data = await res.json();
                            if (data && data.matchedCoId) {
                                matchedCoId = data.matchedCoId;
                                _serverCompanyMeta = data.companyMeta;
                            }
                            break;
                        } else if (res.status === 429) {
                            rateLimited = true;
                            break;
                        } else if (res.status === 404 || res.status === 400 || res.status === 401 || res.status === 403) {
                            break;
                        } else {
                            networkFailed = true;
                        }
                    } catch(e) {
                        networkFailed = true;
                    }
                    if (networkFailed && attempt === 0) {
                        await new Promise(r => setTimeout(r, 600));
                    }
                }
            }

            // 2. Fallback local únicamente si hubo fallo de red
            if (!matchedCoId && networkFailed) {
                for (let cid in state.data.companies) {
                    const co = state.data.companies[cid];
                    if (state.getCompanyCode(co).toUpperCase() === code) {
                        matchedCoId = cid;
                        break;
                    }
                }
            }

            if (rateLimited) {
                return ui.notify("⏳ Demasiados intentos fallidos. Espera 5 minutos e inténtalo de nuevo.", "warning");
            }

            if (!matchedCoId) {
                if (typeof ui !== 'undefined' && ui.highlightInvalidField) {
                    ui.highlightInvalidField(input.value, input);
                }
                if (networkFailed) {
                    return ui.notify("⚠️ No se pudo conectar con el servidor para validar el código. Revisa tu conexión e inténtalo de nuevo.", "warning");
                }
                return ui.notify("❌ Código de Empresa no reconocido. Comprueba el código de tu tarjeta de clase o pídeselo a Coordinación.", "error");
            }

            _verifiedCoId = matchedCoId;
            state.pin = '';
            ui.render();
        },

        activateTeacherLogin() {
            _verifiedCoId = 'admin';
            state.pin = '';
            ui.render();
        },

        resetCompanyStep() {
            _verifiedCoId = null;
            _serverCompanyMeta = null;
            state.pin = '';
            ui.render();
        },

        updateRoleOptions() {
            const roleSelect = document.getElementById('login-role');
            if (!roleSelect || !_verifiedCoId) return;

            if (_verifiedCoId === 'admin') {
                const teachers = state.data.config?.teachers || {};
                roleSelect.innerHTML = `<option value="" disabled selected>[ 1. Elige tu perfil docente ]</option>` + Object.keys(teachers).map(k => `<option value="${ui.escapeHTML(k)}">${ui.escapeHTML(teachers[k].name)}</option>`).join('');
            } else if (_verifiedCoId === 'vip_reader') {
                roleSelect.innerHTML = `<option value="VIP_READER" selected>📰 Lector Invitado · Órbita.</option>`;
            } else if (String(_verifiedCoId).startsWith('stock_guest:')) {
                const gAlias = _serverCompanyMeta?.guestAlias || _serverCompanyMeta?.guestCode || 'Invitado';
                roleSelect.innerHTML = `<option value="STOCK_GUEST" selected>💼 Invitado Bolsa · ${ui.escapeHTML(gAlias)}</option>`;
            } else {
                const co = state.data.companies[_verifiedCoId];
                const hasAux = !!(state.getRolePin(co, 'AUXILIAR') || co?.auxRoleDept || co?.auxRoleRequest?.status === 'APROBADO' || (_serverCompanyMeta && _serverCompanyMeta.hasAux));
                let html = `
                    <option value="" disabled selected>[ Selecciona tu puesto en el equipo ]</option>
                    <option value="CEO">Dirección General (CEO)</option>
                    <option value="TECNICO">Dpto. Técnico (I+D)</option>
                    <option value="FINANZAS">Dpto. Financiero</option>
                    <option value="MARKETING">Dpto. Marketing</option>
                    <option value="OPERACIONES_IA">Dpto. Operaciones e IA</option>
                `;
                if (hasAux) {
                    const auxDeptRaw = co?.auxRoleDept || (_serverCompanyMeta && _serverCompanyMeta.auxRoleDept) || '';
                    const auxDeptHuman = auxDeptRaw
                        ? ((typeof ui !== 'undefined' && typeof ui.getDeptDisplayName === 'function') ? ui.getDeptDisplayName(auxDeptRaw) : auxDeptRaw)
                        : 'Sin asignar';
                    const auxOptionText = auxDeptRaw ? `Socio Auxiliar · Apoyo ${auxDeptHuman}` : '🤝 Socio Auxiliar · Apoyo General';
                    html += `<option value="AUXILIAR">${ui.escapeHTML(auxOptionText)}</option>`;
                }
                roleSelect.innerHTML = html;
            }
            this._syncKeypadVisualState();
        },

        _syncKeypadVisualState() {
            const roleSelect = document.getElementById('login-role');
            const keypad = document.getElementById('login-keypad');
            if (!roleSelect || !keypad) return;
            const needsRole = !roleSelect.value && _verifiedCoId !== 'vip_reader' && !String(_verifiedCoId || '').startsWith('stock_guest:');
            if (needsRole) {
                keypad.classList.add('opacity-50');
                roleSelect.classList.add('border-mars-yellow');
            } else {
                keypad.classList.remove('opacity-50');
                roleSelect.classList.remove('border-mars-yellow');
            }
        },

        validateRoleAndPIN() {
            return this.verify();
        },

        press(n) {
            if (state.pin.length < 4) {
                state.pin += n;
                this.updateDots();
                if (state.pin.length === 4) {
                    setTimeout(() => this.verify(), 120);
                }
            }
        },

        backspace() {
            if (state.pin && state.pin.length > 0) {
                state.pin = state.pin.slice(0, -1);
                this.updateDots();
            }
        },

        clear() {
            state.pin = '';
            this.updateDots();
        },

        onRoleChange() {
            const roleSelect = document.getElementById('login-role');
            if (roleSelect) {
                roleSelect.classList.remove('border-mars-yellow', 'ring-2', 'ring-mars-yellow');
                this._syncKeypadVisualState();
                if (roleSelect.value && state.pin && state.pin.length === 4) {
                    setTimeout(() => this.verify(), 80);
                }
            }
        },

        updateDots() {
            const dots = document.querySelectorAll('.pin-dot');
            dots.forEach((d, i) => {
                if (i < state.pin.length) d.classList.add('bg-mars-cyan', 'shadow-[0_0_8px_#00f0ff]');
                else d.classList.remove('bg-mars-cyan', 'shadow-[0_0_8px_#00f0ff]');
            });
        },

        async verify() {
            if (!state.pin || state.pin.length !== 4) {
                ui.notify("🔢 Introduce las 4 cifras de tu PIN para entrar.", "warning");
                return;
            }
            if (!_verifiedCoId) return this.resetCompanyStep();

            const roleSelect = document.getElementById('login-role');
            if (!roleSelect) return;
            const role = roleSelect.value;
            if (!role) {
                roleSelect.classList.add('border-mars-yellow', 'ring-2', 'ring-mars-yellow');
                roleSelect.focus();
                ui.notify("👆 Elige primero tu puesto arriba y entrarás automáticamente (no hemos borrado tu PIN).", "warning");
                return;
            }
            const pinAttempt = state.pin;

            if (_verifiedCoId === 'admin') {
                let teacherOk = false;
                let serverToken = null;
                let serverPinStamp = null;

                let teacherNetErr = false;
                let teacherRateLimited = false;
                // 1. Verificación en servidor Zero-Trust (con 1 reintento ante micro-corte)
                for (let attempt = 0; attempt < 2; attempt++) {
                    teacherNetErr = false;
                    try {
                        const res = await fetch('/api/state', {
                            method: 'POST',
                            headers: { 'Content-Type': 'application/json' },
                            body: JSON.stringify({ action: 'verify_teacher_login', role, pin: pinAttempt })
                        });
                        if (res.ok) {
                            const json = await res.json();
                            teacherOk = !!json.verified;
                            if (json.token) serverToken = json.token;
                            if (json.pinStamp !== undefined && json.pinStamp !== null) serverPinStamp = json.pinStamp;
                            break;
                        } else if (res.status === 429) {
                            teacherRateLimited = true;
                            break;
                        } else if (res.status === 401 || res.status === 403 || res.status === 400) {
                            break;
                        } else {
                            teacherNetErr = true;
                        }
                    } catch(e) {
                        teacherNetErr = true;
                    }
                    if (teacherNetErr && attempt === 0) {
                        await new Promise(r => setTimeout(r, 600));
                    }
                }

                // 2. Fallback local si el pin estuviera presente en memoria
                if (!teacherOk && !teacherRateLimited) {
                    const t = state.data.config?.teachers?.[role];
                    if (t && t.pin === pinAttempt) teacherOk = true;
                }

                if (teacherOk) {
                    _internalExecutionGuard = true;
                    try {
                        await _doCompleteLogin({ admin: true, role: role, coId: null }, 'CLAUSTRO DOCENTE', role, pinAttempt, serverToken, serverPinStamp);
                    } finally {
                        _internalExecutionGuard = false;
                    }
                } else if (teacherRateLimited) {
                    ui.notify("⏳ Demasiados intentos fallidos. Espera 5 minutos e inténtalo de nuevo.", "warning");
                    this.clear();
                } else if (teacherNetErr) {
                    ui.notify("⚠️ No se pudo conectar con el servidor para comprobar el PIN. Revisa tu conexión e inténtalo de nuevo.", "warning");
                } else {
                    ui.notify("❌ PIN Docente incorrecto.", "error");
                    this.clear();
                }
            } else {
                let studentOk = false;
                let studentNetErr = false;
                let studentRateLimited = false;
                let serverToken = null;
                let serverAuthStamp = null;
                let guestMeta = null;
                const isStockGuestAttempt = String(_verifiedCoId || '').startsWith('stock_guest:');
                const co = isStockGuestAttempt ? null : state.data.companies[_verifiedCoId];
                let coName = co?.name || (isStockGuestAttempt ? (_serverCompanyMeta?.name || 'Invitado Bolsa') : 'EMPRESA');

                // 1. Verificación en servidor Zero-Trust (con 1 reintento ante micro-corte)
                for (let attempt = 0; attempt < 2; attempt++) {
                    studentNetErr = false;
                    try {
                        const res = await fetch('/api/state', {
                            method: 'POST',
                            headers: { 'Content-Type': 'application/json' },
                            body: JSON.stringify({ action: 'verify_student_login', coId: _verifiedCoId, role, pin: pinAttempt })
                        });
                        if (res.ok) {
                            const json = await res.json();
                            studentOk = !!json.verified;
                            if (json.companyName) coName = json.companyName;
                            if (json.token) serverToken = json.token;
                            if (json.authStamp !== undefined && json.authStamp !== null) serverAuthStamp = json.authStamp;
                            if (json.isStockGuest) {
                                guestMeta = {
                                    guestId: json.guestId || '',
                                    guestCode: json.guestCode || '',
                                    guestAlias: json.guestAlias || ''
                                };
                            }
                            break;
                        } else if (res.status === 429) {
                            studentRateLimited = true;
                            break;
                        } else if (res.status === 401 || res.status === 403 || res.status === 400) {
                            break;
                        } else {
                            studentNetErr = true;
                        }
                    } catch(e) {
                        studentNetErr = true;
                    }
                    if (studentNetErr && attempt === 0) {
                        await new Promise(r => setTimeout(r, 600));
                    }
                }

                // 2. Fallback local si el pin estuviera presente en memoria (o acceso VIP 0000; NUNCA para invitados Bolsa)
                if (!studentOk && !studentRateLimited && _verifiedCoId === 'vip_reader' && role === 'VIP_READER' && pinAttempt === '0000') {
                    studentOk = true;
                    coName = 'Órbita. · Lector VIP';
                } else if (!isStockGuestAttempt && !studentOk && !studentRateLimited && co) {
                    const expectedPin = state.getRolePin(co, role);
                    if (expectedPin && expectedPin === pinAttempt) studentOk = true;
                }

                if (studentOk) {
                    const isVipLogin = (_verifiedCoId === 'vip_reader' && role === 'VIP_READER');
                    if (co && !isVipLogin && !isStockGuestAttempt) {
                        co.loginStats = co.loginStats || { totalLogins: 0, roles: {} };
                        co.loginStats.totalLogins = (co.loginStats.totalLogins || 0) + 1;
                        co.loginStats.roles = co.loginStats.roles || {};
                        co.loginStats.roles[role] = co.loginStats.roles[role] || { count: 0, lastLogin: null };
                        co.loginStats.roles[role].count++;
                        co.loginStats.roles[role].lastLogin = new Date().toLocaleString();
                    }
                    _internalExecutionGuard = true;
                    try {
                        if (isStockGuestAttempt) {
                            await _doCompleteLogin({
                                admin: false,
                                isVip: false,
                                isStockGuest: true,
                                guestId: guestMeta?.guestId || String(_verifiedCoId).slice('stock_guest:'.length),
                                guestCode: guestMeta?.guestCode || (_serverCompanyMeta?.guestCode || ''),
                                guestAlias: guestMeta?.guestAlias || (_serverCompanyMeta?.guestAlias || ''),
                                role: 'STOCK_GUEST',
                                coId: null
                            }, coName, 'STOCK_GUEST', pinAttempt, serverToken, serverAuthStamp);
                        } else {
                            await _doCompleteLogin({ admin: false, isVip: isVipLogin, role: role, coId: _verifiedCoId }, coName, role, pinAttempt, serverToken, serverAuthStamp);
                        }
                    } finally {
                        _internalExecutionGuard = false;
                    }
                } else if (studentRateLimited) {
                    ui.notify("⏳ Demasiados intentos fallidos. Espera 5 minutos e inténtalo de nuevo.", "warning");
                    this.clear();
                } else if (studentNetErr) {
                    ui.notify("⚠️ No se pudo conectar con el servidor para comprobar el PIN. Revisa tu conexión e inténtalo de nuevo.", "warning");
                } else {
                    ui.notify("❌ PIN de departamento incorrecto.", "error");
                    this.clear();
                }
            }
        },

        buildNav(isAdmin) {
            const nav = document.getElementById('nav-container');
            if (!nav) return;

            const role = state.user?.role || '';
            const coId = state.user?.coId || '';
            const auxDept = (role === 'AUXILIAR') ? (state.data?.companies?.[coId]?.auxRoleDept || '') : '';
            const isVipUser = !!state.user?.isVip;
            const isStockGuestUser = !!state.user?.isStockGuest;
            const sig = `${isStockGuestUser ? 'GST' : (isVipUser ? 'VIP' : (isAdmin ? 'ADMIN' : 'USER'))}:${role}:${coId}:${auxDept}`;

            if ((this._lastNavSignature === sig || _lastNavSignature === sig) && nav.children.length > 0) {
                return;
            }
            this._lastNavSignature = sig;
            _lastNavSignature = sig;

            const navIco = (k) => (typeof marsIcon === 'function' ? marsIcon(k, 'w-4 h-4') : '');
            const popover = document.getElementById('student-nav-more-popover');
            if (isVipUser) {
                if (popover) popover.classList.add('hidden');
                nav.innerHTML = `
                    <button type="button" role="tab" data-tab-id="news" onclick="ui.navigate('news')" class="nav-tab min-h-[44px] px-4 py-2.5 text-xs font-bold uppercase tracking-wider text-slate-200 hover:text-white whitespace-nowrap flex items-center gap-1.5">${navIco('newspaper')}<span>Órbita.</span></button>
                `;
                return;
            }
            if (isStockGuestUser) {
                if (popover) popover.classList.add('hidden');
                nav.innerHTML = `
                    <button type="button" role="tab" data-tab-id="stock" onclick="ui.navigate('stock')" class="nav-tab min-h-[44px] px-4 py-2.5 text-xs font-bold uppercase tracking-wider text-amber-300 hover:text-white whitespace-nowrap flex items-center gap-1.5">${navIco('trending-up')}<span>Bolsa</span></button>
                    <button type="button" role="tab" data-tab-id="news" onclick="ui.navigate('news')" class="nav-tab min-h-[44px] px-4 py-2.5 text-xs font-bold uppercase tracking-wider text-slate-200 hover:text-white whitespace-nowrap flex items-center gap-1.5">${navIco('newspaper')}<span>Órbita.</span></button>
                `;
                return;
            }

            if (isAdmin) {
                if (popover) popover.classList.add('hidden');
                const mainNav = document.getElementById('hud-nav');
                nav.innerHTML = '';
                if (mainNav) mainNav.classList.add('hidden');
                return;
            }

            const isCeoNav = (role === 'CEO') || (role === 'AUXILIAR' && auxDept === 'CEO');
            const isUnassignedAuxNav = (role === 'AUXILIAR' && !auxDept);
            const tabDefs = {
                'home': { id: 'home', icon: 'home', label: 'Inicio' },
                'dashboard': { id: 'dashboard', icon: isUnassignedAuxNav ? 'handshake' : 'award', label: isUnassignedAuxNav ? 'Panel Auxiliar' : 'Sala de Mando', badge: 'badge-dashboard' },
                'contracts': { id: 'contracts', icon: 'file-signature', label: 'Contratos', badge: 'badge-contracts' },
                'orders': { id: 'orders', icon: 'radio', label: 'Seguimiento de Órdenes', badge: 'badge-orders' },
                'role_deliverables': { id: 'role_deliverables', icon: isCeoNav ? 'clipboard-list' : 'upload', label: isCeoNav ? 'Supervisión Entregas' : 'Entregables', badge: 'badge-deliverables' },
                'finance': { id: 'finance', icon: 'coins', label: 'Finanzas & ECO', badge: 'badge-finance' },
                'engineering': { id: 'engineering', icon: 'settings', label: 'Ingeniería', badge: 'badge-engineering' },
                'tech': { id: 'tech', icon: 'flask', label: 'Banco I+D' },
                'tech_workshop': { id: 'tech_workshop', icon: 'wrench', label: 'Taller', badge: 'badge-workshop' },
                'market': { id: 'market', icon: 'shopping-cart', label: 'SUPER-MARSKET', badge: 'badge-market' },
                'brand': { id: 'brand', icon: 'palette', label: 'Marketing', badge: 'badge-brand' },
                'campaigns': { id: 'campaigns', icon: 'megaphone', label: 'Campañas', badge: 'badge-campaigns' },
                'cart': { id: 'cart', icon: 'package', label: 'Operaciones', badge: 'badge-cart' },
                'ailog': { id: 'ailog', icon: 'bot', label: 'Bitácora IA', badge: 'badge-ailog' },
                'dossier': { id: 'dossier', icon: 'clipboard-list', label: 'Dossier', badge: 'badge-dossier' },
                'resolutions': { id: 'resolutions', icon: 'scale', label: 'Trámites y Asamblea', badge: 'badge-resolutions' },
                'stock': { id: 'stock', icon: 'trending-up', label: 'Bolsa' },
                'news': { id: 'news', icon: 'newspaper', label: 'Órbita.' }
            };

            const rolePrimaryTab = {
                'CEO': 'dashboard',
                'TECNICO': 'engineering',
                'FINANZAS': 'finance',
                'MARKETING': 'brand',
                'OPERACIONES_IA': 'cart',
                'OPERACIONES': 'cart',
                'AUXILIAR': 'dashboard'
            };

            const effNavRole = (role === 'AUXILIAR') ? (auxDept || 'AUXILIAR') : role;
            const primaryTid = rolePrimaryTab[effNavRole] || 'dashboard';
            const primaryTabIds = ['home', primaryTid, 'role_deliverables', 'contracts'];

            const primaryHtml = primaryTabIds.map(tid => {
                const t = tabDefs[tid];
                if (!t) return '';
                const resetLeaguePrefix = (t.id === 'contracts') ? "ui.contractsSubTab='contracts'; ui.contractsPhaseTab=null; " : '';
                const badgeHtml = t.badge
                    ? (t.id === 'contracts'
                        ? `<span id="${t.badge}" aria-label="Contratos pendientes de firmar" class="hidden absolute top-1.5 right-1 inline-flex items-center justify-center bg-red-500 text-white text-[10px] font-black min-w-[20px] h-5 px-1.5 rounded-full leading-none shadow-sm">0</span>`
                        : `<span id="${t.badge}" class="hidden bg-mars-pink text-white text-xs font-black px-1.5 py-0.5 rounded-full">0</span>`)
                    : '';
                return `
                <button type="button" role="tab" data-tab-id="${t.id}" onclick="if(ui.closeStudentNavMore) ui.closeStudentNavMore(); ${resetLeaguePrefix}ui.navigate('${t.id}')" class="nav-tab relative min-h-[44px] ${t.id === 'contracts' ? 'pl-3.5 sm:pl-4 pr-7' : 'px-3.5 sm:px-4'} py-2.5 text-xs font-bold uppercase tracking-wider text-slate-200 hover:text-white whitespace-nowrap flex items-center sm:flex-1 sm:justify-center gap-1.5" title="${t.label}">
                    ${navIco(t.icon)}<span class="v3-side-text truncate">${t.label}</span>
                    ${badgeHtml}
                </button>`;
            }).join('');

            const coNav = state.user?.coId ? (state.data?.companies?.[state.user.coId] || null) : null;
            const leagueOnlyOn = Boolean(coNav && typeof gamification !== 'undefined' && gamification.isFeatureEnabled && gamification.isFeatureEnabled('league', state.data?.config, coNav, state.user.coId));
            const duelsOnlyOn = Boolean(coNav && typeof gamification !== 'undefined' && gamification.isFeatureEnabled && gamification.isFeatureEnabled('duels', state.data?.config, coNav, state.user.coId));
            const leagueTabOn = leagueOnlyOn || duelsOnlyOn;
            const leagueTabHtml = `
                <button type="button" role="tab" id="nav-tab-league" data-tab-id="league" onclick="if(ui.closeStudentNavMore) ui.closeStudentNavMore(); ui.openStudentLeagueView()" class="nav-tab relative min-h-[44px] px-3.5 sm:px-4 py-2.5 text-xs font-bold uppercase tracking-wider text-slate-200 hover:text-white whitespace-nowrap flex items-center sm:flex-1 sm:justify-center gap-1.5 ${leagueTabOn ? '' : 'hidden'}" title="${leagueOnlyOn ? 'Liga' : 'Duelos'}">
                    ${navIco(leagueOnlyOn ? 'trophy' : 'swords')}<span class="v3-side-text">${leagueOnlyOn ? 'Liga' : 'Duelos'}</span>
                </button>`;

            const stockTabOn = Boolean(coNav && typeof ui !== 'undefined' && typeof ui.isStudentStockShortcutActive === 'function' && ui.isStudentStockShortcutActive(coNav, state.user.coId));
            const stockTabHtml = `
                <button type="button" role="tab" id="nav-tab-stock" data-tab-id="stock" onclick="if(ui.closeStudentNavMore) ui.closeStudentNavMore(); ui.navigate('stock')" class="nav-tab relative min-h-[44px] px-3.5 sm:px-4 py-2.5 text-xs font-bold uppercase tracking-wider text-amber-300 hover:text-white whitespace-nowrap flex items-center sm:flex-1 sm:justify-center gap-1.5 ${stockTabOn ? '' : 'hidden'}" title="Bolsa">
                    ${navIco('trending-up')}<span class="v3-side-text">Bolsa</span>
                </button>`;

            const moreBtnHtml = `
                <button type="button" id="nav-btn-student-more" aria-haspopup="menu" aria-expanded="false" onclick="if(ui.toggleStudentNavMore) ui.toggleStudentNavMore()" class="relative min-h-[44px] px-3.5 sm:px-5 py-2.5 text-xs font-bold uppercase tracking-wider text-mars-pink-soft hover:text-white whitespace-nowrap flex items-center gap-1.5 sm:ml-auto sm:border-l sm:border-mars-border/70 shrink-0">
                    ${navIco('more-horizontal')}<span>Más</span>
                    <span id="badge-student-more" class="hidden bg-mars-pink text-white text-xs font-black px-1.5 py-0.5 rounded-full">0</span>
                    <span aria-hidden="true" class="text-[10px] opacity-80">▾</span>
                </button>`;

            const sidebarHeaderHtml = `
                <div id="v3-sidebar-header" class="hidden lg:flex items-center justify-between px-2 pb-1 mb-1">
                    <span class="v3-side-text text-[11px] font-semibold uppercase tracking-wider text-slate-400">Principal</span>
                    <button type="button" id="v3-btn-collapse-sidebar" onclick="if(ui.toggleV3Sidebar) ui.toggleV3Sidebar()" aria-label="Contraer o expandir menú" title="Contraer o expandir menú" class="min-h-[44px] min-w-[44px] rounded-lg flex items-center justify-center text-slate-400 hover:text-white">
                        ${navIco('chevron-left')}
                    </button>
                </div>`;

            const sidebarSecHtml = `
                <div id="v3-sidebar-sec-links" class="hidden lg:flex flex-col gap-1 mt-2 pt-2 border-t border-slate-800">
                    <div class="v3-side-text px-2 text-[11px] font-semibold uppercase tracking-wider text-slate-400">Empresa</div>
                    <button type="button" data-v3-sec-tab="news" onclick="ui.navigate('news')" title="Órbita." class="v3-sec-btn min-h-[44px] px-3 py-2 text-xs font-semibold flex items-center gap-2 text-left">
                        ${navIco('newspaper')}<span class="v3-side-text truncate flex-1">Órbita.</span>
                    </button>
                    <button type="button" data-v3-sec-tab="orders" onclick="ui.navigate('orders')" title="Seguimiento de Órdenes" class="v3-sec-btn min-h-[44px] px-3 py-2 text-xs font-semibold flex items-center gap-2 text-left">
                        ${navIco('radio')}<span class="v3-side-text truncate flex-1">Órdenes</span>
                        <span data-v3-sec-dot="orders" class="hidden w-2 h-2 rounded-full bg-red-500 shrink-0" aria-hidden="true"></span>
                    </button>
                    <button type="button" data-v3-sec-tab="resolutions" onclick="ui.navigate('resolutions')" title="Trámites y Asamblea" class="v3-sec-btn min-h-[44px] px-3 py-2 text-xs font-semibold flex items-center gap-2 text-left">
                        ${navIco('scale')}<span class="v3-side-text truncate flex-1">Asamblea</span>
                        <span data-v3-sec-dot="resolutions" class="hidden w-2 h-2 rounded-full bg-red-500 shrink-0" aria-hidden="true"></span>
                    </button>
                    <button type="button" onclick="if(ui.showGuide) ui.showGuide()" title="Mi Chuleta (Guía)" class="v3-sec-btn mt-1 min-h-[44px] px-3 py-2 text-xs font-semibold flex items-center gap-2 text-left text-mars-cyan border border-slate-700">
                        ${navIco('help-circle')}<span class="v3-side-text truncate flex-1">Mi Chuleta (Guía)</span>
                    </button>
                </div>`;

            nav.innerHTML = sidebarHeaderHtml + primaryHtml + leagueTabHtml + stockTabHtml + moreBtnHtml + sidebarSecHtml;

            if (popover) {
                popover.classList.add('hidden');
                const moreItems = ['news', 'orders', 'resolutions'];
                const mobileExtraHtml = `
                    ${leagueTabOn ? `<button type="button" role="menuitem" onclick="if(ui.closeStudentNavMore) ui.closeStudentNavMore(); ui.openStudentLeagueView()" class="sm:hidden w-full min-h-[44px] px-3 py-2 text-left text-xs font-bold text-slate-200 hover:bg-slate-800 hover:text-white flex items-center justify-between gap-2 transition-colors"><span class="inline-flex items-center gap-2">${navIco(leagueOnlyOn ? 'trophy' : 'swords')}<span>${leagueOnlyOn ? 'Liga' : 'Duelos'}</span></span></button>` : ''}
                    ${stockTabOn ? `<button type="button" role="menuitem" onclick="if(ui.closeStudentNavMore) ui.closeStudentNavMore(); ui.navigate('stock')" class="sm:hidden w-full min-h-[44px] px-3 py-2 text-left text-xs font-bold text-amber-300 hover:bg-slate-800 hover:text-white flex items-center justify-between gap-2 transition-colors"><span class="inline-flex items-center gap-2">${navIco('trending-up')}<span>Bolsa</span></span></button>` : ''}
                `;
                const mobileGuideHtml = `<button type="button" role="menuitem" onclick="if(ui.closeStudentNavMore) ui.closeStudentNavMore(); if(ui.showGuide) ui.showGuide()" class="sm:hidden w-full min-h-[44px] px-3 py-2 border-t border-slate-800 text-left text-xs font-bold text-mars-cyan hover:bg-slate-800 flex items-center gap-2 transition-colors">${navIco('help-circle')}<span>Mi Chuleta (Guía)</span></button>`;
                popover.innerHTML = moreItems.map(tid => {
                    const t = tabDefs[tid];
                    if (!t) return '';
                    return `
                    <button type="button" role="menuitem" data-student-more-tab="${t.id}" onclick="if(ui.closeStudentNavMore) ui.closeStudentNavMore(); ui.navigate('${t.id}')" class="w-full min-h-[44px] px-3 py-2 text-left text-xs font-bold text-slate-200 hover:bg-slate-800 hover:text-white flex items-center justify-between gap-2 transition-colors">
                        <span class="inline-flex items-center gap-2">${navIco(t.icon)}<span>${t.label}</span></span>
                        ${t.badge ? `<span id="${t.badge}" class="hidden bg-mars-pink text-white text-[10px] font-black px-2 py-0.5 rounded-full">0</span>` : ''}
                    </button>`;
                }).join('') + mobileExtraHtml + mobileGuideHtml;
            }

            const mobBar = typeof document !== 'undefined' ? document.getElementById('v3-mobile-bottom-bar') : null;
            if (mobBar) {
                const safePrimary = (typeof ui !== 'undefined' && typeof ui.escapeJsArg === 'function') ? ui.escapeJsArg(primaryTid) : primaryTid;
                const mobItems = [
                    { id: 'home', short: 'Inicio', icon: 'home', onclick: "if(ui.closeStudentNavMore) ui.closeStudentNavMore(); ui.navigate('home')", dot: '' },
                    { id: primaryTid, short: 'Mi Dpto.', icon: tabDefs[primaryTid]?.icon || 'award', onclick: `if(ui.closeStudentNavMore) ui.closeStudentNavMore(); ui.navigate('${safePrimary}')`, dot: primaryTid },
                    { id: 'role_deliverables', short: 'Entregas', icon: 'upload', onclick: "if(ui.closeStudentNavMore) ui.closeStudentNavMore(); ui.navigate('role_deliverables')", dot: 'role_deliverables' },
                    { id: 'contracts', short: 'Contratos', icon: 'file-signature', onclick: "if(ui.closeStudentNavMore) ui.closeStudentNavMore(); ui.contractsSubTab='contracts'; ui.contractsPhaseTab=null; ui.navigate('contracts')", dot: 'contracts' },
                    { id: '__more__', short: 'Más', icon: 'more-horizontal', onclick: "if(ui.toggleStudentNavMore) ui.toggleStudentNavMore()", dot: 'more' }
                ];
                mobBar.innerHTML = mobItems.map(m => `
                    <button type="button" data-v3-mob-tab="${m.id}" onclick="${m.onclick}" class="v3-mob-tab">
                        ${navIco(m.icon)}
                        <span class="leading-none truncate max-w-full">${m.short}</span>
                        ${m.dot ? `<span data-v3-mobile-dot="${m.dot}" class="hidden absolute top-1.5 right-3 w-2 h-2 rounded-full bg-red-500" aria-hidden="true"></span>` : ''}
                    </button>
                `).join('');
            }
        },

        getSessionToken() {
            return (state.user && state.user.authToken) ? state.user.authToken : '';
        },

        logout() {
            this._lastNavSignature = null;
            _lastNavSignature = null;
            const popoverOut = typeof document !== 'undefined' ? document.getElementById('student-nav-more-popover') : null;
            if (popoverOut) popoverOut.classList.add('hidden');
            const mobBarOut = typeof document !== 'undefined' ? document.getElementById('v3-mobile-bottom-bar') : null;
            if (mobBarOut) {
                mobBarOut.classList.remove('v3-mobile-bar-active');
                mobBarOut.classList.add('hidden');
                mobBarOut.innerHTML = '';
            }
            if (typeof document !== 'undefined' && document.body && document.body.classList) {
                document.body.classList.remove('v3-has-mobile-bar');
            }
            if (typeof ui !== 'undefined') {
                if (typeof ui.closeStudentGearMenu === 'function') ui.closeStudentGearMenu();
                const gearPop = typeof document !== 'undefined' ? document.getElementById('hud-student-gear-popover') : null;
                if (gearPop) gearPop.classList.add('hidden');
                ui._brandDraftUrl = null;
                ui._brandDraftCoId = null;
                ui._driveVerifierAdmin = null;
                ui._driveVerifierAdminLoading = false;
                ui._driveAccessClientCache = null;
                ui._teacherDriveBadgeCache = null;
                ui._lastRestrictedUrls = null;
                if (ui._coordDriveAuditState) ui._coordDriveAuditState.cancelled = true;
                ui._coordDriveAuditState = null;
                ui._retroLateSanctionsState = null;
                ui._rubricGraderState = null;
                ui._savingRubricGrader = false;
                ui._evalDrafts = {};
                ui._pendingSanctionEvalCtx = null;
                ui._peerEvalDraft = null;
                ui._peerEvalReportCache = null;
                ui._peerEvalReportLoading = null;
                ui._peerEvalReportError = null;
                ui._adminPeerEvalPhase = null;
                ui._stockOverviewCache = null;
                ui._stockOverviewLoading = false;
                ui._stockOverviewError = null;
                ui._stockOrderDraft = null;
                ui._stockAdminScope = null;
                ui._stockGuestsList = null;
                ui._stockGuestsLoading = false;
                ui._stockGuestLastCreated = null;
                ui._forceShowStockWelcome = false;
                ui._pendingLinkedCatalogImg = null;
                ui._pendingCustomDrafts = {};
                ui._v3CapsuleOpen = false;
                ui._v3CapsulePhase = null;
                ui.stockSubTab = 'market';
                ui.stockClassFilter = 'ALL';
                ui.stockSortBy = 'change';
                ui.stockRankTab = 'class';
                const rgOverlay = typeof document !== 'undefined' ? document.getElementById('rubric-grader-overlay') : null;
                if (rgOverlay) {
                    rgOverlay.classList.add('hidden');
                    rgOverlay.innerHTML = '';
                }
                if (typeof ui.closeLayer === 'function') ui.closeLayer('rubric_grader', true);
                if (typeof ui.clearAllSessionState === 'function') ui.clearAllSessionState();
                else if (typeof ui.clearSensitiveDomOnExit === 'function') ui.clearSensitiveDomOnExit();
            }
            if (typeof state !== 'undefined') state.pausePolling = false;
            state.user = null;
            state.currentUser = null;
            state.pin = '';
            _verifiedCoId = null;
            _serverCompanyMeta = null;
            if (typeof state !== 'undefined') {
                if (typeof state.cancelPendingSyncQueues === 'function') {
                    state.cancelPendingSyncQueues();
                } else {
                    clearTimeout(state.syncTimer);
                    state._pushDirty = false;
                }
                state.lastETag = null;
                state.lastCompanyETag = null;
                state.lastCompanyVersion = 0;
                state._adminCredentialsFetched = false;
                if (typeof state.setOfflineContainment === 'function') {
                    state.setOfflineContainment(false);
                }
                if (typeof DEFAULT_STATE !== 'undefined' && typeof state.migrate === 'function') {
                    state.data = state.migrate(JSON.parse(JSON.stringify(DEFAULT_STATE)));
                } else if (state.data && typeof state.sanitizeForLocalStorage === 'function') {
                    state.data = state.sanitizeForLocalStorage(state.data);
                }
            }
            // WP1: Purga total inmediata de sesiones y almacenamiento en cliente (preservando epoch de reset y catálogo)
            try { sessionStorage.clear(); } catch(e) {}
            try {
                const savedEpoch = localStorage.getItem('marsket_reset_epoch');
                const savedDelCat = localStorage.getItem('marsket_deleted_catalog_ids');
                const savedFocusMode = localStorage.getItem('marsket_focus_mode');
                const savedTextZoom = localStorage.getItem('marsket_text_zoom');
                const savedTheme = localStorage.getItem('marsket_theme');
                const savedPhaseAnns = {};
                const savedSeenMedals = {};
                const savedSeenWelcome = {};
                const savedStockFavs = {};
                for (let i = 0; i < localStorage.length; i++) {
                    const lk = localStorage.key(i);
                    if (!lk) continue;
                    if (lk.startsWith('marsket_seen_phase_ann_')) {
                        savedPhaseAnns[lk] = localStorage.getItem(lk);
                    } else if (lk.startsWith('marsket_seen_medals_')) {
                        savedSeenMedals[lk] = localStorage.getItem(lk);
                    } else if (lk.startsWith('marsket_seen_welcome_')) {
                        savedSeenWelcome[lk] = localStorage.getItem(lk);
                    } else if (lk.startsWith('marsket_stock_favs_') && !lk.startsWith('marsket_stock_favs_guest_')) {
                        savedStockFavs[lk] = localStorage.getItem(lk);
                    }
                }
                localStorage.clear();
                if (savedEpoch !== null) localStorage.setItem('marsket_reset_epoch', savedEpoch);
                if (savedDelCat !== null) localStorage.setItem('marsket_deleted_catalog_ids', savedDelCat);
                if (savedFocusMode !== null) localStorage.setItem('marsket_focus_mode', savedFocusMode);
                if (savedTextZoom !== null) localStorage.setItem('marsket_text_zoom', savedTextZoom);
                if (savedTheme === 'day' || savedTheme === 'night') localStorage.setItem('marsket_theme', savedTheme);
                Object.keys(savedPhaseAnns).forEach(lk => {
                    if (savedPhaseAnns[lk] !== null) localStorage.setItem(lk, savedPhaseAnns[lk]);
                });
                Object.keys(savedSeenMedals).forEach(lk => {
                    if (savedSeenMedals[lk] !== null) localStorage.setItem(lk, savedSeenMedals[lk]);
                });
                Object.keys(savedSeenWelcome).forEach(lk => {
                    if (savedSeenWelcome[lk] !== null) localStorage.setItem(lk, savedSeenWelcome[lk]);
                });
                Object.keys(savedStockFavs).forEach(lk => {
                    if (savedStockFavs[lk] !== null) localStorage.setItem(lk, savedStockFavs[lk]);
                });
            } catch(e) {}
            if (typeof state !== 'undefined') {
                state._hasUnsyncedChanges = false;
                state._pushGen = 0;
            }

            const appContainer = document.getElementById('app-container') || document.querySelector('.max-w-7xl');
            if (appContainer) {
                appContainer.classList.add('hidden');
            }

            const loginScreen = document.getElementById('login-screen');
            if (loginScreen) {
                loginScreen.classList.remove('hidden');
                loginScreen.style.display = 'flex';
                loginScreen.style.opacity = '1';
            }

            if (typeof ui !== 'undefined' && typeof ui.setHUDVisibility === 'function') {
                ui.setHUDVisibility(false);
            }
            if (typeof ui !== 'undefined') {
                ui.adminTab = null;
                ui.adminMode = 'aula';
                ui.coordMobileDrawerOpen = false;
                ui.teacherEvalSubView = 'CARDS';
                ui.evalStatusFilter = 'ALL';
                ui.evalOnlyResubmitted = false;
                ui.teacherPhaseGuideExpanded = false;
                ui.teacherRubricBoxOpen = false;
                ui.teacherMoreMenuOpen = false;
                ui.teacherEvalMoreMenuOpen = false;
                ui.coordActaToolsMenuOpen = false;
                ui.actaOnlyIncomplete = false;
                ui.activeFullArticleReader = null;
                ui.printStudioActive = false;
                ui.dossierSelectedCo = '';
                ui.pinsVisible = false;
                ui.revealedPinCompanyIds = {};
                ui.evalSelectedCo = '';
                ui.evalSelectedCriterion = 'ALL';
                ui.currentClassFilter = 'ALL';
                ui.evalClassFilter = 'ALL';
                ui.adminContractsClassFilter = 'ALL';
                ui.selectedKeychainClass = 'ALL';
                ui.telemetryClassFilter = 'ALL';
                ui._snapshotSelectedClass = 'ALL';
                ui.engineeringSubTab = null;
                ui.ordersDeptFilter = 'ALL';
                ui.contractsSubTab = 'contracts';
                ui.leagueScopeFilter = 'promo';
                ui.leagueSubTab = 'ranking';
                ui.duelsSelectedWindowId = null;
                ui.adminDuelsScope = 'promo';
                ui.ordersFilterTab = 'EN_PROCESO';
                ui.ledgerFilter = 'ALL';
                ui.roleDeliverablesScope = null;
                ui._roleDeliverablesScopeTouched = false;
                ui.roleDeliverablesStatus = 'ALL';
                ui._phaseAnnDraft = null;
            }
            ui.current = 'login';
            ui.render();
        },
        async quickLoginTestCompanyRole(coId, role, pin = '1234') {
            if (!state.user?.admin || !String(state.user.role || '').startsWith('COORD')) {
                if (typeof ui !== 'undefined' && typeof ui.notify === 'function') {
                    ui.notify('Solo Coordinación puede usar el acceso rápido a empresas TEST.', 'error');
                }
                return false;
            }
            const allowedSandboxes = ['sandbox_master', 'sandbox_student', 'sandbox_phase2', 'sandbox_phase3', 'sandbox_phase4'];
            const targetCoId = String(coId || '').trim();
            const targetRole = String(role || '').trim().toUpperCase();
            const validRoles = ['CEO', 'TECNICO', 'FINANZAS', 'MARKETING', 'OPERACIONES_IA', 'AUXILIAR'];
            if (!allowedSandboxes.includes(targetCoId) || !validRoles.includes(targetRole)) {
                if (typeof ui !== 'undefined' && typeof ui.notify === 'function') {
                    ui.notify('Empresa TEST o rol no válido para acceso rápido.', 'error');
                }
                return false;
            }

            const co = state.data?.companies?.[targetCoId];
            let coName = co?.name || targetCoId.toUpperCase();
            const pinAttempt = String(pin || (co && typeof state.getRolePin === 'function' ? state.getRolePin(co, targetRole) : '') || '1234').trim();

            let ok = false;
            let serverToken = null;
            let serverAuthStamp = null;
            try {
                const res = await fetch('/api/auth', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({ action: 'verify_student_login', coId: targetCoId, role: targetRole, pin: pinAttempt })
                });
                if (res.ok) {
                    const json = await res.json();
                    ok = !!json.verified;
                    if (json.companyName) coName = json.companyName;
                    if (json.token) serverToken = json.token;
                    if (json.authStamp !== undefined && json.authStamp !== null) serverAuthStamp = json.authStamp;
                }
            } catch (_e) {
                if (co) ok = true;
            }

            if (!ok) {
                if (typeof ui !== 'undefined' && typeof ui.notify === 'function') {
                    ui.notify('❌ No se pudo iniciar sesión rápida en la empresa TEST (verifica el PIN o la conexión).', 'error');
                }
                return false;
            }

            _internalExecutionGuard = true;
            try {
                await _doCompleteLogin({ admin: false, isVip: false, role: targetRole, coId: targetCoId }, coName, targetRole, pinAttempt, serverToken, serverAuthStamp);
            } finally {
                _internalExecutionGuard = false;
            }
            return true;
        },

        getServerCompanyMeta() {
            return _serverCompanyMeta;
        }
    };

    return authInstance;
})();
