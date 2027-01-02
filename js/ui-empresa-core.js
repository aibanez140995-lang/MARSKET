// js/ui-empresa-core.js
// --- MÓDULO CORE: LOGIN EN 2 PASOS (ZERO-KNOWLEDGE), NOTIFICACIONES Y DOSSIER ACADÉMICO (v1.1.44) ---

Object.assign(ui, {
    getSponsorTierBadge(tier) {
        if (!tier) return '';
        const styles = {
            'ORO': 'color: var(--mars-tier-oro-fg, #FFD700) !important; border: 1px solid var(--mars-tier-oro-bd, #FFD700) !important; background-color: var(--mars-tier-oro-bg, rgba(255, 215, 0, 0.18)) !important;',
            'PLATA': 'color: var(--mars-tier-plata-fg, #E2E8F0) !important; border: 1px solid var(--mars-tier-plata-bd, #E2E8F0) !important; background-color: var(--mars-tier-plata-bg, rgba(226, 232, 240, 0.18)) !important;',
            'BRONCE': 'color: var(--mars-tier-bronce-fg, #CD7F32) !important; border: 1px solid var(--mars-tier-bronce-bd, #CD7F32) !important; background-color: var(--mars-tier-bronce-bg, rgba(205, 127, 50, 0.20)) !important;',
            'COBRE': 'color: var(--mars-tier-cobre-fg, #E04F33) !important; border: 1px solid var(--mars-tier-cobre-bd, #E04F33) !important; background-color: var(--mars-tier-cobre-bg, rgba(224, 79, 51, 0.20)) !important;',
            'COLABORADOR': 'color: var(--mars-tier-colab-fg, #00F0FF) !important; border: 1px solid var(--mars-tier-colab-bd, #00F0FF) !important; background-color: var(--mars-tier-colab-bg, rgba(0, 240, 255, 0.18)) !important;'
        };
        const s = styles[tier] || 'color: #94a3b8; border: 1px solid #475569; background-color: rgba(15, 23, 42, 0.6);';
        return `<span style="${s}" class="text-[10px] font-mono font-bold px-1.5 py-0.5 rounded uppercase whitespace-nowrap">[${this.escapeHTML(tier)}]</span>`;
    },

    getNextOrderNumber(co) {
        const orders = co?.orders || [];
        let maxNum = 0;
        orders.forEach(o => {
            const strId = String(o.id || '').trim();
            const match = strId.match(/^(?:ORD-|B2B-)?(\d+)$/i);
            if (match) {
                const n = parseInt(match[1], 10);
                if (!isNaN(n) && n > maxNum) maxNum = n;
            }
        });
        const nextNum = maxNum + 1;
        return String(nextNum).padStart(3, '0');
    },

    viewLogin(el) {
        if (!el) return;
        const verifiedCoId = typeof auth !== 'undefined' ? auth.verifiedCoId : null;
        const isOffline = (typeof navigator !== 'undefined' && navigator.onLine === false)
            || (typeof state !== 'undefined' && Boolean(state._hasWarnedCloudNetwork) && state.isCloudOnline === false);
        const scanlineHtml = `
            <div class="login-scanline-layer" aria-hidden="true">
                <div class="login-laser-beam"></div>
            </div>
        `;
        const offlineHtml = `
            <div id="login-offline-notice" role="status" aria-live="polite" class="${isOffline ? 'mt-3 pt-2 border-t border-mars-yellow/30 text-center' : 'hidden'}">
                <p class="text-xs text-mars-yellow font-mono tracking-wider inline-flex items-center justify-center gap-1.5">${typeof marsIcon === 'function' ? marsIcon('alert-triangle', 'w-4 h-4') : ''}<span>MODO LOCAL // SIN CONEXIÓN CON NUBE CDMON</span></p>
            </div>
        `;

        const rgpdClauseHtml = `
            <div id="login-rgpd-footer" class="mt-4 text-center">
                <button type="button" id="btn-open-rgpd-modal" onclick="ui.openRgpdModal()" class="min-h-[44px] min-w-[44px] px-3 py-2 text-xs text-slate-300 hover:text-mars-cyan font-mono tracking-wider transition-colors inline-flex items-center justify-center gap-1.5">
                    <span>[</span>${typeof marsIcon === 'function' ? marsIcon('shield-check', 'w-4 h-4') : ''}<span>PRIVACIDAD DEL CENTRO ]</span>
                </button>
                <p id="login-rgpd-clause-text" class="text-[10px] text-slate-400 text-center mt-2 tracking-wider font-mono leading-relaxed">Tratamiento de datos con fines exclusivamente educativos. Responsable del Tratamiento: Colegio Miravalles-El Redín. No se ceden datos a terceros.</p>
            </div>
        `;

        const loginAccessBarHtml = `
            <div class="flex flex-wrap justify-end items-center gap-1 sm:gap-1.5 mb-2">
                <button type="button" id="login-btn-calm" onclick="ui.toggleFocusMode()" class="min-h-[44px] px-2 sm:px-2.5 py-1.5 bg-black/60 border border-slate-700 hover:border-mars-cyan text-slate-300 hover:text-mars-cyan font-mono font-bold text-[11px] uppercase rounded-sm transition-all inline-flex items-center justify-center gap-1">${typeof marsIcon === 'function' ? marsIcon('flower', 'w-4 h-4') : ''}<span>Calma</span></button>
                <button type="button" id="login-btn-theme" onclick="ui.toggleThemeMode()" title="Cambiar a Modo Día (fondo claro de alta legibilidad)" aria-label="Cambiar a Modo Día" class="min-h-[44px] px-2 sm:px-2.5 py-1.5 bg-black/60 border border-slate-700 hover:border-mars-cyan text-slate-300 hover:text-mars-cyan font-mono font-bold text-[11px] uppercase rounded-sm transition-all inline-flex items-center justify-center gap-1">${typeof marsIcon === 'function' ? marsIcon('sun', 'w-4 h-4') : ''}<span>Día</span></button>
                <button type="button" id="login-btn-zoom" onclick="ui.toggleTextZoom()" class="min-h-[44px] px-2 sm:px-2.5 py-1.5 bg-black/60 border border-slate-700 hover:border-mars-cyan text-slate-300 hover:text-mars-cyan font-mono font-bold text-[11px] uppercase rounded-sm transition-all inline-flex items-center justify-center gap-1">${typeof marsIcon === 'function' ? marsIcon('type', 'w-4 h-4') : ''}<span>100%</span></button>
            </div>
        `;

        // PASO 1: Solicitud de Código Privado de Empresa (Pasarela Docente oculta tras doble clic/tap en #marsket-logo)
        if (!verifiedCoId) {
            el.innerHTML = `
            ${scanlineHtml}
            <main id="login-box" class="w-full max-w-md terminal-border bg-mars-card p-4 sm:p-6 glow-cyan animate-in fade-in zoom-in duration-300 transition-all mx-auto my-auto" style="max-width: 28rem;">
                ${loginAccessBarHtml}
                <img id="marsket-logo" src="logo.png" alt="Logo oficial MARS-KET 2.0" width="96" height="96" 
                    role="button" tabindex="0" aria-label="Logo MARS-KET 2.0 (doble pulsación para acceso docente)"
                    onclick="auth.handleLogoTrigger(event)" 
                    style="touch-action: manipulation; width: clamp(72px, 12vh, 96px); height: clamp(72px, 12vh, 96px); aspect-ratio: 1/1;" 
                    class="mx-auto mb-2.5 sm:mb-4 drop-shadow-[0_0_16px_rgba(0,240,255,0.75)] hover:drop-shadow-[0_0_24px_rgba(0,240,255,0.95)] transition-all duration-300 cursor-pointer select-none object-contain" 
                    onerror="this.onerror=null;this.style.visibility='hidden';">
                <h1 id="login-title" class="font-orbitron text-center text-mars-cyan text-sm sm:text-base tracking-wider uppercase font-black mb-1" style="font-size: clamp(0.95rem, 2.2vh, 1.2rem);">ACCESO DE STARTUP</h1>
                <p class="text-xs text-slate-300 text-center uppercase tracking-normal sm:tracking-wider mb-3 sm:mb-4">Paso 1 de 2 · Código de tu equipo</p>
                
                <div class="bg-black/60 border border-mars-border p-3 sm:p-4">
                    <label for="login-company-code" class="text-xs text-mars-cyan uppercase font-bold block mb-1 tracking-wider">Código Privado de Empresa</label>
                    <p class="text-[11px] text-slate-400 font-sans mb-2">Está en tu tarjeta de clase (3 letras de empresa, guion y 4 números, ej: AST-1010).</p>
                    <input type="text" id="login-company-code" autocomplete="off" placeholder="EJ: AST-1010" style="touch-action: manipulation; font-size: 16px;" onkeydown="if(event.key==='Enter') auth.validateCompanyCode()" onfocus="this.scrollIntoView({ behavior: 'smooth', block: 'center' })" class="w-full bg-slate-900 border border-mars-cyan/60 p-2.5 sm:p-3 text-center font-orbitron font-black uppercase tracking-widest text-mars-yellow outline-none focus:border-mars-cyan mb-3 min-h-[48px]">
                    <button type="button" onclick="auth.validateCompanyCode()" style="touch-action: manipulation;" class="w-full min-h-[48px] bg-mars-cyan text-black font-black py-3 px-3 text-xs uppercase tracking-normal sm:tracking-wider hover:bg-white transition-all shadow-[0_0_12px_rgba(0,240,255,0.3)] whitespace-nowrap">[ VALIDAR CÓDIGO ➔ ]</button>
                </div>
                ${rgpdClauseHtml}
                ${offlineHtml}
            </main>`;
            setTimeout(() => {
                document.getElementById('login-company-code')?.focus();
                this.updateCalmButtonUI(this.isFocusCalmMode() ? 'calm' : 'standard');
                this.updateThemeButtonUI(this.isDayMode() ? 'day' : 'night');
                this.updateZoomButtonUI(localStorage.getItem('marsket_text_zoom') || 'normal');
            }, 50);
            return;
        }

        // PASO 2: Selección de Departamento y Teclado PIN (Solo para la entidad ya validada)
        const isTeacher = verifiedCoId === 'admin';
        const isVipStep = verifiedCoId === 'vip_reader';
        const isStockGuestStep = String(verifiedCoId || '').startsWith('stock_guest:');
        const srvMeta = (typeof auth !== 'undefined' && typeof auth.getServerCompanyMeta === 'function') ? auth.getServerCompanyMeta() : null;
        const entityLabel = isTeacher 
            ? 'CLAUSTRO DOCENTE' 
            : (isVipStep ? 'LECTOR INVITADO · Órbita.' : (srvMeta?.name || state.data.companies[verifiedCoId]?.name || 'STARTUP'));

        el.innerHTML = `
        ${scanlineHtml}
        <main id="login-box" class="w-full max-w-md terminal-border bg-mars-card p-4 sm:p-6 glow-cyan animate-in fade-in zoom-in duration-300 transition-all mx-auto my-auto" style="max-width: 28rem;">
            ${loginAccessBarHtml}
            <!-- Sub-barra superior de navegación compacta -->
            <div class="flex flex-wrap justify-between items-center gap-2 border-b border-mars-border/60 pb-2 mb-2.5">
                <span class="text-[11px] font-mono text-mars-cyan uppercase tracking-wider flex items-center gap-1.5 min-w-0">
                    <span class="w-2 h-2 rounded-full bg-mars-cyan shrink-0" aria-hidden="true"></span>
                    Paso 2 de 2 · Puesto y PIN
                </span>
                <button type="button" onclick="auth.resetCompanyStep()" class="min-h-[44px] text-xs text-mars-magenta hover:text-white uppercase font-bold tracking-normal border border-mars-magenta/50 px-2.5 py-1 hover:bg-mars-magenta/20 transition-all whitespace-nowrap shrink-0">
                    [⬅ Cambiar]
                </button>
            </div>

            <!-- Logo centrado de alta visibilidad + Tarjeta de Entidad Verificada -->
            <div class="text-center mb-2.5">
                <img id="marsket-logo-step2" src="logo.png" alt="Logo oficial MARS-KET 2.0" width="60" height="60"
                    role="button" tabindex="0" aria-label="Logo MARS-KET 2.0 (doble pulsación para acceso docente)"
                    onclick="auth.handleLogoTrigger(event)"
                    style="touch-action: manipulation; width: clamp(48px, 7vh, 60px); height: clamp(48px, 7vh, 60px); aspect-ratio: 1/1;"
                    class="mx-auto mb-1.5 drop-shadow-[0_0_12px_rgba(0,240,255,0.75)] hover:drop-shadow-[0_0_20px_rgba(0,240,255,0.95)] transition-all duration-300 cursor-pointer select-none object-contain"
                    onerror="this.onerror=null;this.style.visibility='hidden';">
                <div class="bg-slate-900/90 border ${isTeacher ? 'border-mars-yellow' : 'border-mars-cyan'} py-1.5 px-3">
                    <p class="text-[10px] text-slate-400 uppercase tracking-widest font-mono">Entidad Verificada</p>
                    <h1 id="login-title" class="font-orbitron ${isTeacher ? 'text-mars-yellow' : 'text-mars-cyan'} text-sm sm:text-base tracking-wider uppercase font-black truncate">${this.escapeHTML(entityLabel)}</h1>
                </div>
            </div>

            <label for="login-role" class="text-xs text-slate-300 uppercase font-bold block mb-1">${isTeacher ? '1. Elige tu Perfil Docente' : (isVipStep ? '1. Acceso de Lectura' : (isStockGuestStep ? '1. Perfil Invitado de Bolsa' : '1. Elige tu Puesto en el Equipo'))}</label>
            <select id="login-role" onchange="auth.onRoleChange()" style="touch-action: manipulation; font-size: 16px;" class="w-full min-h-[44px] bg-slate-900 border border-mars-border p-2.5 text-xs sm:text-sm mb-3 outline-none focus:border-mars-cyan uppercase text-white font-bold transition-all"></select>
            
            <p class="text-[11px] text-slate-400 font-sans text-center mb-1.5">2. Introduce tu PIN de 4 cifras (entra solo al 4.º número)</p>
            <div class="flex justify-center gap-3 mb-3" role="status" aria-label="Indicador de dígitos de PIN introducidos">
                ${[1,2,3,4].map(() => `<div class="pin-dot w-3.5 h-3.5 rounded-full border-2 border-mars-cyan transition-all"></div>`).join('')}
                <span id="login-pin-status" class="sr-only" aria-live="polite">0 de 4 dígitos introducidos</span>
            </div>
            <div id="login-keypad" role="group" style="touch-action: manipulation;" aria-label="Teclado numérico de PIN (también admite teclado físico 0-9, Retroceso y Enter)" class="grid grid-cols-3 gap-2 max-w-[240px] mx-auto transition-all">
                ${[1,2,3,4,5,6,7,8,9].map(n => `<button type="button" aria-label="Dígito ${n}" onclick="auth.press('${n}')" style="touch-action: manipulation;" class="min-h-[44px] bg-slate-800 border border-slate-700 p-2.5 text-base font-bold text-white hover:bg-mars-cyan hover:text-mars-bg transition-all active:scale-95">${n}</button>`).join('')}
                <button type="button" aria-label="Borrar último dígito" title="Borrar último dígito" onclick="auth.backspace()" style="touch-action: manipulation;" class="min-h-[44px] bg-slate-800 border border-mars-magenta/50 p-2 text-mars-magenta text-base font-black hover:bg-mars-magenta hover:text-white transition-all active:scale-95">⌫</button>
                <button type="button" aria-label="Dígito 0" onclick="auth.press('0')" style="touch-action: manipulation;" class="min-h-[44px] bg-slate-800 border border-slate-700 p-2.5 text-base font-bold text-white hover:bg-mars-cyan hover:text-mars-bg transition-all active:scale-95">0</button>
                <button type="button" aria-label="Entrar" onclick="auth.verify()" style="touch-action: manipulation;" class="min-h-[44px] bg-mars-green/20 border border-mars-green text-mars-green p-2 text-xs font-black hover:bg-mars-green hover:text-mars-bg transition-all active:scale-95">ENTRAR</button>
            </div>
            <p class="text-[11px] text-slate-400 text-center font-sans mt-2.5">También funciona con teclado físico (0-9, Retroceso borra 1 dígito, Enter).</p>
            ${!isVipStep ? `<p class="text-[11px] text-slate-300 text-center font-sans mt-1">${isStockGuestStep ? '¿Olvidaste tu PIN? Solicítalo a Coordinación.' : '¿Olvidaste tu PIN? Pídelo a tu profesor.'}</p>` : ''}
            ${rgpdClauseHtml}
            ${offlineHtml}
        </main>`;
        setTimeout(() => {
            auth.updateRoleOptions();
            this.updateCalmButtonUI(this.isFocusCalmMode() ? 'calm' : 'standard');
            this.updateThemeButtonUI(this.isDayMode() ? 'day' : 'night');
            this.updateZoomButtonUI(localStorage.getItem('marsket_text_zoom') || 'normal');
        }, 30);
    },

    playLoginAnimation(role) {
        const container = document.getElementById('login-box');
        const title = document.getElementById('login-title');
        const keypad = document.getElementById('login-keypad');
        
        if (container) {
            container.classList.remove('glow-cyan', 'border-mars-border');
            container.classList.add('shadow-[0_0_20px_#00ff66]', 'border-mars-green');
        }
        if (title) {
            const roleLabelOk = (role === 'VIP_READER')
                ? 'LECTOR INVITADO'
                : (this.getDeptDisplayName ? this.getDeptDisplayName(role) : role.replace('_', ' '));
            title.innerText = `✅ ACCESO AUTORIZADO: ${String(roleLabelOk).toUpperCase()}`;
            title.classList.remove('text-mars-cyan', 'text-mars-yellow');
            title.classList.add('text-mars-green', 'glitch-text');
        }
        if (keypad) {
            keypad.classList.add('hidden');
        }
    },

    renderNotifications() {
        if (!state.user) return '';
        const co = state.data.companies[state.user.coId];
        if (!co) return '';
        
        co.notifications = co.notifications || [];
        const rawRole = String(state.user.role || '').toUpperCase();
        const normRawRole = rawRole === 'OPERACIONES' ? 'OPERACIONES_IA' : rawRole;
        const effectiveRole = (typeof this.getEffectiveRole === 'function' ? this.getEffectiveRole(co) : rawRole) || rawRole;
        const myNotifs = co.notifications.filter(n => {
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
        if (myNotifs.length === 0) return '';
        
        const renderNotifCard = (n) => {
            const isMedalNotif = String(n.id || '').startsWith('NOTIF-MEDAL-') || n.target?.view === 'medal_detail';
            let colors = 'border-mars-cyan bg-mars-cyan/10 text-mars-cyan';
            if (isMedalNotif) colors = 'border-amber-400 bg-amber-950/35 text-amber-200';
            else if (n.type === 'error') colors = 'border-mars-magenta bg-mars-magenta/10 text-mars-magenta';
            else if (n.type === 'success') colors = 'border-mars-green bg-mars-green/10 text-mars-green';
            else if (n.type === 'warning') colors = 'border-mars-yellow bg-mars-yellow/10 text-mars-yellow';

            const btnLabel = isMedalNotif
                ? `${typeof marsIcon === 'function' ? marsIcon('medal', 'w-3.5 h-3.5 shrink-0') : ''}<span>Ver Medalla →</span>`
                : `${typeof marsIcon === 'function' ? marsIcon('eye', 'w-3.5 h-3.5 shrink-0') : ''}<span>Ver Notificación →</span>`;

            return `
            <div class="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3 p-3 border ${colors} shadow-sm">
                <div class="flex flex-col min-w-0 flex-1">
                    <span class="text-xs font-bold uppercase leading-relaxed break-words">${this.escapeHTML(n.message)}</span>
                    <span class="text-xs text-slate-300 mt-1">${this.escapeHTML(n.date)}</span>
                </div>
                <div class="flex items-center gap-2 shrink-0 w-full sm:w-auto justify-end">
                    <button type="button" onclick="ui.openNotificationTarget('${this.escapeJsArg(n.id)}')" class="min-h-[44px] bg-black/70 border border-current text-white font-black px-3.5 py-1.5 text-xs uppercase hover:bg-white hover:text-black transition-all flex items-center gap-1.5 shadow-sm">${btnLabel}</button>
                    <button type="button" aria-label="Descartar notificación" onclick="ui.dismissNotification('${this.escapeJsArg(n.id)}')" class="w-11 h-11 min-h-[44px] min-w-[44px] flex items-center justify-center font-black hover:text-white transition-colors text-xs border border-current border-opacity-40 shrink-0" title="Descartar">✕</button>
                </div>
            </div>`;
        };

        const latestNotifHtml = renderNotifCard(myNotifs[0]);
        const extraNotifs = myNotifs.slice(1);
        const extraAccordionHtml = extraNotifs.length > 0 ? `
            <details class="bg-slate-950/90 border border-slate-800 rounded">
                <summary class="min-h-[44px] px-3 py-2 cursor-pointer text-xs font-mono text-amber-300 font-bold uppercase flex items-center justify-between select-none">
                    <span class="inline-flex items-center gap-1.5">${typeof marsIcon === 'function' ? marsIcon('bell', 'w-3.5 h-3.5 shrink-0') : ''}<span>Ver ${extraNotifs.length} aviso${extraNotifs.length > 1 ? 's' : ''} anterior${extraNotifs.length > 1 ? 'es' : ''} ▼</span></span>
                </summary>
                <div class="p-2 pt-0 space-y-2 border-t border-slate-800/80">
                    ${extraNotifs.map(renderNotifCard).join('')}
                </div>
            </details>` : '';

        return `<div class="mb-4 space-y-2 animate-in fade-in slide-in-from-top-4" role="region" aria-label="Notificaciones operativas">
            <div class="flex flex-wrap justify-between items-center gap-2 mb-1">
                <span class="text-xs font-mono uppercase text-slate-400">Avisos y Notificaciones (${myNotifs.length})</span>
                <button type="button" onclick="ui.dismissAllRoleNotifications()" class="min-h-[44px] bg-slate-900 border border-slate-700 text-slate-300 hover:text-white px-2.5 py-1 text-xs font-bold uppercase transition-all inline-flex items-center gap-1">${typeof marsIcon === 'function' ? marsIcon('trash', 'w-4 h-4') : ''}<span>Borrar Todos los Avisos</span></button>
            </div>
            ${latestNotifHtml}
            ${extraAccordionHtml}
        </div>`;
    },

    dismissNotification(id) {
        if (!state.user) return;
        const co = state.data.companies[state.user.coId];
        if (!co) return auth.logout();
        
        co.notifications = co.notifications || [];
        state.data.dismissedNotificationIds = state.data.dismissedNotificationIds || [];
        const rawRole = String(state.user.role || '').toUpperCase();
        const normRawRole = rawRole === 'OPERACIONES' ? 'OPERACIONES_IA' : rawRole;
        const effectiveRole = String((typeof this.getEffectiveRole === 'function' ? this.getEffectiveRole(co) : rawRole) || rawRole).toUpperCase();
        const notif = co.notifications.find(n => n.id === id);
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
                if (id && !state.data.dismissedNotificationIds.includes(String(id))) {
                    state.data.dismissedNotificationIds.push(String(id));
                }
            }
            notif.updatedAt = Date.now();
        }
        const medalMatch = String(id || '').match(/^NOTIF-MEDAL-([A-Z0-9]+_\d+)-/i);
        if (medalMatch && typeof this._markMedalsSeen === 'function') {
            const mCode = medalMatch[1].toUpperCase();
            this._markMedalsSeen(state.user.coId, rawRole, co, [{ code: mCode, ach: co.achievements?.[mCode] || { count: 1 } }], true);
            this.render();
            return;
        }
        co.updatedAt = Date.now();
        state.save(state.user.coId);
        this.render();
    },

    dismissAllRoleNotifications() {
        if (!state.user) return;
        const co = state.data.companies[state.user.coId];
        if (!co) return auth.logout();
        
        co.notifications = co.notifications || [];
        state.data.dismissedNotificationIds = state.data.dismissedNotificationIds || [];
        const rawRole = String(state.user.role || '').toUpperCase();
        const normRawRole = rawRole === 'OPERACIONES' ? 'OPERACIONES_IA' : rawRole;
        const effectiveRole = String((typeof this.getEffectiveRole === 'function' ? this.getEffectiveRole(co) : rawRole) || rawRole).toUpperCase();
        const medalItemsDismiss = [];
        (co.notifications || []).forEach(n => {
            if (!n) return;
            if (n.privateToRole) {
                const privRole = String(n.privateToRole).toUpperCase() === 'OPERACIONES' ? 'OPERACIONES_IA' : String(n.privateToRole).toUpperCase();
                if (privRole !== normRawRole) return;
                if (!n.read) {
                    n.read = true;
                    n.updatedAt = Date.now();
                    if (n.id && !state.data.dismissedNotificationIds.includes(String(n.id))) {
                        state.data.dismissedNotificationIds.push(String(n.id));
                    }
                }
                return;
            }
            const nRole = String(n.role || '').toUpperCase();
            const isForMe = (nRole === effectiveRole) || (nRole === rawRole) || (nRole === 'ALL') || (effectiveRole === 'OPERACIONES_IA' && nRole === 'OPERACIONES');
            if (!isForMe) return;
            const mMatch = String(n.id || '').match(/^NOTIF-MEDAL-([A-Z0-9]+_\d+)-/i);
            if (mMatch && !(n.readBy && n.readBy[rawRole])) {
                const mc = mMatch[1].toUpperCase();
                medalItemsDismiss.push({ code: mc, ach: co.achievements?.[mc] || { count: 1 } });
            }
            const auxDeptNorm = String(co.auxRoleDept || '').toUpperCase();
            const isSharedDeptWithAux = Boolean(auxDeptNorm) && ((nRole === effectiveRole && auxDeptNorm === effectiveRole) || (effectiveRole === 'OPERACIONES_IA' && nRole === 'OPERACIONES' && (auxDeptNorm === 'OPERACIONES_IA' || auxDeptNorm === 'OPERACIONES')));
            if (nRole === 'ALL' || isSharedDeptWithAux) {
                if (!(n.readBy && n.readBy[rawRole])) {
                    n.readBy = n.readBy || {};
                    n.readBy[rawRole] = true;
                    n.updatedAt = Date.now();
                }
            } else if (!n.read) {
                n.read = true;
                n.updatedAt = Date.now();
                if (n.id && !state.data.dismissedNotificationIds.includes(String(n.id))) {
                    state.data.dismissedNotificationIds.push(String(n.id));
                }
            }
        });
        if (medalItemsDismiss.length > 0 && typeof this._markMedalsSeen === 'function') {
            this._markMedalsSeen(state.user.coId, rawRole, co, medalItemsDismiss, true);
        }
        co.updatedAt = Date.now();
        state.save(state.user.coId);
        this.notify("🧹 Todos los avisos han sido descartados.", "info");
        this.render();
    },

    viewDossier(el) {
        if (!el || !state.user) return;
        
        let coId = state.user.coId;
        if (state.user.admin) {
            coId = this.dossierSelectedCo || Object.keys(state.data.companies)[0];
        }
        
        let co = state.data.companies[coId];
        if (!state.user.admin && !co) return auth.logout();
        if (state.user.admin && !co) {
            el.innerHTML = `<div class="p-6 text-center text-xs text-slate-300">No hay startups registradas.</div>`;
            return;
        }
        
        const tab = this.dossierTab || 'eval';
        const wrapper = document.createElement('div');
        
        let adminSelector = '';
        if (state.user.admin) {
            const isCoordDossier = Boolean(state.user?.isCoordinator || String(state.user?.role || '').toUpperCase().startsWith('COORD'));
            const dCls = this.currentClassFilter || 'ALL';
            const dClasses = isCoordDossier ? ['ALL', 'A', 'B', 'C', 'D', 'E', 'F', 'TEST'] : ['ALL', 'A', 'B', 'C', 'D', 'E', 'F'];
            const dossierCids = Object.keys(state.data.companies || {}).filter(k => {
                const item = state.data.companies[k];
                if (!item) return false;
                const isT = Boolean(item.isTestCompany || item.classGroup === 'TEST');
                if (!isCoordDossier && isT) return false;
                if (dCls === 'ALL') return !isT;
                return (item.classGroup || 'A') === dCls;
            }).sort((a, b) => String(state.data.companies[a]?.name || a).localeCompare(String(state.data.companies[b]?.name || b)));
            if (dossierCids.length > 0 && !dossierCids.includes(coId)) {
                coId = dossierCids[0];
                this.dossierSelectedCo = coId;
                co = state.data.companies[coId];
            }
            adminSelector = `
            <div class="mb-6 bg-slate-900 p-3 sm:p-4 border border-mars-border flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
                <div class="flex flex-col sm:flex-row items-start sm:items-center gap-2 sm:gap-3 w-full sm:w-auto flex-wrap">
                    <label for="dossier-class-select" class="text-amber-300 font-bold text-xs uppercase whitespace-nowrap">Clase:</label>
                    <select id="dossier-class-select" onchange="ui.setClassFilter(this.value)" class="min-h-[44px] bg-black border border-amber-500/60 text-amber-300 text-base sm:text-xs p-2.5 outline-none font-bold uppercase">
                        ${dClasses.map(c => `<option value="${c}" ${dCls===c?'selected':''}>${c === 'ALL' ? 'Todas (A-F)' : (c === 'TEST' ? 'Pruebas' : 'Clase ' + c)}</option>`).join('')}
                    </select>
                    <label for="dossier-co-select" class="text-mars-cyan font-bold text-xs uppercase whitespace-nowrap">Inspeccionando Dossier de:</label>
                    <select id="dossier-co-select" onchange="ui.dossierSelectedCo=this.value; ui.render()" class="min-h-[44px] bg-black border border-mars-cyan text-white text-base sm:text-xs p-2.5 outline-none w-full sm:w-auto font-bold uppercase">
                        ${dossierCids.map(k => `<option value="${this.escapeHTML(k)}" ${coId===k?'selected':''}>${this.escapeHTML(state.data.companies[k].name)} [Clase ${this.escapeHTML(state.data.companies[k].classGroup || 'A')}]</option>`).join('')}
                    </select>
                </div>
                <span class="text-xs text-mars-yellow uppercase font-bold">Modo Supervisión Docente</span>
            </div>`;
        }
        
        wrapper.innerHTML = `
        ${adminSelector}
        ${this.renderActiveContractTacticalBanner ? this.renderActiveContractTacticalBanner(co) : ''}
        <div role="tablist" aria-label="Secciones del Dossier Académico" class="flex flex-nowrap overflow-x-auto sm:flex-wrap sm:overflow-visible gap-1.5 sm:gap-2 mb-5 border-b border-mars-border pb-2.5">
            <button type="button" role="tab" aria-selected="${tab==='eval'}" onclick="ui.showDossierTab('eval')" class="shrink-0 whitespace-nowrap min-h-[44px] px-3 sm:px-4 py-2 text-[10px] sm:text-xs font-bold uppercase flex items-center justify-center gap-1 text-center leading-tight ${tab==='eval'?'bg-mars-cyan text-black':'bg-slate-900 text-slate-200 hover:text-white border border-slate-700'} transition-colors">${typeof marsIcon === 'function' ? marsIcon('bar-chart', 'w-4 h-4') : ''}<span class="sm:hidden">Evaluación</span><span class="hidden sm:inline">Evaluación Continua (100%)</span></button>
            <button type="button" role="tab" aria-selected="${tab==='docs'}" onclick="ui.showDossierTab('docs')" class="shrink-0 whitespace-nowrap min-h-[44px] px-3 sm:px-4 py-2 text-[10px] sm:text-xs font-bold uppercase flex items-center justify-center gap-1 text-center leading-tight ${tab==='docs'?'bg-mars-cyan text-black':'bg-slate-900 text-slate-200 hover:text-white border border-slate-700'} transition-colors">${typeof marsIcon === 'function' ? marsIcon('folder', 'w-4 h-4') : ''}<span class="sm:hidden">Bóveda</span><span class="hidden sm:inline">Bóveda de Entregables</span></button>
            <button type="button" role="tab" aria-selected="${tab==='cronograma'}" onclick="ui.showDossierTab('cronograma')" class="shrink-0 whitespace-nowrap min-h-[44px] px-3 sm:px-4 py-2 text-[10px] sm:text-xs font-bold uppercase flex items-center justify-center gap-1 text-center leading-tight ${tab==='cronograma'?'bg-mars-cyan text-black':'bg-slate-900 text-slate-200 hover:text-white border border-slate-700'} transition-colors">${typeof marsIcon === 'function' ? marsIcon('calendar', 'w-4 h-4') : ''}<span>Cronograma</span></button>
        </div>
        <div id="dossier-content" class="w-full"></div>
        `;
        el.appendChild(wrapper);
        this.renderDossierContent(tab, coId, wrapper.querySelector('#dossier-content'));
    },

    showDossierTab(tab) {
        if (!state.user?.admin) {
            this.roleDeliverablesSection = tab === 'cronograma' ? 'cronograma' : (tab === 'eval' ? 'grades' : 'deliverables');
            this.current = 'role_deliverables';
            this.render();
            return;
        }
        this.dossierTab = tab;
        this.render();
    },

    getCriterionForDocKey(docKey) {
        if (!docKey) return null;
        const map = {
            preliminaryReport: { subject: 'FYQ', critId: 'c1' },
            hoja_taller_fyq: { subject: 'FYQ', critId: 'c_ws' },
            technicalReport: { subject: 'FYQ', critId: 'c2' },
            flightDiary_f2: { subject: 'FYQ', critId: 'c4' },
            flightDiary_f3: { subject: 'FYQ', critId: 'c5' },
            budgetInitial: { subject: 'ECO', critId: 'c2' },
            budgetPostProto: { subject: 'ECO', critId: 'c4' },
            balanceSheet: { subject: 'ECO', critId: 'c3' },
            incomeStatement: { subject: 'ECO', critId: 'c5' },
            brandIdentity_dec: { subject: 'LYE', critId: 'c1' },
            brandIdentity_apr: { subject: 'LYE', critId: 'c2' },
            businessModelDoc: { subject: 'LYE', critId: 'c3' },
            businessModelCanvas: { subject: 'LYE', critId: 'c4' },
            decisionDiary_dec: { subject: 'LYE', critId: 'c5' },
            decisionDiary_apr: { subject: 'LYE', critId: 'c6' },
            investorDossier: { subject: 'LEN', critId: 'c2' },
            lenPressRelease: { subject: 'LEN', critId: 'c3' },
            lenAd: { subject: 'LEN', critId: 'c4' },
            lenReportage: { subject: 'LEN', critId: 'c5' },
            lenNews: { subject: 'LEN', critId: 'c6' },
            goniometerEvidence: { subject: 'MAT', critId: 'c1' },
            mathReportDist: { subject: 'MAT', critId: 'c2' },
            mathReportTwoPoints: { subject: 'MAT', critId: 'c3' },
            mathReportFinal: { subject: 'MAT', critId: 'c4' }
        };
        return map[docKey] || null;
    },

    buildStudentRubricModalHtml(co, subject, critId) {
        const rubric = typeof this.getStructuredRubric === 'function' ? this.getStructuredRubric(subject, critId) : null;
        if (!rubric || !Array.isArray(rubric.items)) {
            return `<div class="p-4 text-xs text-slate-300 font-mono">No hay rúbrica estructurada configurada para este criterio.</div>`;
        }
        const gradeObj = co?.grades?.[subject] || {};
        const breakdown = gradeObj.rubricBreakdowns?.[critId] || null;
        const critScore = gradeObj.scores?.[critId];
        const hasScore = critScore !== undefined && critScore !== null && critScore !== '' && Number.isFinite(Number(critScore));

        const levelMeta = [
            { key: 'l1', label: '0–5' },
            { key: 'l2', label: '5–7' },
            { key: 'l3', label: '7–9' },
            { key: 'l4', label: '9–10' }
        ];

        const bannerHtml = hasScore
            ? `<div class="p-3.5 rounded border ${Number(critScore) >= 5 ? 'bg-emerald-950/50 border-emerald-500/60 text-emerald-200' : 'bg-red-950/50 border-mars-magenta/60 text-red-300'} flex items-center justify-between gap-3 flex-wrap">
                <div>
                    <div class="text-[10px] font-mono uppercase opacity-80">Evaluación Docente Registrada</div>
                    <div class="text-sm font-orbitron font-black uppercase">${this.escapeHTML(rubric.title || subject)}</div>
                </div>
                <div class="text-xl font-orbitron font-black font-mono">${Number(critScore).toFixed(2).replace('.', ',')} / 10</div>
               </div>`
            : `<div class="p-3.5 rounded border bg-cyan-950/35 border-mars-cyan/50 text-cyan-100">
                <div class="text-[10px] font-mono uppercase text-mars-cyan font-bold">Guía de Evaluación · Solo Lectura</div>
                <div class="text-sm font-orbitron font-black uppercase text-white mt-0.5">${this.escapeHTML(rubric.title || subject)}</div>
                <p class="text-xs text-slate-300 mt-1">Así se calificará este entregable. Revisa los niveles de exigencia antes de enviar tu enlace.</p>
               </div>`;

        let lastSection = '';
        const itemsHtml = rubric.items.map(item => {
            let sectionHtml = '';
            if (item.section && item.section !== lastSection) {
                lastSection = item.section;
                sectionHtml = `<div class="text-[11px] font-mono font-black uppercase tracking-wider px-2.5 py-1.5 rounded bg-slate-800/90 text-mars-cyan border border-slate-700">${this.escapeHTML(item.section)}</div>`;
            }

            const bdItem = breakdown?.items?.[item.id] || null;
            const isPointsMode = Boolean(!item.isBonus && (item.inputMode === 'points' || (Array.isArray(item.customLevels) && item.customLevels.length > 0)));
            const maxPts = item.isBonus
                ? Number(item.bonusMaxPts || 1)
                : (Number(item.weightPct || 0) > 0
                    ? Math.round((Number(item.weightPct) * 10 + Number.EPSILON)) / 100
                    : Number(item.maxPoints || 0));
            const weightLabel = item.isBonus
                ? `⭐ EXTRA +${Number(item.bonusMaxPts || 1)} pt`
                : `${Number(item.weightPct || 0)}% · máx. ${maxPts.toFixed(2).replace('.', ',')} pt`;
            const achievedText = bdItem
                ? (item.isBonus
                    ? `+${Number(bdItem.score || 0).toFixed(2).replace('.', ',')} pt`
                    : (isPointsMode
                        ? `${(Math.round(((Number(bdItem.score || 0) / 10) * maxPts + Number.EPSILON) * 100) / 100).toFixed(2).replace('.', ',')} / ${maxPts.toFixed(2).replace('.', ',')} pt`
                        : `${Number(bdItem.score || 0).toFixed(2).replace('.', ',')} / 10`))
                : '';
            const achievedPill = bdItem
                ? `<span class="text-xs font-mono font-black px-2.5 py-1 rounded bg-mars-cyan text-black">${achievedText}</span>`
                : '';

            const hasCustomLevels = isPointsMode && Array.isArray(item.customLevels) && item.customLevels.length > 0;
            const lv = item.levels || {};
            const bodyContentHtml = hasCustomLevels
                ? `<div class="grid grid-cols-1 sm:grid-cols-3 gap-2">${item.customLevels.map(cl => {
                    const isHit = bdItem && bdItem.level === cl.key;
                    return `
                    <div class="p-2.5 rounded border text-[11px] font-sans ${isHit ? 'border-mars-cyan bg-cyan-950/50 text-white shadow-[0_0_8px_rgba(0,240,255,0.2)]' : 'border-slate-800 bg-black/50 text-slate-300'}">
                        <div class="flex items-center justify-between gap-1 mb-1">
                            <span class="font-mono font-black uppercase text-[10px] ${isHit ? 'text-mars-cyan' : 'text-slate-400'}">${this.escapeHTML(cl.label)} (${String(cl.pts).replace('.', ',')} pt)</span>
                            ${isHit ? '<span class="text-[10px] font-mono font-black text-emerald-300 uppercase">✓ Tu nivel</span>' : ''}
                        </div>
                        <p class="leading-snug">${this.escapeHTML(cl.desc || 'Sin descripción')}</p>
                    </div>`;
                }).join('')}</div>`
                : (isPointsMode && item.description
                    ? `<p class="p-2.5 rounded border border-slate-800 bg-black/50 text-[11px] font-sans text-slate-200 leading-snug">${this.escapeHTML(item.description)}</p>`
                    : `<div class="grid grid-cols-1 sm:grid-cols-2 gap-2">${levelMeta.map(m => {
                        const isHit = bdItem && bdItem.level === m.key;
                        return `
                        <div class="p-2.5 rounded border text-[11px] font-sans ${isHit ? 'border-mars-cyan bg-cyan-950/50 text-white shadow-[0_0_8px_rgba(0,240,255,0.2)]' : 'border-slate-800 bg-black/50 text-slate-300'}">
                            <div class="flex items-center justify-between gap-1 mb-1">
                                <span class="font-mono font-black uppercase text-[10px] ${isHit ? 'text-mars-cyan' : 'text-slate-400'}">${m.label}</span>
                                ${isHit ? '<span class="text-[10px] font-mono font-black text-emerald-300 uppercase">✓ Tu nivel</span>' : ''}
                            </div>
                            <p class="leading-snug">${this.escapeHTML(lv[m.key] || 'Sin descripción')}</p>
                        </div>`;
                    }).join('')}</div>`);

            return `
            ${sectionHtml}
            <div class="p-3 bg-slate-900/70 border border-slate-800 rounded space-y-2.5">
                <div class="flex items-center justify-between gap-2 flex-wrap">
                    <div class="min-w-0">
                        <div class="text-xs font-bold text-white uppercase">${this.escapeHTML(item.title)}</div>
                        <span class="inline-block mt-1 text-[10px] font-mono font-bold px-2 py-0.5 rounded ${item.isBonus ? 'bg-amber-950/80 text-amber-300 border border-amber-500/50' : 'bg-slate-800 text-mars-cyan border border-slate-700'}">${weightLabel}</span>
                    </div>
                    ${achievedPill}
                </div>
                ${bodyContentHtml}
            </div>`;
        }).join('');

        const globalScaleHtml = Array.isArray(rubric.globalScale) && rubric.globalScale.length > 0 ? `
            <div class="p-3 rounded border border-slate-800 bg-slate-950/90 space-y-2">
                <div class="text-[10px] font-mono font-bold uppercase text-slate-400 inline-flex items-center gap-1.5">${typeof marsIcon === 'function' ? marsIcon('bar-chart', 'w-3.5 h-3.5 shrink-0') : ''}<span>Escala de valoración global</span></div>
                <div class="grid grid-cols-1 sm:grid-cols-2 gap-1.5 text-[11px] font-sans">
                    ${rubric.globalScale.map(s => {
                        const hit = hasScore && Number(critScore) >= Number(s.min) && Number(critScore) <= Number(s.max);
                        return `
                        <div class="px-2.5 py-1.5 rounded border ${hit ? 'border-mars-cyan bg-cyan-950/40 text-white font-semibold' : 'border-slate-800 bg-black/50 text-slate-300'}">
                            <span class="font-mono font-black ${hit ? 'text-mars-cyan' : 'text-slate-200'}">${this.escapeHTML(s.label)}:</span>
                            <span> ${this.escapeHTML(s.text)}</span>
                        </div>`;
                    }).join('')}
                </div>
            </div>` : '';

        return `<div class="space-y-3 font-sans">${bannerHtml}<div class="space-y-2.5">${itemsHtml}</div>${globalScaleHtml}</div>`;
    },

    openStudentRubricModal(targetCoId, subject, critId) {
        if (!state.user) return;
        const safeCid = state.user.admin ? targetCoId : state.user.coId;
        const co = state.data?.companies?.[safeCid];
        if (!co) return;
        const rubric = typeof this.getStructuredRubric === 'function' ? this.getStructuredRubric(subject, critId) : null;
        if (!rubric) return this.notify('Rúbrica no disponible todavía.', 'info');
        const html = this.buildStudentRubricModalHtml(co, subject, critId);
        this.showModal(`📋 ${this.escapeHTML(rubric.title || subject)}`, html, '', 'max-w-3xl');
    },

    renderDossierEvalHtml(targetCoId) {
        const co = state.data.companies[targetCoId];
        if (!co) return '';

        const weights = (typeof ui !== 'undefined' && typeof ui.getGlobalWeights === 'function')
            ? ui.getGlobalWeights()
            : (typeof GLOBAL_WEIGHTS !== 'undefined' ? GLOBAL_WEIGHTS : { FYQ: 0.25, LYE: 0.40, LEN: 0.15, ECO: 0.10, MAT: 0.05, ING: 0.05 });
        const subjects = ['FYQ', 'LYE', 'LEN', 'ECO', 'MAT', 'ING'];
        
        const actaStats = (typeof this.computeCompanyActaEvalStats === 'function')
            ? this.computeCompanyActaEvalStats(co, weights)
            : (() => {
                let weightedTotal = 0;
                let evaluatedWeight = 0;
                subjects.forEach(sub => {
                    const g = (co.grades && co.grades[sub]) ? co.grades[sub] : null;
                    const w = weights[sub] || 0;
                    if (g && g.final !== null && g.final !== undefined) {
                        weightedTotal += Number(g.final) * w;
                        evaluatedWeight += w;
                    }
                });
                const pct = Math.min(100, Math.round(evaluatedWeight * 1000) / 10);
                return {
                    weightedTotal,
                    evaluatedWeight,
                    pctEvalLabel: Number.isInteger(pct) ? `${pct}%` : `${pct.toFixed(1).replace('.', ',')}%`,
                    partialAvg: evaluatedWeight > 0 ? (weightedTotal / evaluatedWeight) : null
                };
            })();

        const weightedSum = actaStats.weightedTotal;
        const evaluatedWeightSum = actaStats.evaluatedWeight;
        const hasAnyGrade = evaluatedWeightSum > 0;
        const globalNoteDisplay = hasAnyGrade ? weightedSum.toFixed(2) : '--';
        const progressLabel = actaStats.pctEvalLabel || `${Math.round(evaluatedWeightSum * 100)}%`;
        const partialAvgHtml = (hasAnyGrade && evaluatedWeightSum < 0.9999 && actaStats.partialAvg !== null)
            ? `<span class="block text-[11px] text-slate-300 font-mono">Media parcial: ${actaStats.partialAvg.toFixed(2)} / 10</span>`
            : '';
        const formulaLabel = subjects.map(s => `${s} (${Math.round((weights[s] || 0) * 100)}%)`).join(' + ');

        let html = `
        <div class="terminal-border bg-mars-card p-5 mb-6 border-l-4 border-l-mars-yellow flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
            <div>
                <h3 class="font-orbitron text-mars-yellow text-sm uppercase tracking-widest font-black">Calificación Global Ponderada del Proyecto</h3>
                <p class="text-xs text-slate-300 uppercase mt-1">Fórmula Oficial: ${this.escapeHTML(formulaLabel)}</p>
            </div>
            <div class="flex items-center gap-4 bg-black px-4 py-2.5 border border-mars-border self-end sm:self-center">
                <div class="text-right">
                    <span class="block text-xs text-slate-300 uppercase font-bold">Peso Evaluado: ${progressLabel}</span>
                    <span class="text-xs text-mars-cyan font-bold uppercase">Nota Acumulada</span>
                    ${partialAvgHtml}
                </div>
                <span class="text-2xl sm:text-3xl font-orbitron font-black ${hasAnyGrade ? 'text-mars-green' : 'text-slate-400'}">${globalNoteDisplay}</span>
            </div>
        </div>
        ${evaluatedWeightSum === 0 ? `<div class="bg-slate-900 border border-mars-cyan/30 p-3 text-xs text-slate-300 font-mono mb-6">ℹ️ Las calificaciones del proyecto comenzarán a reflejarse tras la entrega y evaluación de los primeros hitos de Diciembre.</div>` : ''}
        <div class="grid grid-cols-1 md:grid-cols-2 gap-6 w-full">`;
        
        subjects.forEach(sub => {
            const config = RUBRIC_CONFIG[sub];
            if (!config) return;
            const grade = (co.grades && co.grades[sub]) ? co.grades[sub] : { scores: {}, feedback: '', final: null };
            const subWeightPct = Math.round((weights[sub] || 0) * 100);
            const criteriaRows = config.criteria.map(c => {
                const hasStruct = typeof this.getStructuredRubric === 'function' && Boolean(this.getStructuredRubric(sub, c.id));
                const hasBd = Boolean(grade.rubricBreakdowns?.[c.id]);
                const rBtn = hasStruct
                    ? `<button type="button" onclick="ui.openStudentRubricModal('${this.escapeJsArg(targetCoId)}', '${this.escapeJsArg(sub)}', '${this.escapeJsArg(c.id)}')" class="min-h-[44px] inline-flex items-center gap-1 px-3 py-1 text-[10px] font-mono font-bold uppercase rounded border transition-colors ${hasBd ? 'bg-emerald-950/70 border-emerald-400/60 text-emerald-200 hover:bg-emerald-400 hover:text-black' : 'bg-mars-pink/15 border-mars-pink/60 text-mars-pink-soft hover:bg-mars-pink hover:text-white'}">${typeof marsIcon === 'function' ? marsIcon(hasBd ? 'bar-chart' : 'clipboard-list', 'w-3.5 h-3.5 shrink-0') : ''}<span>${hasBd ? 'Desglose' : 'Rúbrica'}</span></button>`
                    : '';
                return `
                <div class="flex justify-between items-center text-xs uppercase w-full border-b border-slate-800/60 pb-1.5 gap-2">
                    <span class="text-slate-300 pr-2 flex-1">${this.escapeHTML(c.name)} (${Number((c.weight*100).toFixed(1))}%)</span>
                    <div class="flex items-center gap-2 shrink-0">
                        ${rBtn}
                        <span class="font-mono font-bold ${grade.scores && grade.scores[c.id] !== undefined ? 'text-white' : 'text-slate-400'}">${grade.scores && grade.scores[c.id] !== undefined ? this.escapeHTML(grade.scores[c.id]) : '-'}</span>
                    </div>
                </div>`;
            }).join('');
            
            html += `
            <div class="terminal-border bg-mars-card p-4 border-t-2 border-t-mars-cyan w-full flex flex-col justify-between">
                <div>
                    <div class="flex justify-between items-center mb-3 border-b border-mars-border/50 pb-2 gap-2">
                        <div>
                            <h3 class="font-orbitron text-mars-cyan text-xs sm:text-sm uppercase">${this.escapeHTML(config.name)}</h3>
                            <span class="text-xs bg-mars-cyan/10 text-mars-cyan border border-mars-cyan/40 px-2 py-0.5 font-bold uppercase inline-block mt-1">Peso en la nota final: ${subWeightPct}%</span>
                        </div>
                        <span class="text-xl font-mono font-black ${grade.final !== null && grade.final !== undefined ? 'text-mars-green' : 'text-slate-400'}">${grade.final !== null && grade.final !== undefined ? Number(grade.final).toFixed(2) : '--'}</span>
                    </div>
                    <div class="hidden sm:block space-y-2 mb-3 w-full">
                        ${criteriaRows}
                    </div>
                </div>
                <div class="flex flex-col gap-2">
                    <button type="button" onclick="ui.inspectRubricDrawer('${this.escapeJsArg(targetCoId)}', '${sub}')" class="sm:hidden min-h-[44px] w-full bg-slate-900 border border-mars-cyan/60 text-mars-cyan font-black uppercase text-xs py-2 px-3 hover:bg-mars-cyan hover:text-black transition-all inline-flex items-center justify-center gap-1.5">
                        ${typeof marsIcon === 'function' ? marsIcon('search', 'w-4 h-4 shrink-0') : ''}<span>INSPECCIONAR DESGLOSE RÚBRICA</span>
                    </button>
                    ${grade.feedback ? `<div class="bg-black p-3 border border-slate-700 text-xs text-slate-200 italic w-full mt-1 break-words"><span class="text-mars-yellow font-bold not-italic block mb-1 uppercase text-xs">Feedback Docente:</span>"${this.escapeHTML(grade.feedback)}"</div>` : '<div class="text-xs text-slate-400 italic uppercase mt-1">Sin observaciones registradas todavía.</div>'}
                </div>
            </div>`;
        });
        html += `</div>`;
        return html;
    },

    renderDossierContent(tab, coId, containerOverride = null) {
        const container = containerOverride || document.getElementById('dossier-content');
        if (!container || !state.user) return; 
        
        // Blindaje FASE 4: Un alumno jamás puede inspeccionar otro coId distinto al de su sesión congelada
        const targetCoId = state.user.admin ? (coId || Object.keys(state.data.companies)[0]) : state.user.coId;
        const co = state.data.companies[targetCoId];
        if (!state.user.admin && !co) return auth.logout();
        if (!co) return;
        
        if (tab === 'cronograma') {
            container.innerHTML = this.renderCronogramaSection ? this.renderCronogramaSection(targetCoId) : '';
            return;
        }

        if(tab === 'eval') {
            container.innerHTML = this.renderDossierEvalHtml(targetCoId);
        } else {
            // MÓDULO B (v1.0.19): Bóveda de Entregables con Acordeones por Fase (Milestone Collapsible) y Detalle Bajo Demanda (Bottom-Sheet Drawer)
            const docs = co.deliverables || {};
            const defs = typeof DELIVERABLES_DEF !== 'undefined' ? DELIVERABLES_DEF : [];
            const isAdmin = Boolean(state.user && state.user.admin);
            const activeDefs = (!isAdmin)
                ? defs.filter(d => {
                    const p = ui.getDeliverablePhase ? ui.getDeliverablePhase(d.key) : (d.phase || 'I');
                    return ui.isPhaseUnlocked(p, co) && !ui.isDeliverableLocked(d.key, co);
                })
                : defs;
            const deliveredCount = activeDefs.filter(d => docs[d.key] && docs[d.key].status === 'DELIVERED_TO_TEACHER').length;
            const activeGroup = this.activeMilestoneGroup || 'PHASE_I';
            const isCEO = state.user && this.getEffectiveRole(co) === 'CEO';

            const pDefs = typeof PROJECT_PHASES_DEF !== 'undefined' ? PROJECT_PHASES_DEF : {};
            const phSched = (typeof this.getOfficialPhaseSchedule === 'function') ? this.getOfficialPhaseSchedule() : null;
            const fmtPhDate = (iso, fallback) => {
                if (!iso || !/^\d{4}-\d{2}-\d{2}$/.test(iso)) return fallback;
                const [y, m, d] = iso.split('-');
                return `${d}/${m}/${y}`;
            };
            const d1 = fmtPhDate(phSched?.I?.start, '02/11/2026');
            const d2 = fmtPhDate(phSched?.II?.start, '15/12/2026');
            const d3 = fmtPhDate(phSched?.III?.start, '15/02/2027');
            const d4 = fmtPhDate(phSched?.IV?.start, '31/03/2027');
            const milestonePhases = [
                {
                    id: 'PHASE_I',
                    phaseCode: 'I',
                    title: pDefs.I ? pDefs.I.name : 'FASE I: PREPARACIÓN, IDENTIDAD Y PRESUPUESTO INICIAL',
                    desc: pDefs.I ? pDefs.I.desc : '',
                    badge: `FASE I // INICIO: ${d1}`,
                    openDate: d1,
                    accent: 'border-mars-cyan text-mars-cyan'
                },
                {
                    id: 'PHASE_II',
                    phaseCode: 'II',
                    title: pDefs.II ? pDefs.II.name : 'FASE II: ANÁLISIS MATEMÁTICO Y LANZAMIENTOS DE PRUEBA',
                    desc: pDefs.II ? pDefs.II.desc : '',
                    badge: `FASE II // INICIO: ${d2}`,
                    openDate: d2,
                    accent: 'border-mars-yellow text-mars-yellow'
                },
                {
                    id: 'PHASE_III',
                    phaseCode: 'III',
                    title: pDefs.III ? pDefs.III.name : 'FASE III: DOCUMENTACIÓN TÉCNICA, BALANCE Y MODELO DE NEGOCIO',
                    desc: pDefs.III ? pDefs.III.desc : '',
                    badge: `FASE III // INICIO: ${d3}`,
                    openDate: d3,
                    accent: 'border-slate-700 text-cyan-300'
                },
                {
                    id: 'PHASE_IV',
                    phaseCode: 'IV',
                    title: pDefs.IV ? pDefs.IV.name : 'FASE IV: CIERRE FORMAL, DOSSIER DE INVERSIÓN Y CUENTA DE RESULTADOS',
                    desc: pDefs.IV ? pDefs.IV.desc : '',
                    badge: `FASE IV // INICIO: ${d4}`,
                    openDate: d4,
                    accent: 'border-mars-magenta text-mars-magenta'
                }
            ];

            const accordionsHtml = milestonePhases.map(phase => {
                const isUnlocked = ui.isPhaseUnlocked(phase.phaseCode, co);
                let phaseDefs = defs.filter(d => (ui.getDeliverablePhase ? ui.getDeliverablePhase(d.key) : (d.phase || 'I')) === phase.phaseCode);
                if (!isAdmin) {
                    phaseDefs = phaseDefs.filter(def => !ui.isDeliverableLocked(def.key, co));
                }

                if (!isUnlocked && !isAdmin) {
                    return `
                    <div class="terminal-border bg-mars-card border-l-4 border-slate-700 p-4 bg-slate-950/70 opacity-60">
                        <div class="flex items-center justify-between gap-3 flex-wrap">
                            <div>
                                <div class="flex items-center gap-2 flex-wrap mb-1">
                                    <span class="text-xs font-black uppercase px-2 py-0.5 border border-slate-700 bg-black text-slate-400 inline-flex items-center gap-1">${typeof marsIcon === 'function' ? marsIcon('lock', 'w-3.5 h-3.5 shrink-0') : ''}<span>FASE ${phase.phaseCode} // BLOQUEADA</span></span>
                                    <span class="text-xs text-slate-400 font-mono font-bold uppercase">APERTURA OFICIAL: ${phase.openDate}</span>
                                </div>
                                <h4 class="font-orbitron font-bold text-xs sm:text-sm text-slate-400 uppercase tracking-wider">${this.escapeHTML(phase.title)}</h4>
                                ${phase.desc ? `<p class="text-[11px] text-slate-500 mt-0.5 line-clamp-1">${this.escapeHTML(phase.desc)}</p>` : ''}
                            </div>
                            <span class="text-slate-500 font-mono font-bold text-xs px-2.5 py-1 border border-slate-800 bg-black inline-flex items-center gap-1">${typeof marsIcon === 'function' ? marsIcon('lock', 'w-3.5 h-3.5 shrink-0') : ''}<span>PRÓXIMAMENTE</span></span>
                        </div>
                    </div>`;
                }

                const phaseDelivered = phaseDefs.filter(d => docs[d.key] && docs[d.key].status === 'DELIVERED_TO_TEACHER').length;
                const isExpanded = activeGroup === phase.id;

                const itemsHtml = phaseDefs.map(def => {
                    const docKey = def.key;
                    const docObj = docs[def.key];
                    const st = docObj ? (docObj.status || 'DELIVERED_TO_TEACHER') : null;
                    const sched = (state.data.config?.deliverableSchedule && state.data.config.deliverableSchedule[docKey]) || {};
                    const openDate = sched.openDate || def.defaultOpenDate;
                    const isLocked = this.isDeliverableLocked(def.key, co);
                    const dlDate = sched.deadline || (state.data.config?.deadlines && state.data.config.deadlines[def.key]) ? (sched.deadline || state.data.config.deadlines[def.key]) : def.defaultDate;
                    const isDocDelivered = Boolean(docObj && docObj.driveUrl && st !== 'CEO_REVISION' && st !== 'DEVUELTO_A_TECNICO' && !docObj.returnByTeacher);
                    const dlStatus = this.getDeadlineStatus(dlDate, isDocDelivered);

                    const lockBadge = this.getDeliverableLockBadgeHtml
                        ? this.getDeliverableLockBadgeHtml(def.key, co, docObj)
                        : (isLocked
                            ? `<span class="text-xs font-mono font-bold text-mars-yellow bg-mars-yellow/10 border border-mars-yellow/30 px-2 py-0.5 rounded inline-flex items-center gap-1">${typeof marsIcon === 'function' ? marsIcon('lock', 'w-3.5 h-3.5 shrink-0') : ''}<span>BLOQUEADO HASTA ${new Date(openDate).toLocaleString()}</span></span>`
                            : `<span class="text-xs font-mono font-bold text-mars-green bg-mars-green/10 border border-mars-green/30 px-2 py-0.5 rounded inline-flex items-center gap-1">${typeof marsDot === 'function' ? marsDot('green') : ''}<span>ACTIVO / EN PLAZO</span></span>`);

                    let pipelineBadge = `<span class="text-xs font-bold uppercase text-slate-300 bg-black border border-slate-700 px-2 py-0.5 inline-flex items-center gap-1">${typeof marsIcon === 'function' ? marsIcon('clock', 'w-3.5 h-3.5 shrink-0') : ''}<span>PENDIENTE</span></span>`;
                    let borderColor = isLocked ? 'border-mars-yellow/40' : 'border-slate-800';

                    if (st === 'EN_TALLER_OPERARIO') {
                        pipelineBadge = `<span class="text-xs font-black uppercase text-cyan-300 bg-slate-900/90 border border-slate-700 px-2 py-0.5 inline-flex items-center gap-1">${typeof marsIcon === 'function' ? marsIcon('settings', 'w-3.5 h-3.5 shrink-0') : ''}<span>EN TALLER</span></span>`;
                        borderColor = 'border-slate-700';
                    } else if (st === 'SUBMITTED_TO_CEO') {
                        pipelineBadge = `<span class="text-xs font-black uppercase text-mars-yellow bg-mars-yellow/20 border border-mars-yellow px-2 py-0.5 inline-flex items-center gap-1">${typeof marsDot === 'function' ? marsDot('yellow') : ''}<span>EN REVISIÓN CEO</span></span>`;
                        borderColor = 'border-mars-yellow/60';
                    } else if (st === 'CEO_REVISION' || st === 'DEVUELTO_A_TECNICO') {
                        const isTeacher = !!docObj?.returnByTeacher;
                        pipelineBadge = isTeacher
                            ? `<span class="text-xs font-black uppercase text-mars-magenta bg-mars-magenta/20 border border-mars-magenta px-2 py-0.5 inline-flex items-center gap-1">${typeof marsIcon === 'function' ? marsIcon('alert-triangle', 'w-3.5 h-3.5 shrink-0') : ''}<span>SUBSANACIÓN DOCENTE</span></span>`
                            : `<span class="text-xs font-black uppercase text-mars-magenta bg-mars-magenta/20 border border-mars-magenta px-2 py-0.5 inline-flex items-center gap-1">${typeof marsDot === 'function' ? marsDot('red') : ''}<span>DEVUELTO / SUBSANAR</span></span>`;
                        borderColor = 'border-mars-magenta/60';
                    } else if (st === 'DELIVERED_TO_TEACHER') {
                        pipelineBadge = docObj?.autoEscalatedByDeadline
                            ? `<span class="text-xs font-black uppercase text-amber-300 bg-amber-500/20 border border-amber-400/60 px-2 py-0.5 inline-flex items-center gap-1">${typeof marsIcon === 'function' ? marsIcon('zap', 'w-3.5 h-3.5 shrink-0') : ''}<span>ELEVADO POR PLAZO</span></span>`
                            : `<span class="text-xs font-black uppercase text-mars-green bg-mars-green/20 border border-mars-green px-2 py-0.5 inline-flex items-center gap-1">${typeof marsDot === 'function' ? marsDot('green') : ''}<span>ENTREGADO A DOCENTE</span></span>`;
                        borderColor = docObj?.autoEscalatedByDeadline ? 'border-amber-400/60' : 'border-mars-green/60';
                    }

                    const templateBtn = this.renderDocTemplateBtn(def.key);

                    let ceoDirectActions = '';
                    const safeDocKeyJs = this.escapeJsArg(docKey);
                    const isDeptOwnedDoc = String(def.role || '').toUpperCase() !== 'CEO';
                    if (isCEO && docObj && st === 'SUBMITTED_TO_CEO') {
                        ceoDirectActions = `
                        <div class="flex flex-col sm:flex-row items-stretch sm:items-center gap-2 w-full sm:w-auto shrink-0">
                            <button type="button" onclick="ui.approveDeliverableByCEO('${safeDocKeyJs}')" class="min-h-[44px] bg-mars-green text-black font-black uppercase text-xs px-3 py-1.5 hover:bg-white transition-all shadow-sm" title="Aprobar y Elevar a Evaluación Docente">[ ✓ VISAR ]</button>
                            <button type="button" onclick="ui.modalCeoReturnDeliverable('${safeDocKeyJs}')" class="min-h-[44px] bg-mars-magenta/20 border border-mars-magenta text-mars-magenta font-black uppercase text-xs px-3 py-1.5 hover:bg-mars-magenta hover:text-white transition-all inline-flex items-center justify-center gap-1" title="Devolver para Subsanación">${typeof marsIcon === 'function' ? marsIcon('alert-triangle', 'w-3.5 h-3.5 shrink-0') : ''}<span>DEVOLVER PARA SUBSANACIÓN</span></button>
                        </div>`;
                    } else if (isCEO && docObj && (st === 'CEO_REVISION' || st === 'DEVUELTO_A_TECNICO') && docObj.returnByTeacher) {
                        ceoDirectActions = `
                        <div class="flex flex-col sm:flex-row items-stretch sm:items-center gap-2 w-full sm:w-auto shrink-0">
                            <button type="button" onclick="ui.modalCeoResubmitDeliverable('${safeDocKeyJs}')" class="min-h-[44px] bg-amber-400 text-black font-black uppercase text-xs px-3 py-1.5 hover:bg-white transition-all shadow-sm inline-flex items-center justify-center gap-1" title="Confirmar corrección y reenviar al docente">${typeof marsIcon === 'function' ? marsIcon('refresh', 'w-3.5 h-3.5 shrink-0') : ''}<span>REENVIAR SUBSANADO</span></button>
                            ${isDeptOwnedDoc ? `<button type="button" onclick="ui.modalCeoReturnDeliverable('${safeDocKeyJs}')" class="min-h-[44px] bg-slate-900 border border-amber-400/60 text-amber-200 font-bold uppercase text-xs px-3 py-1.5 hover:bg-amber-400 hover:text-black transition-all" title="Devolver al departamento responsable para que corrija">[ ↩ DEVOLVER AL DPTO. ]</button>` : ''}
                        </div>`;
                    }

                    const safeReturnDocHref = ((st === 'CEO_REVISION' || st === 'DEVUELTO_A_TECNICO') && docObj?.returnDriveUrl && (!this.sanitizeDriveUrl || this.sanitizeDriveUrl(docObj.returnDriveUrl)))
                        ? (this.sanitizeDriveUrl ? this.sanitizeDriveUrl(docObj.returnDriveUrl) : encodeURI(docObj.returnDriveUrl).replace(/"/g, '&quot;'))
                        : '';

                    return `
                    <div class="bg-slate-900/90 border ${borderColor} p-3.5 flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3">
                        <div class="min-w-0 flex-grow">
                            <div class="flex flex-wrap items-center gap-1.5 mb-1">
                                <span class="text-xs font-black px-2 py-0.5 border border-mars-cyan/60 text-mars-cyan bg-mars-cyan/10 uppercase">${this.escapeHTML(def.subject)} (${this.escapeHTML(def.weight)})</span>
                                ${pipelineBadge}
                                ${lockBadge}
                                <span class="text-xs font-bold px-2 py-0.5 uppercase inline-flex items-center gap-1 ${dlStatus.class}">${typeof this._formatCompassEmojiSvg === 'function' ? this._formatCompassEmojiSvg(this.escapeHTML(dlStatus.text), 'w-3.5 h-3.5 shrink-0') : this.escapeHTML(dlStatus.text)}</span>
                            </div>
                            <p class="text-white font-bold uppercase text-xs sm:text-sm break-words">${this.escapeHTML(def.name)}</p>
                            <p class="text-[11px] sm:text-xs text-slate-300 uppercase mt-0.5">Responsable: <span class="text-mars-yellow font-bold">${this.escapeHTML(def.role.replace('_',' '))}</span> | Plazo: ${this.escapeHTML(dlDate.replace('T', ' '))}</p>
                            ${((st === 'CEO_REVISION' || st === 'DEVUELTO_A_TECNICO') && (docObj.returnReason || docObj.returnReasonId)) ? `<p class="text-[11px] text-red-400 mt-1 font-mono uppercase inline-flex items-start gap-1">${typeof marsIcon === 'function' ? marsIcon('alert-triangle', 'w-3.5 h-3.5 shrink-0 mt-0.5') : ''}<span>${docObj.returnByTeacher ? `Motivo Subsanación Docente (${this.escapeHTML(docObj.returnByTeacherRole || 'Claustro')})` : 'Motivo Devolución CEO'}: ${this.escapeHTML(docObj.returnReason || docObj.returnReasonId)}</span></p>` : ''}
                            ${safeReturnDocHref ? `<a href="${safeReturnDocHref}" target="_blank" rel="noopener noreferrer" class="mt-1 min-h-[44px] inline-flex items-center gap-1 px-3 py-2 bg-amber-950/30 border border-amber-500/40 rounded text-[11px] text-amber-300 hover:underline font-mono">${typeof marsIcon === 'function' ? marsIcon('file-text', 'w-3.5 h-3.5 shrink-0') : ''}<span>Ver Correcciones Docente ↗</span></a>` : ''}
                        </div>
                        <div class="flex items-center gap-2 w-full sm:w-auto shrink-0 flex-wrap">
                            ${templateBtn}
                            ${(() => {
                                const cInfo = typeof this.getCriterionForDocKey === 'function' ? this.getCriterionForDocKey(def.key) : null;
                                const hasStruct = cInfo && typeof this.getStructuredRubric === 'function' && Boolean(this.getStructuredRubric(cInfo.subject, cInfo.critId));
                                if (!hasStruct) return '';
                                const hasBd = Boolean(co.grades?.[cInfo.subject]?.rubricBreakdowns?.[cInfo.critId]);
                                return `<button type="button" onclick="ui.openStudentRubricModal('${this.escapeJsArg(targetCoId)}', '${this.escapeJsArg(cInfo.subject)}', '${this.escapeJsArg(cInfo.critId)}')" class="min-h-[44px] px-3 py-2 text-xs font-mono font-bold uppercase rounded border transition-colors inline-flex items-center gap-1 ${hasBd ? 'bg-emerald-950/70 border-emerald-400/60 text-emerald-200 hover:bg-emerald-400 hover:text-black' : 'bg-mars-pink/15 border-mars-pink/60 text-mars-pink-soft hover:bg-mars-pink hover:text-white'}">${typeof marsIcon === 'function' ? marsIcon(hasBd ? 'bar-chart' : 'clipboard-list', 'w-3.5 h-3.5 shrink-0') : ''}<span>${hasBd ? 'Desglose' : 'Rúbrica'}</span></button>`;
                            })()}
                            ${ceoDirectActions}
                            <button type="button" onclick="ui.inspectDeliverableDrawer('${this.escapeJsArg(targetCoId)}', '${this.escapeJsArg(def.key)}')" class="min-h-[44px] flex-1 sm:flex-initial bg-slate-800 border border-mars-cyan text-mars-cyan hover:bg-mars-cyan hover:text-black font-black uppercase text-xs px-3 py-2 transition-all inline-flex items-center justify-center gap-1">
                                ${typeof marsIcon === 'function' ? marsIcon('search', 'w-3.5 h-3.5 shrink-0') : ''}<span>INSPECCIONAR</span>
                            </button>
                            ${(() => {
                                const rawDocUrl = docObj ? (docObj.driveUrl || docObj.url || docObj.dataUrl || '') : '';
                                const safeDocHref = rawDocUrl && this.sanitizeDriveUrl ? this.sanitizeDriveUrl(rawDocUrl) : '';
                                return safeDocHref ? `<a href="${safeDocHref}" data-doc-url="${this.escapeAttr(rawDocUrl)}" onclick="ui.markDocOpened(this.dataset.docUrl)" target="_blank" rel="noopener noreferrer" class="min-h-[44px] bg-mars-cyan text-black font-black uppercase text-xs px-3 py-2 hover:bg-white transition-all inline-flex items-center justify-center gap-1">${typeof marsIcon === 'function' ? marsIcon('eye', 'w-3.5 h-3.5 shrink-0') : ''}<span>ABRIR</span></a>` : '';
                            })()}
                        </div>
                    </div>`;
                }).join('');

                return `
                <div class="terminal-border bg-mars-card border-l-4 ${phase.accent.split(' ')[0]} overflow-hidden">
                    <button type="button" aria-expanded="${isExpanded}" onclick="ui.toggleMilestoneAccordion('${phase.id}')" class="w-full min-h-[52px] p-4 flex justify-between items-center gap-3 text-left bg-slate-900/70 hover:bg-slate-900 transition-all">
                        <div class="min-w-0">
                            <div class="flex items-center gap-2 flex-wrap mb-1">
                                <span class="text-xs font-black uppercase px-2 py-0.5 border ${phase.accent} bg-black">${phase.badge}</span>
                                <span class="text-xs text-slate-300 font-mono uppercase">Visados / Entregados: <strong class="text-white">${phaseDelivered}/${phaseDefs.length}</strong></span>
                            </div>
                            <h4 class="font-orbitron font-black text-xs sm:text-sm text-white uppercase tracking-wider break-words">${phase.title}</h4>
                            ${phase.desc ? `<p class="text-[11px] text-slate-400 mt-0.5 line-clamp-1">${this.escapeHTML(phase.desc)}</p>` : ''}
                        </div>
                        <span class="text-mars-cyan font-orbitron font-black text-sm shrink-0 px-2 py-1 border border-slate-700 bg-black">${isExpanded ? '▲ PLEGAR' : '▼ DESPLEGAR'}</span>
                    </button>
                    <div class="${isExpanded ? 'block' : 'hidden'} p-3 sm:p-4 space-y-2.5 border-t border-mars-border bg-black/40">
                        ${itemsHtml}
                    </div>
                </div>`;
            }).join('');

            const phaseVCardHtml = `
            <div class="terminal-border bg-mars-card border-l-4 border-mars-green p-4 bg-slate-900/70 flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3">
                <div>
                    <div class="flex items-center gap-2 flex-wrap mb-1">
                        <span class="text-xs font-black uppercase px-2 py-0.5 border border-mars-green text-mars-green bg-black">FASE V // 19/05/2027</span>
                        <span class="text-xs text-mars-green font-mono font-bold uppercase inline-flex items-center gap-1">${typeof marsIcon === 'function' ? marsIcon('trophy', 'w-3.5 h-3.5 shrink-0') : ''}<span>EVENTO CULMINANTE</span></span>
                    </div>
                    <h4 class="font-orbitron font-black text-xs sm:text-sm text-white uppercase tracking-wider">${pDefs.V ? this.escapeHTML(pDefs.V.name) : 'Fase V: Concurso Final'}</h4>
                    <p class="text-xs text-slate-300 mt-1">${pDefs.V ? this.escapeHTML(pDefs.V.desc) : 'Culminación del proyecto con la celebración del Concurso Final (19/05/2027).'}</p>
                </div>
                <button type="button" onclick="ui.openPhaseVNews()"
                    class="min-h-[44px] px-3.5 py-2 bg-mars-green text-black font-black text-xs uppercase hover:bg-white transition-all shrink-0 inline-flex items-center justify-center gap-1.5">
                    ${typeof marsIcon === 'function' ? marsIcon('trophy', 'w-4 h-4 shrink-0') : ''}<span>Ver Concurso Final →</span>
                </button>
            </div>`;

            container.innerHTML = `
            <div class="terminal-border bg-mars-card p-4 mb-6 border-l-4 border-l-mars-cyan flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3">
                <div>
                    <h3 class="font-orbitron text-mars-cyan text-sm uppercase">Bóveda Oficial de Entregables por Fases</h3>
                    <p class="text-xs text-slate-300 uppercase mt-1">Supervisión en 4 estados: Pendiente ➔ En Revisión CEO ➔ Devuelto / Subsanar ➔ Entregado a Docente.</p>
                </div>
                <span class="bg-mars-cyan/10 border border-mars-cyan text-mars-cyan px-3 py-1.5 text-xs font-mono font-black uppercase">Entregados a Docente: ${deliveredCount} / ${activeDefs.length}</span>
            </div>
            <div class="space-y-4 w-full">
                ${accordionsHtml}
                ${phaseVCardHtml}
            </div>`;
        }
    },

    viewDashboard(el) {
        if (!el || !state.user) return;
        const co = state.data.companies[state.user.coId];
        if (!co) return auth.logout();

        const role = state.user.role;
        const effectiveRole = this.getEffectiveRole(co);
        const isCEO = effectiveRole === 'CEO';
        const isAux = role === 'AUXILIAR' && !co?.auxRoleDept;

        const grossCosts = state.getCompanyGrossOperatingCosts ? state.getCompanyGrossOperatingCosts(co) : 0;
        const sponsorAmt = state.getCompanySponsorAmount ? state.getCompanySponsorAmount(co) : 0;
        const opCosts = state.getCompanyOperatingCosts ? state.getCompanyOperatingCosts(co) : { gross: grossCosts, sponsorReduction: sponsorAmt, net: grossCosts };
        const netOpCosts = (opCosts && typeof opCosts.net === 'number') ? opCosts.net : ((typeof opCosts === 'number') ? opCosts : grossCosts);
        const sponsorTierLabel = co.sponsorAwarded ? (co.sponsorData?.tier || co.sponsorAwarded || 'SPONSOR') : null;

        const defs = typeof DELIVERABLES_DEF !== 'undefined' ? DELIVERABLES_DEF : [];
        const docs = co.deliverables || {};
        const clockMetrics = this.getPhaseClockMetrics
            ? this.getPhaseClockMetrics(co)
            : { phaseInfo: { key: 'I', name: 'Fase I', deadline: '15/12/2026 23:59' }, nowTs: Date.now(), timeProgressPct: 0, daysRemaining: 30, phaseDefs: [], phaseTotalCount: 0, phaseDeliveredCount: 0, phaseCeoCount: 0, phaseReturnedCount: 0, pendingDeliverablesCount: 0, phasePct: 0, isDanger: false, isAllDoneSafe: false };
        if (clockMetrics.isDanger && typeof this.playPhaseDangerChime === 'function') {
            this.playPhaseDangerChime(clockMetrics.phaseInfo.key);
        }

        const submittedCeoDefs = defs.filter(d => docs[d.key] && docs[d.key].status === 'SUBMITTED_TO_CEO');
        const teacherReturnedDefs = defs.filter(d => docs[d.key] && (docs[d.key].status === 'RETURNED_BY_TEACHER' || ((docs[d.key].status === 'CEO_REVISION' || docs[d.key].status === 'DEVUELTO_A_TECNICO') && docs[d.key].returnByTeacher)));
        const pendingCeoDeliverables = Object.values(docs).filter(d => d && (d.status === 'SUBMITTED_TO_CEO' || d.status === 'RETURNED_BY_TEACHER' || ((d.status === 'CEO_REVISION' || d.status === 'DEVUELTO_A_TECNICO') && d.returnByTeacher))).length;
        const returnedDeliverables = Object.values(docs).filter(d => d && (d.status === 'CEO_REVISION' || d.status === 'DEVUELTO_A_TECNICO' || d.status === 'RETURNED_BY_TEACHER')).length;
        const deliveredCount = Object.values(docs).filter(d => d && d.status === 'DELIVERED_TO_TEACHER').length;

        // Órdenes pendientes y Marketing / Slogan para CEO
        const pendingOrders = (co.orders || []).filter(o => o.status === 'PENDIENTE_FINANZAS' || o.status === 'APROBADO_FINANZAS').length;
        const pendingMktActionsList = [];
        (co.marketingCampaigns || []).forEach(c => {
            (c.executedActions || []).forEach(a => {
                if (a && a.status === 'PENDIENTE_CEO') {
                    pendingMktActionsList.push({ camp: c, act: a });
                }
            });
        });
        const pendingMktActions = pendingMktActionsList.length;
        const pendingSlogan = (co.brandApproval && co.brandApproval.status === 'PENDIENTE_CEO') ? co.brandApproval : null;

        // Clasificación de urgencia para Micro-Filtro de la Bandeja de Visado del CEO
        const nowTs = clockMetrics.nowTs || Date.now();
        const isLicenseBlocked = !co.launchLicense || !co.launchLicense.status || co.launchLicense.status === 'SIN_SOLICITAR' || co.launchLicense.status === 'DENEGADA';
        const isPhaseClosingSoon = clockMetrics.daysRemaining <= 7;

        const isSloganUrgent = Boolean(pendingSlogan);
        const sloganUrgentReason = clockMetrics.phaseInfo.key !== 'I' ? 'Rezagado Fase I' : 'Identidad Fase I';

        const isMktUrgent = isPhaseClosingSoon;
        const mktUrgentReason = clockMetrics.daysRemaining <= 0 ? 'Fase Agotada' : `Cierre Fase (${clockMetrics.daysRemaining}d)`;

        const classifiedCeoDefs = submittedCeoDefs.map(d => {
            const dlTs = this.getDeliverableDeadlineTs ? this.getDeliverableDeadlineTs(d) : 9999999999999;
            const daysUntilDl = Math.floor((dlTs - nowTs) / 86400000);
            const isPrelimBlocking = (d.key === 'preliminaryReport' && isLicenseBlocked);
            const isDeadlineNear = dlTs < 9000000000000 && daysUntilDl <= 7;
            const isUrgent = isPrelimBlocking || isDeadlineNear;
            let urgentReason = '';
            if (isDeadlineNear) {
                if (dlTs < nowTs) {
                    urgentReason = 'Plazo Expirado';
                } else if (daysUntilDl === 0) {
                    urgentReason = `Vence en ${Math.max(1, Math.ceil((dlTs - nowTs) / 3600000))}h`;
                } else {
                    urgentReason = `Vence en ${Math.max(0, daysUntilDl)}d`;
                }
            } else if (isPrelimBlocking) {
                urgentReason = 'Desbloquea AESA';
            }
            return { def: d, dlTs, isUrgent, urgentReason };
        });

        const pendingSpecialItems = (co.specialItemRequests || []).filter(r => r && r.status === 'PENDIENTE_CEO');
        const pendingSpecialItemsCount = pendingSpecialItems.length;
        const lenPrKeyMap = { I: 'lenPressRelease', II: 'lenAd', III: 'lenReportage', IV: 'lenNews' };
        const teacherReturnedKeySet = new Set(teacherReturnedDefs.map(d => d.key));
        const returnedPressList = ['I', 'II', 'III', 'IV']
            .map(ph => ({ ph, p: co.pressReleases?.[ph], dKey: lenPrKeyMap[ph] }))
            .filter(x => x.p && x.p.status === 'RETURNED' && !teacherReturnedKeySet.has(x.dKey));
        const totalTrayPendingItems = submittedCeoDefs.length + teacherReturnedDefs.length + returnedPressList.length + pendingMktActionsList.length + (pendingSlogan ? 1 : 0) + pendingSpecialItems.length;
        const totalPendingCeoItems = totalTrayPendingItems;
        const urgentCount = teacherReturnedDefs.length + returnedPressList.length + (isSloganUrgent ? 1 : 0) + (isMktUrgent ? pendingMktActionsList.length : 0) + (isPhaseClosingSoon ? pendingSpecialItems.length : 0) + classifiedCeoDefs.filter(x => x.isUrgent).length;
        const activeTrayFilter = (this.ceoTrayFilter === 'URGENT') ? 'URGENT' : 'ALL';

        const visibleSlogan = (activeTrayFilter === 'ALL' || isSloganUrgent) ? pendingSlogan : null;
        const visibleMktActions = (activeTrayFilter === 'ALL') ? pendingMktActionsList : (isMktUrgent ? pendingMktActionsList : []);
        const visibleTeacherReturnedDefs = teacherReturnedDefs;
        const visibleReturnedPress = returnedPressList;
        const visibleCeoDefs = (activeTrayFilter === 'URGENT') ? classifiedCeoDefs.filter(x => x.isUrgent) : classifiedCeoDefs;
        const visibleSpecialItems = (activeTrayFilter === 'ALL' || isPhaseClosingSoon) ? pendingSpecialItems : [];
        const visibleGradesCount = visibleTeacherReturnedDefs.length + visibleReturnedPress.length + visibleCeoDefs.length;
        const visibleInternalCount = (visibleSlogan ? 1 : 0) + visibleMktActions.length + visibleSpecialItems.length;
        const visibleTotalCount = visibleGradesCount + visibleInternalCount;

        let ceoTrayHtml = '';
        if (isCEO) {
            const openCtrPhasesTray = (typeof state.getOpenContractWindowPhases === 'function')
                ? state.getOpenContractWindowPhases(co, { ignoreBudgetGate: false })
                : ((typeof state.isContractSelectionWindowOpen === 'function' && state.isContractSelectionWindowOpen(clockMetrics.phaseInfo.key, co)) ? [clockMetrics.phaseInfo.key] : []);
            const unsignedCtrPhasesTray = openCtrPhasesTray.filter(ph => !(co?.contracts && co.contracts[ph] && co.contracts[ph].contractId));
            const urgentCtrPhaseTray = unsignedCtrPhasesTray[0] || '';
            const isCtrUrgentTray = urgentCtrPhaseTray && typeof state.isContractWindowUrgent === 'function' ? state.isContractWindowUrgent(urgentCtrPhaseTray, co) : false;
            const ctrWinTray = urgentCtrPhaseTray && typeof state.getContractWindow === 'function' ? state.getContractWindow(urgentCtrPhaseTray) : null;
            const ctrCloseLabel = (ctrWinTray && (ctrWinTray.selectionEnd || ctrWinTray.closeDate))
                ? String(ctrWinTray.selectionEnd || ctrWinTray.closeDate).slice(0, 10)
                : '';
            const ceoContractBannerHtml = urgentCtrPhaseTray ? `
                <div class="mb-4 p-3 rounded border ${isCtrUrgentTray ? 'border-amber-400 bg-amber-950/50' : 'border-mars-cyan/60 bg-cyan-950/35'} flex flex-wrap items-center justify-between gap-2.5">
                    <div class="min-w-0 flex-1">
                        <div class="text-xs font-orbitron font-bold ${isCtrUrgentTray ? 'text-amber-300' : 'text-mars-cyan'} uppercase inline-flex items-center gap-1.5">
                            ${typeof marsIcon === 'function' ? marsIcon(isCtrUrgentTray ? 'alert-triangle' : 'handshake', 'w-4 h-4 shrink-0') : ''}<span>${isCtrUrgentTray ? 'Cierre inminente' : 'Ventana abierta'} · Contrato Comercial Fase ${this.escapeHTML(urgentCtrPhaseTray)}</span>
                        </div>
                        <p class="text-[11px] text-slate-200 mt-0.5 font-sans">
                            Aún no has firmado el contrato de esta fase${ctrCloseLabel ? ` (cierre: ${this.escapeHTML(ctrCloseLabel)})` : ''}.
                        </p>
                    </div>
                    <button type="button" onclick="ui.contractsPhaseTab='${this.escapeJsArg(urgentCtrPhaseTray)}'; ui.navigate('contracts', { subTab: 'contracts' })" class="shrink-0 min-h-[44px] px-4 py-2 ${isCtrUrgentTray ? 'bg-amber-400 text-black' : 'bg-mars-cyan text-black'} hover:bg-white font-black uppercase text-xs rounded transition-colors inline-flex items-center justify-center gap-1">
                        ${typeof marsIcon === 'function' ? marsIcon('zap', 'w-3.5 h-3.5 shrink-0') : ''}<span>Elegir Contrato →</span>
                    </button>
                </div>` : '';
            ceoTrayHtml = `
            <div id="ceo-executive-tray" class="terminal-border bg-mars-card p-5 sm:p-6 border-t-4 border-t-mars-yellow shadow-[0_0_15px_rgba(255,204,0,0.15)]">
                ${ceoContractBannerHtml}
                <div class="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3 border-b border-mars-border pb-3 mb-4">
                    <div class="min-w-0 flex-1">
                        <div class="flex items-center gap-2 mb-1 flex-wrap">
                            <span class="px-2.5 py-0.5 text-xs font-black uppercase bg-mars-yellow/20 border border-mars-yellow text-mars-yellow">Por revisar hoy</span>
                            <span class="text-xs text-slate-300 font-mono">${totalPendingCeoItems} pendiente(s)</span>
                        </div>
                        <h3 class="text-base sm:text-lg font-orbitron font-black text-white uppercase tracking-tight flex items-center gap-1.5">
                            ${typeof marsIcon === 'function' ? marsIcon('inbox', 'w-5 h-5 shrink-0') : ''}<span>Por revisar hoy</span>
                        </h3>
                        <p class="text-xs text-slate-300 mt-0.5">Revisa el trabajo del equipo, apruébalo para enviarlo al profe o pide cambios.</p>
                    </div>
                </div>
                ${totalTrayPendingItems > 0 ? `
                    <div class="flex flex-nowrap overflow-x-auto sm:flex-wrap sm:overflow-visible items-center gap-2 mb-4 pb-3 border-b border-slate-800/80">
                        <span class="text-[11px] font-mono uppercase text-slate-400 mr-1 shrink-0 whitespace-nowrap">Priorizar:</span>
                        <button type="button" onclick="ui.setCeoTrayFilter('ALL')" class="min-h-[44px] shrink-0 whitespace-nowrap px-3.5 py-2 rounded font-mono font-bold text-xs uppercase transition-all border inline-flex items-center gap-1.5 ${activeTrayFilter === 'ALL' ? 'bg-mars-yellow text-black border-mars-yellow shadow-[0_0_10px_rgba(255,204,0,0.3)]' : 'bg-slate-900 text-slate-300 border-slate-700 hover:border-slate-500 hover:text-white'}">
                            ${typeof marsIcon === 'function' ? marsIcon('clipboard-list', 'w-3.5 h-3.5 shrink-0') : ''}<span>Todos (${totalTrayPendingItems})</span>
                        </button>
                        <button type="button" onclick="ui.setCeoTrayFilter('URGENT')" class="min-h-[44px] shrink-0 whitespace-nowrap px-3.5 py-2 rounded font-mono font-bold text-xs uppercase transition-all border inline-flex items-center gap-1.5 ${activeTrayFilter === 'URGENT' ? 'bg-red-600 text-white border-red-400 shadow-[0_0_12px_rgba(255,0,85,0.4)]' : (urgentCount > 0 ? 'bg-red-950/60 text-amber-300 border-red-500/60 hover:bg-red-900/70' : 'bg-slate-900 text-slate-400 border-slate-800 hover:text-slate-200')}">
                            ${typeof marsIcon === 'function' ? marsIcon('zap', 'w-3.5 h-3.5 shrink-0') : ''}<span>Solo Urgentes (${urgentCount})</span>
                        </button>
                    </div>
                ` : ''}
                ${(activeTrayFilter === 'URGENT' && totalTrayPendingItems > visibleTotalCount && visibleTotalCount > 0) ? `
                    <div class="mb-3 px-3 py-2 bg-slate-900/80 border border-slate-700 rounded flex flex-wrap items-center justify-between gap-2 text-[11px] font-mono text-slate-300">
                        <span>Mostrando ${visibleTotalCount} urgente(s) · Hay ${totalTrayPendingItems - visibleTotalCount} trámite(s) ordinario(s) en «Todos».</span>
                        <button type="button" onclick="ui.setCeoTrayFilter('ALL')" class="min-h-[44px] px-2.5 text-mars-yellow hover:underline font-bold">Ver todos (${totalTrayPendingItems})</button>
                    </div>
                ` : ''}
                ${totalTrayPendingItems === 0 ? `
                    <div class="p-5 bg-slate-900/60 border border-slate-800 text-center rounded space-y-2.5">
                        ${clockMetrics.phaseDeliveredCount >= clockMetrics.phaseTotalCount && clockMetrics.phaseTotalCount > 0 ? `
                            <p class="text-xs font-mono text-emerald-400 uppercase font-bold inline-flex items-center justify-center gap-1.5">${typeof marsIcon === 'function' ? marsIcon('check-circle', 'w-4 h-4 shrink-0') : ''}<span>Todos los entregables de Fase ${this.escapeHTML(clockMetrics.phaseInfo.key)} están entregados al Claustro.</span></p>
                        ` : `
                            <p class="text-xs font-mono text-cyan-300 uppercase font-bold inline-flex items-center justify-center gap-1.5">${typeof marsIcon === 'function' ? marsIcon('clock', 'w-4 h-4 shrink-0') : ''}<span>Sin visados en espera ahora mismo (${clockMetrics.phaseDeliveredCount}/${clockMetrics.phaseTotalCount} hitos completados en Fase ${this.escapeHTML(clockMetrics.phaseInfo.key)}).</span></p>
                            <p class="text-xs text-slate-300 font-sans">Faltan ${Math.max(0, clockMetrics.phaseTotalCount - clockMetrics.phaseDeliveredCount)} hito(s) en elaboración por tus departamentos. Cuando los suban, aparecerán aquí para tu firma.</p>
                            <div class="pt-1 flex justify-center">
                                <button type="button" onclick="ui.modalReportInactivity()" class="min-h-[44px] px-3 py-1.5 text-xs font-mono text-amber-300 border border-amber-500/40 bg-amber-950/30 hover:bg-amber-900/50 hover:text-white rounded-sm transition-colors">¿Bloqueo prolongado? Buzón Confidencial de Equipo →</button>
                            </div>
                        `}
                        ${(() => {
                            const hasPhaseContract = Object.values(co.contracts || {}).some(c => c && c.phase === clockMetrics.phaseInfo.key);
                            const openMotions = (co.votingMotions || []).filter(m => m && m.status === 'ABIERTA').length;
                            const aesaUnlocked = this.isLaunchLicenseUnlocked ? this.isLaunchLicenseUnlocked(co) : false;
                            const aesaSt = co.launchLicense?.status || 'SIN_SOLICITAR';
                            const aesaNeedsCeo = aesaUnlocked && (aesaSt === 'SIN_SOLICITAR' || aesaSt === 'DENEGADA');
                            const canChooseContract = (typeof state.isContractSelectionWindowOpen === 'function')
                                ? state.isContractSelectionWindowOpen(clockMetrics.phaseInfo.key, co)
                                : ((clockMetrics.phaseInfo.key !== 'I') || (typeof this.isBudgetInitialDelivered === 'function' ? this.isBudgetInitialDelivered(co) : false));
                            if (aesaNeedsCeo) {
                                return `<div class="pt-1 flex justify-center"><button type="button" onclick="ui.modalLaunchLicense()" class="min-h-[44px] px-4 py-2 bg-slate-800 border border-mars-yellow/70 text-mars-yellow hover:bg-mars-yellow hover:text-black font-bold text-xs uppercase rounded inline-flex items-center gap-1">${typeof marsIcon === 'function' ? marsIcon('rocket', 'w-4 h-4') : ''}<span>Siguiente acción: ${aesaSt === 'DENEGADA' ? 'Subsanar' : 'Tramitar'} Licencia de Vuelo AESA ➔</span></button></div>`;
                            } else if (openMotions > 0) {
                                return `<div class="pt-1 flex justify-center"><button type="button" onclick="ui.navigate('resolutions', { subTab: 'decisiones', anchorId: 'resolutions-motions-panel' })" class="min-h-[44px] px-4 py-2 bg-slate-800 border border-mars-yellow/60 text-mars-yellow hover:bg-mars-yellow hover:text-black font-bold text-xs uppercase rounded inline-flex items-center gap-1">${typeof marsIcon === 'function' ? marsIcon('scale', 'w-4 h-4') : ''}<span>Siguiente acción: Revisar ${openMotions} moción(es) en Asamblea ➔</span></button></div>`;
                            } else if (!hasPhaseContract && canChooseContract) {
                                return `<div class="pt-1 flex justify-center"><button type="button" onclick="ui.navigate('contracts', { subTab: 'contracts' })" class="min-h-[44px] px-4 py-2 bg-slate-800 border border-mars-cyan/60 text-mars-cyan hover:bg-mars-cyan hover:text-black font-bold text-xs uppercase rounded inline-flex items-center gap-1">${typeof marsIcon === 'function' ? marsIcon('handshake', 'w-4 h-4') : ''}<span>Siguiente acción: Elegir Contrato Comercial de Fase ${this.escapeHTML(clockMetrics.phaseInfo.key)} ➔</span></button></div>`;
                            }
                            return '';
                        })()}
                    </div>
                ` : (visibleTotalCount === 0 ? `
                    <div class="p-5 bg-slate-900/60 border border-emerald-500/40 text-center rounded space-y-3">
                        <p class="text-xs font-mono text-emerald-300 uppercase font-bold inline-flex items-center justify-center gap-1.5">${typeof marsIcon === 'function' ? marsIcon('check-circle', 'w-4 h-4 shrink-0') : ''}<span>Sin visados urgentes o con fecha de cierre inminente (≤ 7 días).</span></p>
                        <p class="text-[11px] text-slate-400">Tienes ${totalTrayPendingItems} trámite(s) ordinario(s) pendiente(s) con plazo holgado.</p>
                        <button type="button" onclick="ui.setCeoTrayFilter('ALL')" class="min-h-[44px] bg-slate-800 border border-mars-yellow/70 text-mars-yellow hover:bg-mars-yellow hover:text-black font-black uppercase text-xs px-4 py-2 transition-all rounded inline-flex items-center justify-center gap-1.5">
                            ${typeof marsIcon === 'function' ? marsIcon('clipboard-list', 'w-3.5 h-3.5 shrink-0') : ''}<span>Ver Todos (${totalTrayPendingItems})</span>
                        </button>
                    </div>
                ` : `
                    <div class="space-y-4">
                        ${visibleGradesCount > 0 ? `
                        <div class="space-y-2.5">
                            <div class="text-[11px] font-mono font-bold uppercase text-mars-cyan tracking-wider flex items-center gap-2">
                                <span class="inline-flex items-center gap-1.5">${typeof marsIcon === 'function' ? marsIcon('graduation-cap', 'w-4 h-4 shrink-0') : ''}<span>Entregables con Nota (al Claustro)</span></span>
                                <span class="px-1.5 py-0.5 bg-cyan-950/60 border border-cyan-500/40 rounded text-[10px]">${visibleGradesCount}</span>
                            </div>
                        ${visibleTeacherReturnedDefs.map(d => {
                            const doc = docs[d.key];
                            const tRole = doc?.returnByTeacherRole || 'Claustro';
                            const reasonTxt = doc?.returnReason || doc?.returnReasonId || 'Requiere subsanación docente';
                            const subDl = doc?.subsanacionDeadline ? String(doc.subsanacionDeadline) : '';
                            const subDlBadge = (subDl && typeof this.getDeadlineStatus === 'function') ? this.getDeadlineStatus(subDl) : null;
                            const subDlLbl = (subDl && typeof state.formatSubsanacionDeadlineLabel === 'function') ? state.formatSubsanacionDeadlineLabel(subDl) : subDl;
                            const safeRetDocHref = (doc?.returnDriveUrl && (!this.sanitizeDriveUrl || this.sanitizeDriveUrl(doc.returnDriveUrl)))
                                ? (this.sanitizeDriveUrl ? this.sanitizeDriveUrl(doc.returnDriveUrl) : encodeURI(doc.returnDriveUrl).replace(/"/g, '&quot;'))
                                : '';
                            return `
                            <div class="bg-red-950/35 border-2 border-red-500 p-4 rounded flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3 shadow-[0_0_12px_rgba(239,68,68,0.2)]">
                                <div class="min-w-0 flex-grow">
                                    <div class="flex items-center gap-2 mb-1.5 flex-wrap">
                                        <span class="text-xs font-black uppercase px-2 py-0.5 bg-red-600 text-white inline-flex items-center gap-1">${typeof marsIcon === 'function' ? marsIcon('alert-triangle', 'w-3.5 h-3.5 shrink-0') : ''}<span>SUBSANACIÓN DOCENTE · ${this.escapeHTML(tRole)}</span></span>
                                        <span class="text-xs font-black uppercase px-2 py-0.5 bg-black border border-mars-cyan text-mars-cyan">FASE ${ui.getDeliverablePhase ? ui.getDeliverablePhase(d.key) : (d.phase || 'I')}</span>
                                        <span class="text-xs font-bold uppercase text-amber-300 bg-amber-950/40 border border-amber-500/40 px-2 py-0.5">Resp: ${this.escapeHTML(d.role.replace('_', ' '))}</span>
                                        <span class="text-xs text-slate-300 font-mono">${this.escapeHTML(d.subject)} • ${this.escapeHTML(d.weight)}</span>
                                    </div>
                                    <h4 class="text-white font-bold text-sm uppercase leading-snug">${this.escapeHTML(d.name)}</h4>
                                    <p class="text-xs text-red-200 mt-1 font-mono">Motivo: <span class="text-amber-300 italic">"${this.escapeHTML(reasonTxt)}"</span></p>
                                    ${subDl ? `<div class="mt-1.5 flex flex-wrap items-center gap-1.5 text-[11px] font-mono text-amber-200"><span class="inline-flex items-center gap-1">${typeof marsIcon === 'function' ? marsIcon('clock', 'w-3.5 h-3.5 shrink-0') : ''}<span>Plazo: <strong class="text-white">${this.escapeHTML(subDlLbl)}</strong></span></span>${subDlBadge ? `<span class="inline-flex items-center gap-1 px-1.5 py-0.5 rounded ${subDlBadge.class}">${typeof this._formatCompassEmojiSvg === 'function' ? this._formatCompassEmojiSvg(this.escapeHTML(subDlBadge.text), 'w-3.5 h-3.5 shrink-0') : this.escapeHTML(subDlBadge.text)}</span>` : ''}</div>` : ''}
                                    <div class="mt-2.5 flex flex-wrap items-center gap-2">
                                        ${(() => { const safeDocUrl = this.sanitizeDriveUrl(doc?.driveUrl); return safeDocUrl ? `
                                            <a href="${safeDocUrl}" data-doc-url="${this.escapeAttr(doc.driveUrl)}" onclick="ui.markDocOpened(this.dataset.docUrl)" target="_blank" rel="noopener noreferrer" class="min-h-[44px] inline-flex items-center gap-1.5 px-3 py-1.5 text-xs bg-cyan-950/60 text-cyan-300 border border-cyan-500/50 rounded font-mono hover:bg-cyan-900/70 transition-colors">
                                                ${typeof marsIcon === 'function' ? marsIcon('file-text', 'w-3.5 h-3.5 shrink-0') : ''}<span>Abrir trabajo del equipo ↗</span>
                                            </a>
                                        ` : ''; })()}
                                        ${safeRetDocHref ? `
                                            <a href="${safeRetDocHref}" data-doc-url="${this.escapeAttr(doc.returnDriveUrl)}" onclick="ui.markDocOpened(this.dataset.docUrl)" target="_blank" rel="noopener noreferrer" class="min-h-[44px] inline-flex items-center gap-1.5 px-3 py-1.5 text-xs bg-red-900/60 text-white border border-red-400 rounded font-mono hover:bg-red-800 transition-colors">
                                                ${typeof marsIcon === 'function' ? marsIcon('file-text', 'w-3.5 h-3.5 shrink-0') : ''}<span>Ver Correcciones Docente ↗</span>
                                            </a>
                                        ` : ''}
                                    </div>
                                    <details class="mt-2">
                                        <summary class="min-h-[44px] inline-flex items-center gap-1.5 text-xs font-mono text-slate-300 hover:text-mars-cyan cursor-pointer select-none"><span class="inline-flex items-center gap-1">${typeof marsIcon === 'function' ? marsIcon('info', 'w-3.5 h-3.5 shrink-0') : ''}<span>Plantilla oficial de referencia ▾</span></span></summary>
                                        <div class="mt-1.5 flex flex-wrap gap-2">${this.renderDocTemplateBtn(d.key)}</div>
                                    </details>
                                </div>
                                <div class="flex flex-col sm:flex-row gap-2 w-full sm:w-auto shrink-0 pt-2 sm:pt-0 border-t sm:border-t-0 border-red-900/50">
                                    <button type="button" onclick="ui.modalCeoResubmitDeliverable('${this.escapeJsArg(d.key)}')" class="min-h-[44px] bg-amber-400 text-black font-black uppercase text-xs px-4 py-2 hover:bg-white transition-all shadow-[0_0_10px_rgba(255,204,0,0.3)] inline-flex items-center justify-center gap-1">${typeof marsIcon === 'function' ? marsIcon('refresh', 'w-4 h-4') : ''}<span>Reenviar subsanado al profe</span></button>
                                </div>
                            </div>`;
                        }).join('')}
                        ${visibleReturnedPress.map(({ ph, p }) => {
                            const prMeta = this.getLenPublicationMeta ? this.getLenPublicationMeta(ph) : { shortName: `Publicación Fase ${ph}` };
                            const prSubDl = p?.subsanacionDeadline ? String(p.subsanacionDeadline) : '';
                            const prSubBadge = (prSubDl && typeof this.getDeadlineStatus === 'function') ? this.getDeadlineStatus(prSubDl) : null;
                            const prSubLbl = (prSubDl && typeof state.formatSubsanacionDeadlineLabel === 'function') ? state.formatSubsanacionDeadlineLabel(prSubDl) : prSubDl;
                            return `
                            <div class="bg-red-950/35 border-2 border-red-500 p-4 rounded flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3 shadow-[0_0_12px_rgba(239,68,68,0.2)]">
                                <div class="min-w-0 flex-grow">
                                    <div class="flex items-center gap-2 mb-1.5 flex-wrap">
                                        <span class="text-xs font-black uppercase px-2 py-0.5 bg-red-600 text-white inline-flex items-center gap-1">${typeof marsIcon === 'function' ? marsIcon('alert-triangle', 'w-3.5 h-3.5 shrink-0') : ''}<span>SUBSANACIÓN PRENSA · FASE ${this.escapeHTML(ph)}</span></span>
                                        <span class="text-xs text-slate-300 font-mono">LEN • Órbita.</span>
                                    </div>
                                    <h4 class="text-white font-bold text-sm uppercase leading-snug">${this.escapeHTML(prMeta.shortName)} — Fase ${this.escapeHTML(ph)}</h4>
                                    <p class="text-xs text-red-200 mt-1 font-mono">Motivo: <span class="text-amber-300 italic">"${this.escapeHTML(p.returnReason || 'Revisar documento antes de reenviar.')}"</span></p>
                                    ${prSubDl ? `<div class="mt-1.5 flex flex-wrap items-center gap-1.5 text-[11px] font-mono text-amber-200"><span class="inline-flex items-center gap-1">${typeof marsIcon === 'function' ? marsIcon('clock', 'w-3.5 h-3.5 shrink-0') : ''}<span>Plazo: <strong class="text-white">${this.escapeHTML(prSubLbl)}</strong></span></span>${prSubBadge ? `<span class="inline-flex items-center gap-1 px-1.5 py-0.5 rounded ${prSubBadge.class}">${typeof this._formatCompassEmojiSvg === 'function' ? this._formatCompassEmojiSvg(this.escapeHTML(prSubBadge.text), 'w-3.5 h-3.5 shrink-0') : this.escapeHTML(prSubBadge.text)}</span>` : ''}</div>` : ''}
                                </div>
                                <div class="flex flex-col sm:flex-row gap-2 w-full sm:w-auto shrink-0">
                                    <button type="button" onclick="ui.modalPublishPressRelease('${this.escapeJsArg(ph)}')" class="min-h-[44px] bg-amber-400 text-black font-black uppercase text-xs px-4 py-2 hover:bg-white transition-all inline-flex items-center justify-center gap-1">${typeof marsIcon === 'function' ? marsIcon('refresh', 'w-4 h-4') : ''}<span>Reenviar ${this.escapeHTML(prMeta.shortName.toUpperCase())}</span></button>
                                </div>
                            </div>`;
                        }).join('')}
                        ${visibleCeoDefs.map(({ def: d, isUrgent, urgentReason }) => {
                            const doc = docs[d.key];
                            return `
                            <div class="bg-slate-900/90 border ${isUrgent ? 'border-red-500/80' : 'border-amber-500/50'} p-4 rounded flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3">
                                <div class="min-w-0 flex-grow">
                                    <div class="flex items-center gap-2 mb-1.5 flex-wrap">
                                        ${isUrgent ? `<span class="text-xs font-black uppercase px-2 py-0.5 bg-red-600 text-white inline-flex items-center gap-1">${typeof marsIcon === 'function' ? marsIcon('zap', 'w-3.5 h-3.5 shrink-0') : ''}<span>PRIORITARIO · ${this.escapeHTML(urgentReason)}</span></span>` : ''}
                                        <span class="text-xs font-black uppercase px-2 py-0.5 bg-black border border-mars-cyan text-mars-cyan">FASE ${ui.getDeliverablePhase ? ui.getDeliverablePhase(d.key) : (d.phase || 'I')}</span>
                                        <span class="text-xs font-bold uppercase text-amber-400 bg-amber-950/40 border border-amber-500/40 px-2 py-0.5">Resp: ${this.escapeHTML(d.role.replace('_', ' '))}</span>
                                        <span class="text-xs text-slate-400 font-mono">${this.escapeHTML(d.subject)} • ${this.escapeHTML(d.weight)}</span>
                                    </div>
                                    <h4 class="text-white font-bold text-sm uppercase leading-snug">${this.escapeHTML(d.name)}</h4>
                                    <div class="mt-2.5 flex flex-wrap items-center gap-2">
                                        ${(() => { const safeCeoDocUrl = this.sanitizeDriveUrl(doc?.driveUrl); return safeCeoDocUrl ? `
                                            <a href="${safeCeoDocUrl}" data-doc-url="${this.escapeAttr(doc.driveUrl)}" onclick="ui.markDocOpened(this.dataset.docUrl)" target="_blank" rel="noopener noreferrer" class="min-h-[44px] inline-flex items-center gap-1.5 px-3 py-1.5 text-xs bg-cyan-950/60 text-cyan-300 border border-cyan-500/50 rounded font-mono hover:bg-cyan-900/70 transition-colors">
                                                ${typeof marsIcon === 'function' ? marsIcon('file-text', 'w-3.5 h-3.5 shrink-0') : ''}<span>Abrir trabajo del equipo ↗</span>
                                            </a>
                                        ` : ''; })()}
                                    </div>
                                    <details class="mt-2">
                                        <summary class="min-h-[44px] inline-flex items-center gap-1.5 text-xs font-mono text-slate-300 hover:text-mars-cyan cursor-pointer select-none"><span class="inline-flex items-center gap-1">${typeof marsIcon === 'function' ? marsIcon('info', 'w-3.5 h-3.5 shrink-0') : ''}<span>Plantilla oficial de referencia ▾</span></span></summary>
                                        <div class="mt-1.5 flex flex-wrap gap-2">${this.renderDocTemplateBtn(d.key)}</div>
                                    </details>
                                </div>
                                <div class="flex flex-col sm:flex-row gap-2 w-full sm:w-auto shrink-0 pt-2 sm:pt-0 border-t sm:border-t-0 border-slate-800">
                                    <button type="button" onclick="ui.approveDeliverableByCEO('${this.escapeJsArg(d.key)}')" class="min-h-[44px] bg-mars-green text-black font-black uppercase text-xs px-4 py-2 hover:bg-white transition-all shadow-[0_0_10px_rgba(0,255,102,0.3)]">✓ Aprobar y enviar al profe</button>
                                    <button type="button" onclick="ui.modalCeoReturnDeliverable('${this.escapeJsArg(d.key)}')" class="min-h-[44px] bg-mars-magenta/20 border border-mars-magenta text-mars-magenta font-black uppercase text-xs px-4 py-2 hover:bg-mars-magenta hover:text-white transition-all">↩ Pedir cambios</button>
                                </div>
                            </div>`;
                        }).join('')}
                        </div>` : ''}
                        ${visibleInternalCount > 0 ? `
                        <div class="space-y-2.5">
                            <div class="text-[11px] font-mono font-bold uppercase text-amber-300 tracking-wider flex items-center gap-2">
                                <span class="inline-flex items-center gap-1.5">${typeof marsIcon === 'function' ? marsIcon('settings', 'w-4 h-4 shrink-0') : ''}<span>Trámites Internos (Identidad, Campañas, Material I+D)</span></span>
                                <span class="px-1.5 py-0.5 bg-amber-950/60 border border-amber-500/40 rounded text-[10px]">${visibleInternalCount}</span>
                            </div>
                        ${visibleSlogan ? `
                            <div id="ceo-slogan-approval-panel-dash" class="bg-slate-900/90 border ${isSloganUrgent ? 'border-red-500/80' : 'border-mars-magenta/60'} p-4 rounded flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3">
                                <div class="min-w-0 flex-grow">
                                    <div class="flex items-center gap-2 mb-1.5 flex-wrap">
                                        ${isSloganUrgent ? `<span class="text-xs font-black uppercase px-2 py-0.5 bg-red-600 text-white inline-flex items-center gap-1">${typeof marsIcon === 'function' ? marsIcon('zap', 'w-3.5 h-3.5 shrink-0') : ''}<span>PRIORITARIO · ${this.escapeHTML(sloganUrgentReason)}</span></span>` : ''}
                                        <span class="text-xs font-black uppercase px-2 py-0.5 bg-black border border-mars-magenta text-mars-magenta">FASE I</span>
                                        <span class="text-xs font-bold uppercase text-amber-400 bg-amber-950/40 border border-amber-500/40 px-2 py-0.5">Resp: Marketing</span>
                                        <span class="text-xs text-slate-400 font-mono">Identidad Corporativa</span>
                                    </div>
                                    <h4 class="text-white font-bold text-sm uppercase leading-snug">Propuesta de Eslogan y Logo: ${visibleSlogan.pendingSlogan ? `"${this.escapeHTML(visibleSlogan.pendingSlogan)}"` : `<span class="text-mars-cyan">${this.escapeHTML(visibleSlogan.concept || 'Documento en Drive')}</span>`}</h4>
                                    ${visibleSlogan.valueProposition ? `<p class="text-[11px] text-slate-300 font-mono mt-1">Lema: "${this.escapeHTML(visibleSlogan.valueProposition)}"</p>` : ''}
                                    <div class="mt-2.5 flex flex-wrap items-center gap-2">
                                        ${(() => {
                                            const safeSloganUrl = visibleSlogan.driveUrl ? (this.sanitizeDriveUrl ? this.sanitizeDriveUrl(visibleSlogan.driveUrl) : encodeURI(visibleSlogan.driveUrl).replace(/"/g, '&quot;')) : '';
                                            return safeSloganUrl ? `
                                            <a href="${safeSloganUrl}" data-doc-url="${this.escapeAttr(visibleSlogan.driveUrl)}" onclick="ui.markDocOpened(this.dataset.docUrl)" target="_blank" rel="noopener noreferrer" class="min-h-[44px] inline-flex items-center gap-1.5 px-3 py-1.5 text-xs bg-cyan-950/60 text-cyan-300 border border-cyan-500/50 rounded font-mono hover:bg-cyan-900/70 transition-colors">
                                                ${typeof marsIcon === 'function' ? marsIcon('file-text', 'w-3.5 h-3.5 shrink-0') : ''}<span>Abrir trabajo del equipo ↗</span>
                                            </a>` : '';
                                        })()}
                                    </div>
                                    ${(() => {
                                        const rawLogoDash = String(visibleSlogan.pendingLogo || '').trim();
                                        if (!rawLogoDash || !/^(\/?api\/media\/|https?:\/\/)/i.test(rawLogoDash)) return '';
                                        const dashLogoSrc = this.getDirectDriveImageUrl ? this.getDirectDriveImageUrl(rawLogoDash) : rawLogoDash;
                                        return `<div class="mt-2 flex items-center gap-2.5 p-2 bg-black/50 border border-slate-700 rounded w-fit"><img src="${this.escapeAttr(dashLogoSrc)}" alt="Logo propuesto" width="40" height="40" onerror="this.style.display='none';" class="w-10 h-10 object-contain bg-white rounded border border-slate-600 p-0.5 shrink-0"><span class="text-[11px] font-sans text-slate-200"><strong class="text-mars-cyan">Logo propuesto</strong> listo para revisar</span></div>`;
                                    })()}
                                </div>
                                <div class="flex flex-col sm:flex-row gap-2 w-full sm:w-auto shrink-0 pt-2 sm:pt-0 border-t sm:border-t-0 border-slate-800">
                                    <button type="button" onclick="ui.endorseBrandProposal('${this.escapeJsArg(co.id)}')" class="min-h-[44px] bg-mars-green text-black font-black uppercase text-xs px-4 py-2 hover:bg-white transition-all shadow-[0_0_10px_rgba(0,255,102,0.3)]">✓ Avalar y enviar a Coordinación</button>
                                    <button type="button" onclick="ui.returnBrandProposalToMkt('${this.escapeJsArg(co.id)}')" class="min-h-[44px] bg-mars-magenta/20 border border-mars-magenta text-mars-magenta font-black uppercase text-xs px-4 py-2 hover:bg-mars-magenta hover:text-white transition-all">↩ Pedir cambios</button>
                                </div>
                            </div>
                        ` : ''}
                        ${visibleMktActions.map(({ camp, act }) => {
                            const actDrive = act.driveUrl || act.url || '';
                            const actTitle = act.title || act.type || 'Acción Publicitaria';
                            return `
                            <div class="bg-slate-900/90 border ${isMktUrgent ? 'border-red-500/80' : 'border-mars-yellow/50'} p-4 rounded flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3">
                                <div class="min-w-0 flex-grow">
                                    <div class="flex items-center gap-2 mb-1.5 flex-wrap">
                                        ${isMktUrgent ? `<span class="text-xs font-black uppercase px-2 py-0.5 bg-red-600 text-white inline-flex items-center gap-1">${typeof marsIcon === 'function' ? marsIcon('zap', 'w-3.5 h-3.5 shrink-0') : ''}<span>PRIORITARIO · ${this.escapeHTML(mktUrgentReason)}</span></span>` : ''}
                                        <span class="text-xs font-black uppercase px-2 py-0.5 bg-mars-pink/15 border border-mars-magenta text-mars-magenta">MARKETING</span>
                                        <span class="text-xs font-bold uppercase text-amber-400 bg-amber-950/40 border border-amber-500/40 px-2 py-0.5">Acción Publicitaria</span>
                                    </div>
                                    <h4 class="text-white font-bold text-sm uppercase leading-snug">${this.escapeHTML(actTitle)}</h4>
                                    <p class="text-[11px] text-slate-300 font-mono mt-1">Pack: ${this.escapeHTML(camp.packageName || camp.type || '')}</p>
                                    <div class="mt-2.5 flex flex-wrap items-center gap-2">
                                        ${(() => {
                                            const safeActUrl = actDrive ? (this.sanitizeDriveUrl ? this.sanitizeDriveUrl(actDrive) : encodeURI(actDrive).replace(/"/g, '&quot;')) : '';
                                            return safeActUrl ? `
                                            <a href="${safeActUrl}" data-doc-url="${this.escapeAttr(actDrive)}" onclick="ui.markDocOpened(this.dataset.docUrl)" target="_blank" rel="noopener noreferrer" class="min-h-[44px] inline-flex items-center gap-1.5 px-3 py-1.5 text-xs bg-cyan-950/60 text-cyan-300 border border-cyan-500/50 rounded font-mono hover:bg-cyan-900/70 transition-colors">
                                                ${typeof marsIcon === 'function' ? marsIcon('file-text', 'w-3.5 h-3.5 shrink-0') : ''}<span>Ver Creatividad en Docs ↗</span>
                                            </a>` : '';
                                        })()}
                                    </div>
                                </div>
                                <div class="flex flex-col sm:flex-row gap-2 w-full sm:w-auto shrink-0 pt-2 sm:pt-0 border-t sm:border-t-0 border-slate-800">
                                    <button type="button" onclick="ui.decideMktAction('${this.escapeJsArg(camp.id)}', '${this.escapeJsArg(act.id)}', true)" class="min-h-[44px] bg-mars-green text-black font-black uppercase text-xs px-4 py-2 hover:bg-white transition-all shadow-[0_0_10px_rgba(0,255,102,0.3)]">✓ Aprobar acción</button>
                                    <button type="button" onclick="ui.modalRejectMktAction('${this.escapeJsArg(camp.id)}', '${this.escapeJsArg(act.id)}')" class="min-h-[44px] bg-mars-magenta/20 border border-mars-magenta text-mars-magenta font-black uppercase text-xs px-4 py-2 hover:bg-mars-magenta hover:text-white transition-all">↩ Pedir cambios</button>
                                </div>
                            </div>`;
                        }).join('')}
                        ${visibleSpecialItems.length > 0 ? `<div id="ceo-special-items-panel" class="space-y-2.5">` + visibleSpecialItems.map(item => `
                            <div class="bg-slate-900/90 border border-mars-magenta/50 p-4 rounded flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3">
                                <div class="min-w-0 flex-grow">
                                    <div class="flex items-center gap-2 mb-1.5 flex-wrap">
                                        <span class="text-xs font-black uppercase px-2 py-0.5 bg-mars-magenta/20 border border-mars-magenta text-mars-magenta">I+D · MATERIAL ESPECIAL</span>
                                        <span class="text-xs text-slate-400 font-mono">${this.escapeHTML(item.date || '--')}</span>
                                    </div>
                                    <h4 class="text-white font-bold text-sm uppercase leading-snug">${this.escapeHTML(item.name || 'Componente Especial I+D')}</h4>
                                    <div class="mt-2.5 flex flex-wrap items-center gap-2">
                                        ${(() => { const safeItemUrl = this.sanitizeDriveUrl(item.driveUrl); return safeItemUrl ? `
                                        <a href="${safeItemUrl}" data-doc-url="${this.escapeAttr(item.driveUrl)}" onclick="ui.markDocOpened(this.dataset.docUrl)" target="_blank" rel="noopener noreferrer" class="min-h-[44px] inline-flex items-center gap-1.5 px-3 py-1.5 text-xs bg-cyan-950/60 text-cyan-300 border border-cyan-500/50 rounded font-mono hover:bg-cyan-900/70 transition-colors">
                                            ${typeof marsIcon === 'function' ? marsIcon('file-text', 'w-3.5 h-3.5 shrink-0') : ''}<span>Ver Memoria Técnica en Drive ↗</span>
                                        </a>` : ''; })()}
                                    </div>
                                </div>
                                <div class="flex flex-col sm:flex-row gap-2 w-full sm:w-auto shrink-0 pt-2 sm:pt-0 border-t sm:border-t-0 border-slate-800">
                                    <button type="button" onclick="ui.approveSpecialItemByCEO('${this.escapeJsArg(item.id)}')" class="min-h-[44px] bg-mars-green text-black font-black uppercase text-xs px-4 py-2 hover:bg-white transition-all shadow-[0_0_10px_rgba(0,255,102,0.3)]">✓ Aprobar y enviar a Coordinación</button>
                                    <button type="button" onclick="ui.modalRejectSpecialItemByCEO('${this.escapeJsArg(item.id)}')" class="min-h-[44px] bg-mars-magenta/20 border border-mars-magenta text-mars-magenta font-black uppercase text-xs px-4 py-2 hover:bg-mars-magenta hover:text-white transition-all">↩ Pedir cambios</button>
                                </div>
                            </div>
                        `).join('') + `</div>` : ''}
                        </div>` : ''}
                    </div>
                `)}
            </div>`;
        }

        const curPhaseKey = (typeof this.getCurrentPhaseKey === 'function') ? this.getCurrentPhaseKey() : 'I';
        let ceoGovernanceModulesHtml = '';
        if (isCEO) {
            const license = co.launchLicense;
            const isMasterOrAdmin = Boolean(state.user?.admin || co.unlockAllContracts === true);
            const hasPrelimDelivered = isMasterOrAdmin || (typeof state.hasPreliminaryDelivered === 'function' ? state.hasPreliminaryDelivered(co) : Boolean(co.deliverables?.preliminaryReport && ((co.deliverables.preliminaryReport.status === 'DELIVERED_TO_TEACHER' && co.deliverables.preliminaryReport.driveUrl) || (typeof co.deliverables.preliminaryReport === 'string' && co.deliverables.preliminaryReport.length > 0))));
            const hasPurchaseDone = isMasterOrAdmin || (typeof state.hasCompletedPurchase === 'function' ? state.hasCompletedPurchase(co) : Boolean(Array.isArray(co.orders) && co.orders.some(o => o && (['EJECUTADO', 'PARCIAL_EJECUTADO'].includes(String(o.status || '').toUpperCase()) || o.partialExecuted === true || (Array.isArray(o.items) && o.items.some(it => it && it.executed === true))))));
            const hasApprovedPendingOps = !hasPurchaseDone && Boolean(Array.isArray(co.orders) && co.orders.some(o => o && o.type !== 'MARKETING' && ['APROBADO_FINANZAS', 'APROBADO_DOCENTE'].includes(String(o.status || '').toUpperCase())));
            const hasPendingFinOrder = !hasPurchaseDone && !hasApprovedPendingOps && Boolean(Array.isArray(co.orders) && co.orders.some(o => o && o.type !== 'MARKETING' && String(o.status || '').toUpperCase() === 'PENDIENTE_FINANZAS'));
            const isAesaUnlocked = isMasterOrAdmin || (hasPrelimDelivered && hasPurchaseDone);
            const prelimItem = co.deliverables?.['preliminaryReport'];
            const isPrelimPendingCeo = !hasPrelimDelivered && Boolean(prelimItem && prelimItem.status === 'SUBMITTED_TO_CEO' && prelimItem.driveUrl);
            const aesaSt = license?.status || 'SIN_SOLICITAR';
            const initFee = (typeof LAUNCH_LICENSE_FEE !== 'undefined') ? LAUNCH_LICENSE_FEE : 50;
            const resubFee = (typeof LAUNCH_LICENSE_RESUBMISSION_FEE !== 'undefined') ? LAUNCH_LICENSE_RESUBMISSION_FEE : 10;
            const isResub = Boolean(aesaSt === 'DENEGADA' && Number(license?.feePaid || 0) >= initFee);
            const feeToPay = isResub ? resubFee : initFee;

            let aesaChip = '<span class="px-2 py-0.5 text-[10px] font-mono font-bold uppercase bg-slate-900 border border-slate-700 text-slate-400">BLOQUEADA</span>';
            let aesaActionBtn = `<button type="button" onclick="ui.navigate('resolutions', { subTab: 'gestiones', anchorId: 'aesa-license-tramite-panel' })" class="min-h-[44px] w-full bg-slate-900 border border-slate-700 text-slate-300 hover:border-mars-cyan hover:text-white font-bold uppercase text-xs px-3 py-2 rounded transition-colors">Ver Requisitos en Trámites ➔</button>`;
            if (aesaSt === 'APROBADA') {
                aesaChip = '<span class="px-2 py-0.5 text-[10px] font-mono font-bold uppercase bg-emerald-950/60 border border-mars-green text-mars-green">✓ AUTORIZADA</span>';
                aesaActionBtn = `<button type="button" onclick="ui.exportAesaLicensePDF('${this.escapeJsArg(co.id || state.user?.coId || '')}')" class="min-h-[44px] w-full bg-emerald-950/70 border border-emerald-400 text-emerald-200 hover:bg-emerald-400 hover:text-black font-black uppercase text-xs px-3 py-2 rounded transition-colors inline-flex items-center justify-center gap-1">${typeof marsIcon === 'function' ? marsIcon('file-text', 'w-4 h-4') : ''}<span>Descargar Licencia PDF</span></button>`;
            } else if (aesaSt === 'PENDIENTE_DOCENTE') {
                aesaChip = '<span class="px-2 py-0.5 text-[10px] font-mono font-bold uppercase bg-amber-950/60 border border-amber-400 text-amber-300">⏳ EN CLAUSTRO</span>';
                aesaActionBtn = `<button type="button" onclick="ui.navigate('resolutions', { subTab: 'gestiones', anchorId: 'aesa-license-tramite-panel' })" class="min-h-[44px] w-full bg-slate-900 border border-amber-400/60 text-amber-300 hover:bg-amber-400 hover:text-black font-bold uppercase text-xs px-3 py-2 rounded transition-colors">Ver Estado en Trámites ➔</button>`;
            } else if (isAesaUnlocked) {
                aesaChip = aesaSt === 'DENEGADA'
                    ? '<span class="px-2 py-0.5 text-[10px] font-mono font-bold uppercase bg-red-950/70 border border-red-500 text-red-300">⚠️ DENEGADA</span>'
                    : `<span class="px-2 py-0.5 text-[10px] font-mono font-bold uppercase bg-amber-950/60 border border-mars-yellow text-mars-yellow">LISTA (${feeToPay} €v)</span>`;
                aesaActionBtn = (feeToPay > 0 && this.isCompanyBankrupt && this.isCompanyBankrupt(co))
                    ? `<button type="button" onclick="ui.notifyBankruptcyLock()" class="min-h-[44px] w-full bg-slate-900 border border-mars-magenta/60 text-red-300 font-black uppercase text-xs px-3 py-2 rounded cursor-not-allowed inline-flex items-center justify-center gap-1">${typeof marsIcon === 'function' ? marsIcon('lock', 'w-4 h-4') : ''}<span>Saldo ≤ 0 €v</span></button>`
                    : `<button type="button" onclick="ui.modalLaunchLicense()" class="min-h-[44px] w-full ${aesaSt === 'DENEGADA' ? 'bg-red-600 text-white hover:bg-white hover:text-red-700' : 'bg-mars-yellow text-black hover:bg-white'} font-black uppercase text-xs px-3 py-2 rounded transition-colors inline-flex items-center justify-center gap-1">${typeof marsIcon === 'function' ? marsIcon(isResub ? 'refresh' : 'rocket', 'w-4 h-4') : ''}<span>${isResub ? `Subsanar AESA (${feeToPay} €v)` : `Tramitar AESA (${feeToPay} €v)`}</span></button>`;
            } else if (isPrelimPendingCeo) {
                aesaChip = '<span class="px-2 py-0.5 text-[10px] font-mono font-bold uppercase bg-amber-950/60 border border-amber-400 text-amber-300">VISAR PRELIMINAR</span>';
                aesaActionBtn = `<button type="button" onclick="ui.scrollToAnchor('ceo-executive-tray')" class="min-h-[44px] w-full bg-amber-950/60 border border-amber-400 text-amber-300 hover:bg-amber-400 hover:text-black font-bold uppercase text-xs px-3 py-2 rounded transition-colors">↑ Visar Preliminar Arriba</button>`;
            } else if (hasPrelimDelivered && !hasPurchaseDone) {
                if (hasApprovedPendingOps) {
                    aesaChip = '<span class="px-2 py-0.5 text-[10px] font-mono font-bold uppercase bg-amber-950/60 border border-amber-400 text-amber-300">⏳ PEND. OPERACIONES</span>';
                } else if (hasPendingFinOrder) {
                    aesaChip = '<span class="px-2 py-0.5 text-[10px] font-mono font-bold uppercase bg-amber-950/60 border border-amber-400 text-amber-300">⏳ PEND. FINANZAS</span>';
                } else {
                    aesaChip = '<span class="px-2 py-0.5 text-[10px] font-mono font-bold uppercase bg-mars-pink/15 border border-mars-pink/60 text-mars-pink-soft">FALTA 1ª COMPRA</span>';
                }
            }

            const prPhases = (typeof PRESS_RELEASE_PHASES !== 'undefined' ? PRESS_RELEASE_PHASES : []).filter(p => p && p.phase !== 'II');
            const coReleases = co.pressReleases || {};
            const newsListPr = Array.isArray(state.data?.news) ? state.data.news : [];
            const isPhasePublishedInOrbita = (ph) => {
                const rel = coReleases[ph];
                if (rel && rel.status === 'PUBLISHED') return true;
                return newsListPr.some(n => n && String(n.status || 'PUBLISHED').toUpperCase() === 'PUBLISHED' && String(n.companyId || n.coId || '') === String(co.id || '') && String(n.doc15Phase || '') === String(ph));
            };
            const publishedPrCount = prPhases.filter(p => isPhasePublishedInOrbita(p.phase)).length;
            const pendingReviewPrCount = prPhases.filter(p => coReleases[p.phase] && coReleases[p.phase].status !== 'RETURNED' && !isPhasePublishedInOrbita(p.phase)).length;
            const hasReturnedPr = prPhases.some(p => coReleases[p.phase]?.status === 'RETURNED');
            const hasReadyPr = prPhases.some(p => !coReleases[p.phase] && this.isPressReleaseUnlocked(p.phase, co));
            const phase1DefOpen = (defs.find(d => d.key === 'lenPressRelease')?.defaultOpenDate || '2026-12-01');
            const openDateReal = state.data.config?.deliverableSchedule?.lenPressRelease?.openDate || phase1DefOpen;
            let openLabelShort = '01/12';
            try {
                const od = new Date(openDateReal);
                if (!isNaN(od.getTime())) openLabelShort = od.toLocaleDateString('es-ES', { day: '2-digit', month: '2-digit' });
            } catch(_) {}

            const aesaCompactNoAction = !isAesaUnlocked || aesaSt === 'APROBADA' || aesaSt === 'PENDIENTE_DOCENTE';
            const pressCompactNoAction = !hasReturnedPr && !hasReadyPr;
            ceoGovernanceModulesHtml = `
            <div class="grid grid-cols-1 md:grid-cols-2 gap-3 items-start">
                <div class="terminal-border bg-mars-card ${aesaCompactNoAction ? 'p-3' : 'p-4'} border-t-2 border-t-mars-yellow flex flex-col justify-between gap-2">
                    <div>
                        <div class="flex items-center justify-between gap-2 ${aesaCompactNoAction ? '' : 'mb-1'}">
                            <span class="text-xs font-orbitron font-black text-white uppercase inline-flex items-center gap-1">${typeof marsIcon === 'function' ? marsIcon('rocket', 'w-4 h-4 shrink-0') : ''}<span>Permiso de Vuelo (AESA)</span></span>
                            ${aesaChip}
                        </div>
                        ${aesaCompactNoAction ? '' : `<p class="text-[11px] text-slate-400 font-sans">Obligatorio para lanzar en Banco I+D. Al enviarlo, pasa a revisión de FyQ.</p>`}
                    </div>
                    ${aesaActionBtn}
                </div>
                <div class="terminal-border bg-mars-card ${pressCompactNoAction ? 'p-3' : 'p-4'} border-t-2 border-t-mars-pink flex flex-col gap-2">
                    <div class="flex items-center justify-between gap-2">
                        <span class="text-xs font-orbitron font-black text-white uppercase inline-flex items-center gap-1">${typeof marsIcon === 'function' ? marsIcon('newspaper', 'w-4 h-4 shrink-0') : ''}<span>Prensa CEO</span></span>
                        <span class="px-2 py-0.5 text-[10px] font-mono font-bold uppercase ${hasReturnedPr ? 'bg-red-950/70 border border-red-500 text-red-300' : 'bg-slate-900 border border-slate-700 text-slate-300'}">${publishedPrCount}/${prPhases.length} Publicados${pendingReviewPrCount > 0 ? ` · ${pendingReviewPrCount} en rev.` : ''}</span>
                    </div>
                    ${pressCompactNoAction ? '' : `<p class="text-[11px] text-slate-400 font-sans">Nota F-I (${this.escapeHTML(openLabelShort)}), Reportaje F-III y Noticia F-IV. <em>F-II Anuncio lo entrega Marketing.</em></p>`}
                    <details id="ceo-press-compact-details" class="${pressCompactNoAction ? '' : 'mt-1 pt-2 border-t border-slate-800'}" ${hasReturnedPr ? 'open' : ''}>
                        <summary class="min-h-[44px] px-3 py-2 bg-slate-900 border border-mars-pink/60 text-mars-pink-soft hover:bg-mars-pink hover:text-white rounded cursor-pointer flex items-center justify-between gap-2 text-xs font-black uppercase select-none transition-colors">
                            <span class="inline-flex items-center gap-1">${hasReturnedPr ? `${typeof marsIcon === 'function' ? marsIcon('alert-triangle', 'w-4 h-4 shrink-0') : ''}<span>Subsanar Comunicado</span>` : (hasReadyPr ? '+ Redactar Comunicado' : 'Ver Comunicados CEO')}</span>
                            <span class="shrink-0">▾</span>
                        </summary>
                        <div class="mt-2 space-y-2">
                            ${prPhases.map(p => {
                                const published = coReleases[p.phase];
                                const isPrUnlocked = this.isPressReleaseUnlocked(p.phase, co);
                                return `
                                <div class="p-2.5 bg-black/60 border border-slate-800 rounded text-xs flex flex-col sm:flex-row sm:justify-between sm:items-center gap-2">
                                    <div class="min-w-0">
                                        <span class="text-white font-bold uppercase block">${this.escapeHTML(p.title)}</span>
                                        <span class="text-[10px] text-slate-400 font-mono">Plazo Máximo: ${this.escapeHTML(p.deadlineLabel)}</span>
                                    </div>
                                    <div class="shrink-0 flex flex-wrap items-center gap-1.5">
                                        ${published ? (published.status === 'RETURNED' ? `
                                            <button type="button" onclick="ui.modalPublishPressRelease('${this.escapeJsArg(p.phase)}')" class="min-h-[44px] bg-red-950/60 border border-red-400 text-red-200 hover:bg-red-500 hover:text-white font-bold uppercase text-xs px-3 py-1.5 rounded inline-flex items-center gap-1">${typeof marsIcon === 'function' ? marsIcon('refresh', 'w-4 h-4') : ''}<span>Reenviar Subsanado</span></button>
                                        ` : (() => {
                                            const isActuallyPublished = isPhasePublishedInOrbita(p.phase);
                                            const safePubUrl = published.driveUrl ? (this.sanitizeDriveUrl ? this.sanitizeDriveUrl(published.driveUrl) : encodeURI(published.driveUrl).replace(/"/g, '&quot;')) : '';
                                            if (isActuallyPublished) {
                                                return `<button type="button" onclick="ui.openMyStartupArticleInOrbita('${this.escapeJsArg(p.phase)}')" class="min-h-[44px] inline-flex items-center gap-1 px-3 py-1.5 text-xs text-emerald-300 border border-emerald-500/50 bg-emerald-950/50 hover:bg-emerald-400 hover:text-black rounded font-mono font-bold transition-colors">${typeof marsIcon === 'function' ? marsIcon('newspaper', 'w-4 h-4') : ''}<span>Ver en Órbita.</span></button>${safePubUrl ? `<a href="${safePubUrl}" target="_blank" rel="noopener noreferrer" class="min-h-[44px] inline-flex items-center px-2.5 py-1.5 text-xs text-slate-300 border border-slate-700 bg-slate-900 rounded font-mono">Doc ↗</a>` : ''}`;
                                            }
                                            return `<span class="min-h-[44px] inline-flex items-center px-3 py-1.5 text-xs text-amber-300 border border-amber-500/50 bg-amber-950/40 rounded font-mono font-bold">⏳ En revisión por Redacción</span>${safePubUrl ? `<a href="${safePubUrl}" target="_blank" rel="noopener noreferrer" class="min-h-[44px] inline-flex items-center px-2.5 py-1.5 text-xs text-cyan-300 border border-cyan-500/40 bg-cyan-950/30 rounded font-mono">Ver Doc ↗</a>` : ''}`;
                                        })()) : (!isPrUnlocked ? `
                                            <span class="min-h-[44px] inline-flex items-center px-3 py-1.5 bg-slate-900 border border-slate-800 text-slate-400 font-mono text-[11px] rounded">🔒 Abre el ${this.escapeHTML(p.phaseCutoffLabel || '')}</span>
                                        ` : `
                                            <button type="button" onclick="ui.modalPublishPressRelease('${this.escapeJsArg(p.phase)}')" class="min-h-[44px] bg-cyan-950/60 border border-cyan-400 text-cyan-300 hover:bg-cyan-400 hover:text-black font-bold uppercase text-xs px-3 py-1.5 rounded">+ Redactar Comunicado</button>
                                        `)}
                                    </div>
                                </div>`;
                            }).join('')}
                        </div>
                    </details>
                </div>
            </div>`;
        }

        // Brújula de Misión y Radar Ejecutivo de Fase (4º ESO)
        const phaseInfo = clockMetrics.phaseInfo;
        const timeProgressPct = clockMetrics.timeProgressPct;
        const daysRemaining = clockMetrics.daysRemaining;
        const phaseDefs = clockMetrics.phaseDefs;
        const phaseTotalCount = clockMetrics.phaseTotalCount;
        const phaseDeliveredCount = clockMetrics.phaseDeliveredCount;
        const phaseCeoCount = clockMetrics.phaseCeoCount;
        const phaseReturnedCount = clockMetrics.phaseReturnedCount;
        const phasePct = clockMetrics.phasePct;
        const isPhaseDanger = clockMetrics.isDanger;
        const isPhaseAllDoneSafe = clockMetrics.isAllDoneSafe;
        const isDangerAudioMuted = this.isPhaseDangerAudioMuted ? this.isPhaseDangerAudioMuted() : false;

        let timeBarColor = 'from-mars-cyan via-cyan-400 to-mars-cyan';
        let timeAlertText = `Quedan ${daysRemaining} días (${timeProgressPct}% consumido)`;
        if (isPhaseDanger || daysRemaining <= 5) {
            timeBarColor = 'from-red-500 via-mars-magenta to-red-600';
            timeAlertText = daysRemaining <= 0
                ? `¡PLAZO CERRADO! (${timeProgressPct}% consumido)`
                : `¡ÚLTIMOS ${daysRemaining} DÍA(S)! (${timeProgressPct}% consumido)`;
        } else if (daysRemaining <= 14) {
            timeBarColor = 'from-amber-400 via-mars-yellow to-amber-500';
            timeAlertText = `Cierre próximo: ${daysRemaining} días (${timeProgressPct}% consumido)`;
        }

        // Ordenación por urgencia y prioridad en las mini-fichas del Radar
        const getDefDeadlineTs = (d) => this.getDeliverableDeadlineTs ? this.getDeliverableDeadlineTs(d) : 9999999999999;
        const getDefUrgencyPrio = (dKey) => {
            const doc = docs[dKey];
            const st = doc ? doc.status : null;
            if (st === 'CEO_REVISION' || st === 'DEVUELTO_A_TECNICO' || st === 'RETURNED_BY_TEACHER') return 1;
            if (st === 'SUBMITTED_TO_CEO') return 2;
            if (st === 'EN_TALLER_OPERARIO') return 3;
            if (!doc || !doc.driveUrl || st !== 'DELIVERED_TO_TEACHER') return 4;
            return 5;
        };

        const sortedRadarDefs = [...phaseDefs].sort((a, b) => {
            const tsA = getDefDeadlineTs(a);
            const tsB = getDefDeadlineTs(b);
            if (tsA !== tsB) return tsA - tsB;
            return getDefUrgencyPrio(a.key) - getDefUrgencyPrio(b.key);
        });

        const compassCardBorderBg = isPhaseDanger
            ? 'border border-red-500/80 border-l-4 border-l-red-500 bg-gradient-to-r from-red-950/35 via-[#180710] to-slate-950 shadow-[0_0_24px_rgba(255,0,85,0.28)]'
            : (isPhaseAllDoneSafe
                ? 'border border-emerald-500/60 border-l-4 border-l-mars-green bg-gradient-to-r from-emerald-950/25 via-[#071a14] to-slate-950 shadow-[0_0_20px_rgba(0,255,102,0.18)]'
                : 'border-l-4 border-l-mars-cyan bg-gradient-to-r from-slate-950 via-[#071322] to-slate-950 shadow-[0_4px_25px_rgba(0,240,255,0.12)]');

        const phaseAlertBannerHtml = isPhaseDanger ? `
            <div class="mb-4 p-3 rounded bg-red-950/80 border border-red-400/80 flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3">
                <div class="flex items-center gap-2.5 min-w-0">
                    ${typeof marsIcon === 'function' ? marsIcon('alert-triangle', 'w-5 h-5 text-red-400 shrink-0') : ''}
                    <div class="min-w-0">
                        <span class="text-xs font-black uppercase tracking-wider text-amber-300 inline-flex items-center gap-1 flex-wrap">
                            ${typeof marsIcon === 'function' ? marsIcon('clock', 'w-3.5 h-3.5 shrink-0') : ''}<span>¡FASE EN PELIGRO! ${daysRemaining <= 0 ? 'PLAZO DE FASE AGOTADO' : `QUEDAN ${daysRemaining} DÍA(S)`} Y FALTAN ${clockMetrics.pendingDeliverablesCount} ENTREGABLE(S)</span>
                        </span>
                        <span class="text-[11px] font-mono text-red-200 block">
                            Prioriza la revisión en Bandeja de Visado y coordina con los departamentos antes del cierre (${this.escapeHTML(phaseInfo.deadline)}).
                        </span>
                    </div>
                </div>
                <button type="button" onclick="ui.togglePhaseDangerMute()" class="shrink-0 w-full sm:w-auto min-h-[44px] px-3 py-1.5 text-[11px] font-mono font-bold uppercase rounded border inline-flex items-center justify-center gap-1.5 ${isDangerAudioMuted ? 'bg-slate-900 border-slate-600 text-slate-300 hover:text-white' : 'bg-amber-950/70 border-amber-400/70 text-amber-300 hover:bg-amber-900'} transition-all whitespace-nowrap">
                    ${typeof marsIcon === 'function' ? marsIcon(isDangerAudioMuted ? 'x-circle' : 'bell', 'w-3.5 h-3.5 shrink-0') : ''}<span>${isDangerAudioMuted ? 'Sonido Silenciado' : 'Silenciar Alerta'}</span>
                </button>
            </div>` : (isPhaseAllDoneSafe ? `
            <div class="mb-4 p-3 rounded bg-emerald-950/50 border border-emerald-400/70 flex items-center gap-2.5">
                ${typeof marsIcon === 'function' ? marsIcon('check-circle', 'w-5 h-5 text-emerald-300 shrink-0') : ''}
                <span class="text-xs font-black uppercase tracking-wider text-emerald-300">
                    FASE AL DÍA — Misión Cumplida a Tiempo (${phaseDeliveredCount}/${phaseTotalCount} entregables enviados al Claustro).
                </span>
            </div>` : '');

        const compassCardHtml = `
        <div class="terminal-border ${compassCardBorderBg} p-4 sm:p-5 mb-5">
            <div class="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3 border-b border-slate-800 pb-3 mb-4">
                <div class="flex items-center gap-2.5 flex-wrap">
                    <span class="text-xs font-black uppercase px-2.5 py-1 bg-mars-cyan text-black rounded font-mono shadow-[0_0_10px_rgba(0,240,255,0.4)] inline-flex items-center gap-1">${typeof marsIcon === 'function' ? marsIcon('flag', 'w-4 h-4 shrink-0') : ''}<span>FASE ACTUAL // ${this.escapeHTML(phaseInfo.key)}</span></span>
                    <h3 class="font-orbitron font-black text-sm sm:text-base text-white uppercase tracking-wider">${this.escapeHTML(phaseInfo.name)}</h3>
                </div>
                <div class="flex items-center gap-2 font-mono text-xs">
                    <span class="text-slate-400 uppercase">Cierre Estimado:</span>
                    <span class="text-mars-yellow font-bold bg-black/60 px-2 py-0.5 border border-slate-800 rounded">${this.escapeHTML(phaseInfo.deadline)}</span>
                </div>
            </div>
            ${phaseAlertBannerHtml}
            
            <!-- DOBLE BARRA COMPARATIVA: TIEMPO vs ENTREGABLES -->
            <div class="space-y-3 mb-4 font-mono text-xs">
                <!-- Barra 1: Cronómetro de Fase -->
                <div>
                    <div class="flex justify-between items-center mb-1 text-slate-300 text-[11px] gap-2 flex-wrap">
                        <span class="uppercase inline-flex items-center gap-1 font-bold">
                            ${typeof marsIcon === 'function' ? marsIcon('clock', 'w-4 h-4 shrink-0') : ''}<span>Cronómetro de Fase (Tiempo Consumido)</span>
                        </span>
                        <span class="${isPhaseDanger ? 'text-amber-300 font-black' : 'text-mars-cyan font-bold'}">${timeAlertText}</span>
                    </div>
                    <div class="w-full bg-slate-900 h-2.5 rounded-full overflow-hidden border border-slate-800 p-0.5">
                        <div class="bg-gradient-to-r ${timeBarColor} h-full rounded-full transition-all duration-500" style="width: ${timeProgressPct}%"></div>
                    </div>
                </div>

                <!-- Barra 2: Entregables Completados -->
                ${(() => {
                    const deliveredColorClass = phaseDeliveredCount === 0
                        ? 'text-slate-400'
                        : (phaseTotalCount > 0 && phaseDeliveredCount >= phaseTotalCount ? 'text-mars-green' : 'text-mars-cyan');
                    const deliveredIcon = phaseDeliveredCount === 0 ? '○' : '✓';
                    return `
                <div>
                    <div class="flex justify-between items-center mb-1 text-slate-300 text-[11px]">
                        <span class="uppercase inline-flex items-center gap-1 font-bold">
                            ${typeof marsIcon === 'function' ? marsIcon('bar-chart', 'w-4 h-4 shrink-0') : ''}<span>Hitos Completados Fase ${this.escapeHTML(phaseInfo.key)}</span>
                        </span>
                        <span class="${deliveredColorClass} font-bold">${phaseDeliveredCount} de ${phaseTotalCount} entregados (${phasePct}%)</span>
                    </div>
                    <div class="w-full bg-slate-900 h-2.5 rounded-full overflow-hidden border border-slate-800 p-0.5">
                        <div class="bg-gradient-to-r from-mars-cyan via-teal-400 to-mars-green h-full rounded-full transition-all duration-500 shadow-[0_0_8px_rgba(0,255,102,0.4)]" style="width: ${phasePct}%"></div>
                    </div>
                </div>

                <!-- Semáforos rápidos de estado -->
                <div class="flex items-center gap-3 pt-1 text-[11px] text-slate-400 flex-wrap">
                    <span class="${deliveredColorClass} font-bold">${deliveredIcon} ${phaseDeliveredCount} Entregados al Docente</span>
                    ${phaseCeoCount > 0 ? `<span class="text-mars-yellow font-bold inline-flex items-center gap-1">${typeof marsDot === 'function' ? marsDot('yellow') : ''}<span>${phaseCeoCount} En Visado CEO</span></span>` : ''}
                    ${phaseReturnedCount > 0 ? `<span class="text-red-400 font-bold inline-flex items-center gap-1">${typeof marsDot === 'function' ? marsDot('red') : ''}<span>${phaseReturnedCount} Requiere Subsanación</span></span>` : ''}
                    <span class="inline-flex items-center gap-1">${typeof marsIcon === 'function' ? marsIcon('clock', 'w-4 h-4 shrink-0') : ''}<span>${Math.max(0, phaseTotalCount - phaseDeliveredCount - phaseCeoCount - phaseReturnedCount)} Pendientes</span></span>
                </div>`;
                })()}
            </div>

            <!-- EQUIPO POR DEPARTAMENTO -->
            ${(() => {
                const pulse = this.getCeoDeptPulseData(co);
                const auxActive = Boolean(co.auxRoleDept);
                const auxPendingReq = Boolean(co.auxRoleRequest && co.auxRoleRequest.status === 'PENDIENTE');
                const finOk = (co.deliverables?.budgetInitial?.status === 'DELIVERED_TO_TEACHER' || (co.orders || []).some(o => o.status === 'APROBADO_FINANZAS' || o.status === 'EJECUTADO' || o.status === 'COMPLETADO')) ? '✓' : '○';
                const opsOk = ((co.aiPrompts || []).length > 0 || (co.orders || []).some(o => o.status === 'EJECUTADO' || o.status === 'COMPLETADO' || o.partialExecuted)) ? '✓' : '○';
                const auxDeptNames = { FINANZAS: 'Finanzas', TECNICO: 'Ingeniería', MARKETING: 'Marketing', OPERACIONES_IA: 'Operaciones', OPERACIONES: 'Operaciones', CEO: 'CEO' };
                const auxDeptLabel = auxActive ? (auxDeptNames[co.auxRoleDept] || this.escapeHTML(co.auxRoleDept)) : '';
                const pulseChips = [
                    { label: 'Ingeniería', n: pulse.TEC.count, ok: (co.flightTests || []).length > 0 ? '✓' : '○', title: 'Pedidos I+D / Taller / Entregables', action: `ui.openCeoDeptPulseModal('${this.escapeJsArg('TEC')}')` },
                    { label: 'Finanzas', n: pulse.FIN.count, ok: finOk, title: 'Autorizaciones Finanzas / ECO', action: `ui.openCeoDeptPulseModal('${this.escapeJsArg('FIN')}')` },
                    { label: 'Marketing', n: pulse.MKT.count, ok: co.slogan ? '✓' : '○', title: 'Marca, Campañas y Entregables', action: `ui.openCeoDeptPulseModal('${this.escapeJsArg('MKT')}')` },
                    { label: 'Operaciones', n: pulse.OPS.count, ok: opsOk, title: 'Recepción Taller, IA y Entregables', action: `ui.openCeoDeptPulseModal('${this.escapeJsArg('OPS')}')` }
                ];
                if (auxActive) {
                    pulseChips.push({ label: `Auxiliar (${auxDeptLabel})`, n: 0, ok: '✓', title: 'Socio Auxiliar vinculado', action: "ui.navigate('resolutions', { subTab: 'gestiones', anchorId: 'resolutions-aux-panel' })" });
                } else if (auxPendingReq) {
                    pulseChips.push({ label: 'Auxiliar', n: 1, ok: '⏳', title: 'Solicitud de Socio Auxiliar pendiente', action: "ui.navigate('resolutions', { subTab: 'gestiones', anchorId: 'resolutions-aux-panel' })" });
                }
                return `
                <div class="pt-3 border-t border-slate-800/80 mb-3 flex flex-wrap items-center justify-between gap-2">
                    <span class="text-[11px] font-mono font-bold text-mars-cyan uppercase inline-flex items-center gap-1">${typeof marsIcon === 'function' ? marsIcon('users', 'w-4 h-4 shrink-0') : ''}<span>Equipos:</span></span>
                    <div class="flex flex-wrap gap-1.5">
                        ${pulseChips.map(ch => `
                            <button type="button" onclick="${ch.action}" title="${this.escapeAttr(ch.title)}" class="min-h-[44px] px-3 py-1.5 text-xs font-mono rounded border transition-colors inline-flex items-center gap-1 ${ch.n > 0 ? 'bg-amber-950/50 border-amber-500/60 text-amber-300 font-bold hover:bg-amber-400 hover:text-black' : 'bg-slate-900 border-slate-700 text-slate-300 hover:border-mars-cyan hover:text-white'}">
                                <span>${ch.label} ·</span>${ch.n > 0 ? `${typeof marsIcon === 'function' ? marsIcon('clock', 'w-4 h-4 shrink-0') : ''}<span>${ch.n}</span>` : `<span>${ch.ok}</span>`}
                            </button>
                        `).join('')}
                    </div>
                </div>`;
            })()}

            <!-- CUADRÍCULA DE MINI-FICHAS DE ENTREGABLES DE FASE (ORDENADOS POR URGENCIA) -->
            <details id="ceo-phase-radar-details" class="pt-3 border-t border-slate-800/80">
                <summary class="cursor-pointer min-h-[44px] flex justify-between items-center gap-2 py-1 select-none">
                    <span class="text-xs font-mono text-mars-cyan uppercase font-bold tracking-wider inline-flex items-center gap-1">
                        ${typeof marsIcon === 'function' ? marsIcon('clipboard-list', 'w-4 h-4 shrink-0') : ''}<span>Ver todos los entregables de Fase ${this.escapeHTML(phaseInfo.key)} (${phaseDeliveredCount}/${phaseTotalCount} listos)</span>
                    </span>
                    <span class="text-mars-cyan shrink-0">▼</span>
                </summary>
                <div class="mt-2.5 flex justify-end">
                    <button type="button" onclick="ui.navigate('role_deliverables')" class="min-h-[44px] px-3 py-1.5 text-xs font-mono font-bold bg-slate-900 border border-mars-cyan/50 text-mars-cyan hover:bg-mars-cyan hover:text-black rounded transition-colors inline-flex items-center gap-1">
                        ${typeof marsIcon === 'function' ? marsIcon('clipboard-list', 'w-4 h-4 shrink-0') : ''}<span>Ir a Supervisión de Entregas →</span>
                    </button>
                </div>
                ${(() => {
                    const radarCount = sortedRadarDefs.length;
                    const radarGridClass = radarCount >= 6
                        ? 'grid grid-cols-1 sm:grid-cols-2 mars-radar-6 gap-2 mt-3'
                        : (radarCount === 5
                            ? 'grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-2 mt-3'
                            : (radarCount === 3
                                ? 'grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5 mt-3'
                                : 'grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5 mt-3'));
                    return `<div class="${radarGridClass}">`;
                })()}
                    ${sortedRadarDefs.map(def => {
                        const doc = docs[def.key];
                        const st = doc ? doc.status : null;
                        const isDelivered = st === 'DELIVERED_TO_TEACHER';
                        const isSubmittedCeo = st === 'SUBMITTED_TO_CEO';
                        const isReturned = (st === 'CEO_REVISION' || st === 'DEVUELTO_A_TECNICO' || st === 'RETURNED_BY_TEACHER');

                        const sched = (state.data?.config?.deliverableSchedule && state.data.config.deliverableSchedule[def.key]) || {};
                        const dlDateStr = sched.deadline || (state.data?.config?.deadlines && state.data.config.deadlines[def.key]) || def.defaultDate || '';
                        let shortDl = '--';
                        if (dlDateStr) {
                            try {
                                const dObj = new Date(dlDateStr);
                                shortDl = dObj.toLocaleDateString('es-ES', { day: '2-digit', month: 'short' });
                            } catch (_) { shortDl = dlDateStr.slice(0, 10); }
                        }

                        const shortDeptName = def.role === 'FINANZAS' ? 'FINANZAS' : def.role === 'TECNICO' ? 'TÉCNICO' : def.role === 'MARKETING' ? 'MARKETING' : (def.role === 'OPERACIONES_IA' || def.role === 'OPERACIONES') ? 'OPERACIONES' : def.role;
                        const deptRole = `${shortDeptName} (${def.subject || 'PROY'})`;

                        const urg = this.getDeliverableUrgencyStyle(def, doc, co);
                        let cardBorder = urg.cardClass;
                        let badgeHtml = `<span class="text-[11px] font-mono uppercase px-1.5 py-0.5 rounded bg-black/60 text-slate-300 border border-slate-700">👉 Turno: ${this.escapeHTML(shortDeptName)}</span>`;

                        if (isSubmittedCeo) {
                            badgeHtml = '<span class="bg-amber-400 text-black font-black text-[11px] uppercase px-1.5 py-0.5 rounded font-orbitron">🚨 Turno: CEO</span>';
                        } else if (isReturned) {
                            badgeHtml = doc?.returnByTeacher
                                ? '<span class="bg-red-600 text-white font-black text-[11px] uppercase px-1.5 py-0.5 rounded font-mono">🚨 Subsanar</span>'
                                : `<span class="bg-red-600 text-white font-black text-[11px] uppercase px-1.5 py-0.5 rounded font-mono">↩️ ${this.escapeHTML(shortDeptName)}</span>`;
                        } else if (isDelivered) {
                            badgeHtml = urg.tone === 'DELIVERED_LATE'
                                ? '<span style="background-color: var(--mars-inline-err-bg, rgba(255, 0, 85, 0.2)) !important; border: 1px solid var(--mars-inline-err-bd, #ff0055) !important; color: var(--mars-inline-err-soft-fg, #fecaca) !important; font-weight: bold !important;" class="text-[11px] uppercase px-1.5 py-0.5 rounded font-mono">⚠️ Fuera de plazo</span>'
                                : '<span style="background-color: var(--mars-inline-ok-bg, rgba(0, 255, 102, 0.15)) !important; border: 1px solid var(--mars-inline-ok-bd, #00ff66) !important; color: var(--mars-inline-ok-fg, #00ff66) !important; font-weight: bold !important;" class="text-[11px] uppercase px-1.5 py-0.5 rounded font-mono">🏛️ En Claustro</span>';
                        }
                        const showUrgLine = (urg.tone === 'OVERDUE' || urg.tone === 'URGENT' || urg.tone === 'SOON' || urg.tone === 'DELIVERED_LATE') && urg.label;

                        return `
                        <button type="button" onclick="ui.inspectDeliverableDrawer('${this.escapeJsArg(co.id || state.user.coId)}', '${this.escapeJsArg(def.key)}')" class="terminal-border p-2.5 border rounded ${cardBorder} cursor-pointer transition-all hover:scale-[1.01] flex flex-col justify-between text-left w-full min-h-[44px]">
                            <div class="w-full">
                                <div class="flex justify-between items-start gap-1 mb-1">
                                    <span class="text-[11px] font-mono font-bold text-mars-cyan uppercase tracking-wider truncate">${this.escapeHTML(deptRole)}</span>
                                    <span class="text-[11px] font-mono ${showUrgLine ? urg.textClass : 'text-slate-400'} shrink-0">${this.escapeHTML(shortDl)}</span>
                                </div>
                                <h4 class="text-xs font-bold text-white uppercase line-clamp-2 leading-snug mb-1" title="${this.escapeHTML(def.name)}">
                                    ${this.escapeHTML(def.shortName || def.name)}
                                </h4>
                                ${showUrgLine ? `<div class="text-[10px] font-mono ${urg.textClass} mb-1.5">${this.escapeHTML(urg.label)}</div>` : '<div class="mb-1.5"></div>'}
                            </div>
                            <div class="flex justify-between items-center pt-2 border-t border-slate-800/60 mt-1 w-full gap-1">
                                ${badgeHtml}
                                <span class="text-xs text-mars-cyan font-mono hover:text-white shrink-0">Ver ➔</span>
                            </div>
                        </button>`;
                    }).join('')}
                </div>
            </details>
        </div>`;

        const openMotionsPendingMyVote = (co.votingMotions || []).filter(m => m && m.status === 'ABIERTA' && !(m.votes && m.votes[state.user?.role])).length;
        const isUnassignedAux = (!isCEO && state.user.role === 'AUXILIAR' && !co.auxRoleDept);
        let auxWelcomeCardHtml = '';
        if (isUnassignedAux) {
            const auxReq = co.auxRoleRequest;
            const reqText = (auxReq && auxReq.status === 'PENDIENTE')
                ? `⏳ El CEO ya ha solicitado vincularte a <strong>${this.escapeHTML(auxReq.dept)}</strong> (pendiente de autorización docente).`
                : 'Aún no tienes un departamento asignado. Pide al CEO que solicite tu vinculación desde su Sala de Mando o en Trámites (botón «Gestionar Auxiliar»).';
            auxWelcomeCardHtml = `
            <div class="terminal-border bg-mars-card p-5 border-t-4 border-t-mars-yellow space-y-3">
                <div class="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800 pb-2.5">
                    <div>
                        <span class="text-[10px] font-mono uppercase px-2 py-0.5 bg-mars-yellow/20 border border-mars-yellow text-mars-yellow font-bold">Rol Comodín // Clase ${this.escapeHTML(co.classGroup || 'A')}</span>
                        <h3 class="font-orbitron font-black text-sm sm:text-base text-white uppercase mt-1 flex items-center gap-1">${typeof marsIcon === 'function' ? marsIcon('handshake', 'w-5 h-5 shrink-0') : ''}<span>Tu Misión Hoy como Socio Auxiliar</span></h3>
                    </div>
                    <div class="flex flex-wrap items-center gap-1.5 text-[11px] font-mono">
                        <span class="px-2 py-0.5 rounded bg-slate-900 border border-slate-700 text-amber-300 font-bold">Hitos F-${this.escapeHTML(phaseInfo.key)}: ${phaseDeliveredCount}/${phaseTotalCount}</span>
                        <span class="px-2 py-0.5 rounded bg-slate-900 border border-slate-700 ${openMotionsPendingMyVote > 0 ? 'text-mars-yellow' : 'text-mars-cyan'} font-bold">Votos: ${openMotionsPendingMyVote}</span>
                    </div>
                </div>
                <p class="text-xs text-slate-200 font-sans leading-relaxed">${reqText}</p>
                <div class="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-1">
                    <button type="button" onclick="ui.roleDeliverablesScope='ALL'; ui.navigate('role_deliverables', { section: 'deliverables' });" class="min-h-[44px] bg-mars-cyan text-black font-black uppercase text-xs px-3 py-2 hover:bg-white transition-all rounded-sm inline-flex items-center justify-center gap-1">${typeof marsIcon === 'function' ? marsIcon('search', 'w-4 h-4') : ''}<span>1. Auditar Drive del Equipo ➔</span></button>
                    <button type="button" onclick="ui.navigate('resolutions', { subTab: 'decisiones', anchorId: 'resolutions-motions-panel' })" class="min-h-[44px] bg-slate-900 border border-mars-cyan text-mars-cyan hover:bg-mars-cyan hover:text-black font-bold uppercase text-xs px-3 py-2 transition-all rounded-sm inline-flex items-center justify-center gap-1">${typeof marsIcon === 'function' ? marsIcon('vote', 'w-4 h-4') : ''}<span>2. Votar en Asamblea (${openMotionsPendingMyVote}) ➔</span></button>
                </div>
                <details class="bg-black/50 border border-slate-800 rounded p-2.5 text-xs">
                    <summary class="min-h-[44px] flex items-center justify-between cursor-pointer text-amber-300 font-bold select-none">
                        <span>🔍 ¿Cómo auditar un enlace Drive del equipo en 30 segundos?</span>
                        <span class="text-mars-cyan shrink-0">▼</span>
                    </summary>
                    <ol class="mt-2 pt-2 border-t border-slate-800 space-y-1 text-slate-300 pl-4 list-decimal font-sans">
                        <li>Pulsa <strong>[1. Auditar Drive del Equipo]</strong> y abre el enlace que subió el departamento.</li>
                        <li>Ábrelo en una pestaña de <strong>incógnito</strong>: si pide iniciar sesión o acceso, avísales para que activen <strong>«Fomento centros de enseñanza (Lector)»</strong>.</li>
                        <li>Comprueba que no hay nombres ni datos personales reales y que el documento no está vacío.</li>
                    </ol>
                </details>
            </div>`;
        }

        const isAssignedAuxDash = (state.user.role === 'AUXILIAR' && Boolean(co.auxRoleDept));
        const auxLandingByDept = { 'FINANZAS': 'finance', 'TECNICO': 'engineering', 'OPERACIONES_IA': 'cart', 'OPERACIONES': 'cart', 'MARKETING': 'brand', 'CEO': 'dashboard' };
        const auxAssignedPillHtml = isAssignedAuxDash ? `
            <div class="bg-cyan-950/50 border border-mars-cyan/60 px-3.5 py-2.5 rounded flex flex-wrap items-center justify-between gap-2 text-xs">
                <span class="text-cyan-200 font-sans">🤝 <strong>Apoyando a ${this.escapeHTML(co.auxRoleDept.replace('_', ' '))}</strong> · Mismos permisos en este departamento + tu voto propio en Asamblea.</span>
                ${co.auxRoleDept !== 'CEO' ? `<button type="button" onclick="ui.navigate('${auxLandingByDept[co.auxRoleDept] || 'dashboard'}')" class="min-h-[44px] px-3 py-1.5 bg-mars-cyan text-black font-black uppercase text-xs rounded-sm hover:bg-white transition-colors">Ir a mi panel de ${this.escapeHTML(co.auxRoleDept.replace('_', ' '))} ➔</button>` : ''}
            </div>` : '';

        const wrapper = document.createElement('div');
        wrapper.className = 'space-y-6';
        wrapper.innerHTML = `
            ${auxAssignedPillHtml}
            ${auxWelcomeCardHtml}

            ${isUnassignedAux ? '' : `
            <!-- CABECERA DE SALA DE MANDO -->
            <div class="terminal-border bg-mars-card p-5 sm:p-6 border-t-4 border-t-mars-cyan">
                <div class="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 border-b border-mars-border pb-4">
                    <div class="flex items-center gap-3.5 sm:gap-4 min-w-0">
                        ${this.renderCompanyLogoHtml(co, 'w-14 h-14 sm:w-16 sm:h-16')}
                        <div class="min-w-0">
                            <div class="flex items-center gap-2.5 mb-1.5 flex-wrap">
                                <span class="px-2.5 py-0.5 text-xs font-black uppercase bg-mars-cyan/20 border border-mars-cyan text-mars-cyan">
                                    ${isCEO ? 'DIRECCIÓN GENERAL · SALA DE MANDO' : '🤝 PANEL AUXILIAR · APOYO GENERAL'}
                                </span>
                                <span class="text-xs text-slate-400 font-mono">[CLASE ${this.escapeHTML(co.classGroup || 'A')}]</span>
                            </div>
                            <h2 class="text-xl sm:text-2xl font-orbitron font-black text-white uppercase tracking-tight">
                                ${this.escapeHTML(co.name)}
                            </h2>
                            <p class="text-xs text-slate-300 mt-0.5">${isCEO ? 'Revisa los trabajos de tu equipo, controla la fase y gestiona los trámites clave.' : 'Apoyo al equipo, auditoría de enlaces Drive y seguimiento de fase.'}</p>
                        </div>
                    </div>
                    ${(isCEO && state.user.role !== 'AUXILIAR') ? `
                    <div class="shrink-0 w-full sm:w-auto">
                        <button type="button" onclick="ui.modalCreateAuxRole()" class="min-h-[44px] w-full sm:w-auto inline-flex items-center justify-center bg-slate-900 border border-mars-cyan/60 text-mars-cyan px-3.5 py-2 text-xs font-bold uppercase hover:bg-mars-cyan hover:text-black transition-all whitespace-nowrap rounded-sm">👥 Auxiliar</button>
                    </div>` : ''}
                </div>

                <!-- KPIs RÁPIDOS -->
                <div class="grid grid-cols-1 sm:grid-cols-3 gap-3 mt-4">
                    ${(() => {
                        const rawBal = Number(co.balance || 0);
                        const committedB2C = typeof state.getCommittedB2CBalance === 'function' ? state.getCommittedB2CBalance(co) : 0;
                        const freeBal = typeof state.getFreeVirtualBalance === 'function' ? state.getFreeVirtualBalance(co) : rawBal;
                        if (committedB2C > 0) {
                            const freeCls = freeBal <= 0 ? 'text-mars-magenta' : 'text-mars-cyan';
                            return `
                    <button type="button" onclick="ui.modalCeoLedgerPreview()" class="flex flex-col items-start text-left w-full bg-black/50 hover:bg-black/80 p-3 sm:p-4 border border-slate-800 hover:border-mars-cyan/70 transition-all min-h-[44px]">
                        <span class="text-[10px] sm:text-xs text-slate-400 font-bold uppercase block mb-1">Saldo libre</span>
                        <p class="text-base sm:text-xl font-orbitron font-black ${freeCls} whitespace-nowrap tabular-nums">${freeBal.toFixed(2)} €v</p>
                        <span class="text-[10px] text-amber-300 font-mono leading-tight mt-0.5">Caja: ${rawBal.toFixed(2)} €v · Reservado: -${committedB2C.toFixed(2)} €v (pend. Ops)</span>
                        <span class="text-[10px] text-mars-cyan font-mono mt-0.5">🔍 Ver movimientos ↗</span>
                    </button>`;
                        }
                        return `
                    <button type="button" onclick="ui.modalCeoLedgerPreview()" class="flex flex-col items-start text-left w-full bg-black/50 hover:bg-black/80 p-3 sm:p-4 border border-slate-800 hover:border-mars-green/70 transition-all min-h-[44px]">
                        <span class="text-[10px] sm:text-xs text-slate-400 font-bold uppercase block mb-1">Saldo de la empresa</span>
                        <p class="text-base sm:text-xl font-orbitron font-black ${rawBal <= 0 ? 'text-mars-magenta' : 'text-mars-green'} whitespace-nowrap tabular-nums">${rawBal.toFixed(2)} €v</p>
                        <span class="text-[10px] text-mars-cyan font-mono mt-0.5">🔍 Ver movimientos ↗</span>
                    </button>`;
                    })()}
                    <div class="bg-black/50 p-3 sm:p-4 border border-slate-800">
                        <span class="text-[10px] sm:text-xs text-slate-400 font-bold uppercase block mb-1">Gasto neto</span>
                        <p class="text-base sm:text-xl font-orbitron font-black text-mars-cyan whitespace-nowrap tabular-nums">${netOpCosts.toFixed(2)} €v</p>
                        <span class="text-[10px] text-slate-400 font-mono">${sponsorAmt > 0 ? `Patrocinio: -${sponsorAmt.toFixed(2)} €v ${sponsorTierLabel ? this.getSponsorTierBadge(sponsorTierLabel) : ''}` : 'Sin patrocinios'}</span>
                    </div>
                    <button type="button" onclick="ui.scrollToAnchor('ceo-phase-radar-details')" class="flex flex-col items-start text-left w-full bg-black/50 hover:bg-black/80 p-3 sm:p-4 border border-slate-800 hover:border-amber-400/70 transition-all min-h-[44px]">
                        <span class="text-[10px] sm:text-xs text-slate-400 font-bold uppercase block mb-1">Hitos Fase ${this.escapeHTML(phaseInfo.key)}</span>
                        <p class="text-base sm:text-xl font-orbitron font-black ${phaseDeliveredCount === 0 ? 'text-slate-300' : (phaseTotalCount > 0 && phaseDeliveredCount >= phaseTotalCount ? 'text-mars-green' : 'text-amber-400')}">${phaseDeliveredCount} / ${phaseTotalCount}</p>
                        <span class="text-[10px] text-amber-300 font-mono mt-0.5">Ver detalle de entregas ▾</span>
                    </button>
                </div>
            </div>`}

            ${ceoTrayHtml}
            ${typeof this.renderContestDashboardBanner === 'function' ? this.renderContestDashboardBanner(co) : ''}
            ${compassCardHtml}
            ${ceoGovernanceModulesHtml}
        `;
        el.appendChild(wrapper);
    },

    getCeoDeptPulseData(co) {
        const docs = co?.deliverables || {};
        const defs = (typeof DELIVERABLES_DEF !== 'undefined') ? DELIVERABLES_DEF : [];
        const coId = co?.id || state.user?.coId;

        const tecItems = [];
        defs.filter(d => d.role === 'TECNICO' && docs[d.key] && (docs[d.key].status === 'CEO_REVISION' || docs[d.key].status === 'DEVUELTO_A_TECNICO')).forEach(d => {
            tecItems.push({
                label: `Entregable devuelto: ${d.shortName || d.name || d.key}`,
                hint: 'Revisa su estado en Entregables y avisa al Técnico para que lo corrija.',
                target: 'deliverables'
            });
        });
        if (docs.hoja_taller_fyq?.status === 'DEVUELTO_A_TECNICO') {
            tecItems.push({
                label: 'Hoja de Taller devuelta al Técnico',
                hint: 'Avisa al Técnico para actualizar las instrucciones del prototipo.',
                target: 'deliverables'
            });
        }
        (co?.specialItemRequests || []).filter(r => r && (r.status === 'DEVUELTO_CEO' || r.status === 'RECHAZADO_CEO')).forEach(r => {
            tecItems.push({
                label: `Solicitud I+D devuelta (${r.name || 'Pieza personalizada'})`,
                hint: 'El Dpto. Técnico (o su Auxiliar vinculado) puede corregirla desde su panel de Ingeniería. Avísale en clase.',
                target: null
            });
        });
        if ((co?.cart || []).length > 0) {
            tecItems.push({
                label: `Carrito de compra sin enviar (${co.cart.length} ítem(s))`,
                hint: 'El Dpto. Técnico (o su Auxiliar vinculado) puede enviar el carrito a Finanzas desde SUPER-MARSKET. Avísale.',
                target: null
            });
        }

        const finItems = [];
        const finPendOrders = (co?.orders || []).filter(o => o && o.status === 'PENDIENTE_FINANZAS').length;
        if (finPendOrders > 0) {
            finItems.push({
                label: `${finPendOrders} pedido(s) B2C pendiente(s) de autorización`,
                hint: 'Finanzas debe aprobar o rechazar la compra desde su panel.',
                target: 'orders'
            });
        }
        const finPendB2B = (state.data?.b2bMarket || []).filter(o => o && o.sellerCoId === coId && o.status === 'PENDIENTE_FINANZAS').length;
        if (finPendB2B > 0) {
            finItems.push({
                label: `${finPendB2B} operación(es) B2B pendiente(s) de Finanzas`,
                hint: 'Finanzas debe revisar la oferta B2B en su panel.',
                target: 'orders'
            });
        }
        const finPendMkt = (co?.marketingCampaigns || []).filter(c => c && c.status === 'PENDIENTE_FINANZAS').length;
        if (finPendMkt > 0) {
            finItems.push({
                label: `${finPendMkt} campaña(s) de Marketing esperando pago`,
                hint: 'Finanzas debe autorizar el pago de la campaña.',
                target: 'orders'
            });
        }
        defs.filter(d => d.role === 'FINANZAS' && docs[d.key] && (docs[d.key].status === 'CEO_REVISION' || docs[d.key].status === 'DEVUELTO_A_TECNICO')).forEach(d => {
            finItems.push({
                label: `Entregable ECO devuelto: ${d.shortName || d.name || d.key}`,
                hint: 'Avisa a Finanzas para que corrija y reenvíe el documento.',
                target: 'deliverables'
            });
        });

        const mktItems = [];
        if (co?.brandApproval && ['DEVUELTO_CEO', 'RECHAZADO'].includes(co.brandApproval.status)) {
            mktItems.push({
                label: 'Propuesta de marca / eslogan devuelta',
                hint: 'El Dpto. de Marketing (o su Auxiliar vinculado) puede editarla y reenviarla desde su panel. Avísale en clase.',
                target: null
            });
        }
        (co?.marketingCampaigns || []).forEach(c => {
            (c?.executedActions || []).forEach(a => {
                if (a && a.status === 'RECHAZADO_CEO') {
                    mktItems.push({
                        label: `Acción de campaña devuelta (${a.title || c.name || 'Campaña'})`,
                        hint: 'El Dpto. de Marketing (o su Auxiliar vinculado) puede corregir la acción desde su panel. Avísale.',
                        target: null
                    });
                }
            });
        });
        defs.filter(d => d.role === 'MARKETING' && docs[d.key] && (docs[d.key].status === 'CEO_REVISION' || docs[d.key].status === 'DEVUELTO_A_TECNICO')).forEach(d => {
            mktItems.push({
                label: `Entregable MKT devuelto: ${d.shortName || d.name || d.key}`,
                hint: 'Avisa a Marketing para corregir y reenviar el documento.',
                target: 'deliverables'
            });
        });

        const opsItems = [];
        const opsOrders = (co?.orders || []).filter(o => o && (o.status === 'APROBADO_FINANZAS' || o.status === 'APROBADO_DOCENTE')).length;
        if (opsOrders > 0) {
            opsItems.push({
                label: `${opsOrders} pedido(s) aprobado(s) pendiente(s) de recepción en Taller`,
                hint: 'Operaciones debe recepcionarlo introduciendo el coste real (€).',
                target: 'orders'
            });
        }
        const opsAi = (co?.aiPrompts || []).filter(p => p && p.status === 'PENDIENTE_VALIDACION').length;
        if (opsAi > 0) {
            opsItems.push({
                label: `${opsAi} registro(s) en Bitácora IA pendiente(s) de validación`,
                hint: 'Operaciones/LYE tienen registros de IA esperando revisión.',
                target: null
            });
        }
        if (docs.hoja_taller_fyq?.status === 'EN_TALLER_OPERARIO') {
            opsItems.push({
                label: 'Hoja de Taller esperando montaje en Operaciones',
                hint: 'Avisa a Operaciones para documentar el montaje y devolverla al Técnico.',
                target: 'deliverables'
            });
        }
        defs.filter(d => (d.role === 'OPERACIONES_IA' || d.role === 'OPERACIONES') && docs[d.key] && !(d.key === 'hoja_taller_fyq' && docs[d.key].status === 'DEVUELTO_A_TECNICO') && (docs[d.key].status === 'CEO_REVISION' || docs[d.key].status === 'DEVUELTO_A_TECNICO')).forEach(d => {
            opsItems.push({
                label: `Entregable OPS devuelto: ${d.shortName || d.name || d.key}`,
                hint: 'Avisa a Operaciones para corregir y reenviar el documento.',
                target: 'deliverables'
            });
        });

        // Entregables abiertos y aún sin enviar de fases/fechas desbloqueadas
        const isPendingOpenDeliverable = (d) => {
            if (!d || !d.key) return false;
            const phase = typeof this.getDeliverablePhase === 'function' ? this.getDeliverablePhase(d.key) : (d.phase || 'I');
            if (typeof this.isPhaseUnlocked === 'function' && !this.isPhaseUnlocked(phase, co)) return false;
            if (typeof this.isDeliverableLocked === 'function' && this.isDeliverableLocked(d.key, co)) return false;
            const st = String(docs[d.key]?.status || '').toUpperCase();
            return !['SUBMITTED_TO_CEO', 'DELIVERED_TO_TEACHER', 'DOCENTE_REVIEW_DELIVERABLE', 'REVIEWED', 'ACCEPTED', 'GRADED', 'APPROVED', 'CEO_REVISION', 'DEVUELTO_A_TECNICO', 'EN_TALLER_OPERARIO'].includes(st);
        };
        defs.filter(isPendingOpenDeliverable).forEach(d => {
            const labelName = d.shortName || d.name || d.key;
            if (d.key === 'hoja_taller_fyq') {
                tecItems.push({
                    label: `Entregable pendiente: ${labelName}`,
                    hint: 'Avisa al Técnico para enviar la Hoja de Taller a Operaciones.',
                    target: 'deliverables'
                });
                return;
            }
            if (d.role === 'TECNICO') {
                tecItems.push({
                    label: `Entregable pendiente: ${labelName}`,
                    hint: 'Avisa al Técnico para subir el enlace Drive del documento.',
                    target: 'deliverables'
                });
            } else if (d.role === 'FINANZAS') {
                finItems.push({
                    label: `Entregable ECO pendiente: ${labelName}`,
                    hint: 'Avisa a Finanzas para subir el enlace Drive de Economía.',
                    target: 'deliverables'
                });
            } else if (d.role === 'MARKETING') {
                mktItems.push({
                    label: `Entregable MKT pendiente: ${labelName}`,
                    hint: 'Avisa a Marketing para subir el enlace Drive del documento.',
                    target: 'deliverables'
                });
            } else if (d.role === 'OPERACIONES_IA' || d.role === 'OPERACIONES') {
                opsItems.push({
                    label: `Entregable OPS pendiente: ${labelName}`,
                    hint: 'Avisa a Operaciones para subir el enlace Drive del documento.',
                    target: 'deliverables'
                });
            }
        });

        return {
            TEC: { title: '⚙️ Departamento Técnico (I+D)', ordersDept: 'TECNICO', count: tecItems.length, items: tecItems },
            FIN: { title: '💰 Departamento de Finanzas (ECO)', ordersDept: 'ALL', count: finItems.length, items: finItems },
            MKT: { title: '🎨 Departamento de Marketing', ordersDept: 'MARKETING', count: mktItems.length, items: mktItems },
            OPS: { title: '📦 Departamento de Operaciones e IA', ordersDept: 'OPERACIONES', count: opsItems.length, items: opsItems }
        };
    },

    openCeoDeptPulseModal(deptKey) {
        const co = state.data?.companies?.[state.user?.coId];
        if (!co) return;
        const pulse = this.getCeoDeptPulseData(co);
        const dept = pulse[String(deptKey || '').toUpperCase()];
        if (!dept) return;

        const hasDeliverables = dept.items.some(it => it.target === 'deliverables');
        const hasOrders = dept.items.some(it => it.target === 'orders');

        const html = dept.items.length === 0
            ? `<div class="bg-emerald-950/30 border border-emerald-500/40 rounded p-4 text-xs font-mono text-emerald-300">✓ Sin pendientes bloqueantes en este departamento.</div>`
            : `<div class="space-y-2.5 text-xs">
                <p class="text-[11px] font-mono text-slate-300">Resumen de tareas pendientes en este departamento (${dept.items.length}):</p>
                ${dept.items.map(it => `
                    <div class="bg-slate-950/90 border border-amber-500/40 rounded p-3 space-y-1">
                        <div class="font-bold text-amber-300">⏳ ${this.escapeHTML(it.label)}</div>
                        <div class="text-[11px] text-slate-300">${this.escapeHTML(it.hint)}</div>
                    </div>
                `).join('')}
            </div>`;

        const actionsArr = [];
        if (hasDeliverables) {
            actionsArr.push(`<button type="button" onclick="ui.closeModal(); ui.roleDeliverablesScope='ALL'; ui.navigate('role_deliverables')" class="min-h-[44px] px-4 py-2 bg-mars-cyan text-black text-xs font-black uppercase rounded hover:bg-white transition-colors">📤 Ver en Entregables</button>`);
        }
        if (hasOrders) {
            actionsArr.push(`<button type="button" onclick="ui.closeModal(); ui.ordersDeptFilter='${this.escapeJsArg(dept.ordersDept)}'; ui.ordersFilterTab='EN_PROCESO'; ui.navigate('orders')" class="min-h-[44px] px-4 py-2 bg-amber-400 text-black text-xs font-black uppercase rounded hover:bg-white transition-colors">📡 Ver en Seguimiento de Órdenes</button>`);
        }
        this.showModal(`📡 Pulso // ${dept.title}`, html, actionsArr.join(''), 'max-w-lg');
    },

    setRoleDeliverablesPhaseFilter(phase) {
        const co = state.data?.companies?.[state.user?.coId];
        if (phase !== 'ALL' && !ui.isPhaseUnlocked(phase, co)) {
            ui.notify(`La Fase ${phase} aún no ha comenzado.`, 'warning');
            return;
        }
        this.roleDeliverablesPhase = phase || 'ALL';
        this.render();
    },

    setRoleDeliverablesStatusFilter(status) {
        const next = status || 'ALL';
        this.roleDeliverablesStatus = (this.roleDeliverablesStatus === next && next !== 'ALL') ? 'ALL' : next;
        this.render();
    },

    setRoleDeliverablesSection(section) {
        this.roleDeliverablesSection = section || 'deliverables';
        this.render();
    },

    setRoleDeliverablesScopeFilter(scope) {
        this._roleDeliverablesScopeTouched = true;
        this.roleDeliverablesScope = scope || 'MY_ROLE';
        this.render();
    },

    viewRoleDeliverables(el) {
        if (!el || !state.user) return;
        const co = state.data.companies[state.user.coId];
        if (!co) return auth.logout();

        const activeSection = this.roleDeliverablesSection || 'deliverables';

        const role = state.user.role;
        const effectiveRole = this.getEffectiveRole(co);
        const isCEO = effectiveRole === 'CEO';
        const isAux = role === 'AUXILIAR';
        const auxDept = isAux ? co?.auxRoleDept : null;

        const defs = typeof DELIVERABLES_DEF !== 'undefined' ? DELIVERABLES_DEF : [];
        const docs = co.deliverables || {};

        const activePhaseInfo = (typeof ui.getCurrentPhaseInfo === 'function') ? ui.getCurrentPhaseInfo() : { id: 'I', key: 'I' };
        const activePhaseId = activePhaseInfo.id || activePhaseInfo.key || 'I';

        // 1. Apertura Automática en Fase Activa y Reseteo si la fase guardada está bloqueada
        if (!this.roleDeliverablesPhase) {
            this.roleDeliverablesPhase = activePhaseId;
        } else if (this.roleDeliverablesPhase !== 'ALL' && !ui.isPhaseUnlocked(this.roleDeliverablesPhase, co)) {
            this.roleDeliverablesPhase = activePhaseId;
        }

        const phaseFilter = this.roleDeliverablesPhase || activePhaseId;
        const statusFilter = this.roleDeliverablesStatus || 'ALL';

        // 2. Blindaje de fases no iniciadas para alumnado
        const isAdmin = Boolean(state.user?.admin);
        const availableDefs = isAdmin
            ? defs
            : defs.filter(d => {
                const p = ui.getDeliverablePhase ? ui.getDeliverablePhase(d.key) : (d.phase || 'I');
                return ui.isPhaseUnlocked(p, co);
            });

        // 3. Filtrado por Fase de trabajo
        const phaseDefs = (phaseFilter === 'ALL')
            ? availableDefs
            : availableDefs.filter(d => (ui.getDeliverablePhase ? ui.getDeliverablePhase(d.key) : (d.phase || 'I')) === phaseFilter);

        // 4. Filtrado por Rol / Ámbito
        let myRolePhaseDefs = phaseDefs;
        if (isCEO) {
            myRolePhaseDefs = phaseDefs.filter(d => d.role === 'CEO' || (docs[d.key] && (docs[d.key].status === 'SUBMITTED_TO_CEO' || ((docs[d.key].status === 'CEO_REVISION' || docs[d.key].status === 'DEVUELTO_A_TECNICO') && Boolean(docs[d.key].returnByTeacher)))));
        } else if (effectiveRole === 'OPERACIONES_IA' || effectiveRole === 'OPERACIONES') {
            myRolePhaseDefs = phaseDefs.filter(d => d.role === 'OPERACIONES_IA' || d.role === 'OPERACIONES' || (d.key === 'hoja_taller_fyq' && docs[d.key]?.status === 'EN_TALLER_OPERARIO'));
        } else if (effectiveRole === 'TECNICO') {
            myRolePhaseDefs = phaseDefs.filter(d => d.role === 'TECNICO' || d.key === 'hoja_taller_fyq');
        } else {
            myRolePhaseDefs = phaseDefs.filter(d => d.role === effectiveRole);
        }
        const allStartupPhaseDefs = phaseDefs;
        const isUnassignedAuxScope = (isAux && !auxDept);
        if (isUnassignedAuxScope) {
            this.roleDeliverablesScope = 'ALL';
        }
        const scope = isUnassignedAuxScope
            ? 'ALL'
            : (this.roleDeliverablesScope || (isCEO ? (myRolePhaseDefs.length > 0 ? 'MY_ROLE' : 'ALL') : 'MY_ROLE'));
        const baseDefs = (scope === 'MY_ROLE') ? myRolePhaseDefs : allStartupPhaseDefs;

        // 5. Contadores del resumen superior calculados sobre la fase y ámbito activos
        const deliveredCount = baseDefs.filter(d => docs[d.key] && docs[d.key].status === 'DELIVERED_TO_TEACHER').length;
        const ceoReviewCount = baseDefs.filter(d => docs[d.key] && docs[d.key].status === 'SUBMITTED_TO_CEO').length;
        const actionRequiredCount = baseDefs.filter(d => docs[d.key] && (docs[d.key].status === 'CEO_REVISION' || docs[d.key].status === 'DEVUELTO_A_TECNICO' || docs[d.key].status === 'RETURNED_BY_TEACHER')).length;
        const pendingCount = baseDefs.filter(d => {
            const st = docs[d.key]?.status;
            const isLockedDef = ui.isDeliverableLocked ? ui.isDeliverableLocked(d.key, co) : false;
            return st !== 'DELIVERED_TO_TEACHER' && st !== 'SUBMITTED_TO_CEO' && st !== 'CEO_REVISION' && st !== 'DEVUELTO_A_TECNICO' && st !== 'RETURNED_BY_TEACHER' && !isLockedDef;
        }).length;

        // 6. Filtrado por Estado
        let filteredDefs = baseDefs;
        if (statusFilter === 'ACTION_REQUIRED') {
            filteredDefs = filteredDefs.filter(d => docs[d.key] && (docs[d.key].status === 'CEO_REVISION' || docs[d.key].status === 'DEVUELTO_A_TECNICO' || docs[d.key].status === 'RETURNED_BY_TEACHER'));
        } else if (statusFilter === 'CEO_REVIEW') {
            filteredDefs = filteredDefs.filter(d => docs[d.key] && docs[d.key].status === 'SUBMITTED_TO_CEO');
        } else if (statusFilter === 'COMPLETED') {
            filteredDefs = filteredDefs.filter(d => docs[d.key] && docs[d.key].status === 'DELIVERED_TO_TEACHER');
        } else if (statusFilter === 'OPEN') {
            filteredDefs = filteredDefs.filter(d => {
                const st = docs[d.key]?.status;
                const isLocked = ui.isDeliverableLocked ? ui.isDeliverableLocked(d.key, co) : false;
                return st !== 'DELIVERED_TO_TEACHER' && st !== 'SUBMITTED_TO_CEO' && st !== 'CEO_REVISION' && st !== 'DEVUELTO_A_TECNICO' && st !== 'RETURNED_BY_TEACHER' && !isLocked;
            });
        }

        // Agrupación por Fase asignada y ordenación por Urgencia de Entrega (primero el más próximo)
        const phaseOrder = { 'I': 1, 'II': 2, 'III': 3, 'IV': 4 };
        const getDeliverableDeadlineTs = (d) => {
            const sched = (state.data?.config?.deliverableSchedule && state.data.config.deliverableSchedule[d.key]) || {};
            const dlStr = sched.deadline || (state.data?.config?.deadlines && state.data.config.deadlines[d.key]) || d.defaultDate || '2099-12-31';
            const ts = new Date(dlStr).getTime();
            return isNaN(ts) ? 9999999999999 : ts;
        };
        const getDeliverableUrgencyPrio = (dKey) => {
            const doc = docs[dKey];
            const st = doc ? doc.status : null;
            if (st === 'CEO_REVISION' || st === 'DEVUELTO_A_TECNICO' || st === 'RETURNED_BY_TEACHER') return 1;
            if (st === 'SUBMITTED_TO_CEO') return 2;
            if (st === 'EN_TALLER_OPERARIO') return 3;
            if (!doc || !doc.driveUrl || st !== 'DELIVERED_TO_TEACHER') return 4;
            return 5;
        };

        filteredDefs.sort((a, b) => {
            const pA = phaseOrder[ui.getDeliverablePhase ? ui.getDeliverablePhase(a.key) : (a.phase || 'I')] || 99;
            const pB = phaseOrder[ui.getDeliverablePhase ? ui.getDeliverablePhase(b.key) : (b.phase || 'I')] || 99;
            if (pA !== pB) return pA - pB;

            // Mapeo por fecha límite (el más inminente primero)
            const tsA = getDeliverableDeadlineTs(a);
            const tsB = getDeliverableDeadlineTs(b);
            if (tsA !== tsB) return tsA - tsB;

            // Prioridad inteligente: pendientes y devueltos antes que entregados
            return getDeliverableUrgencyPrio(a.key) - getDeliverableUrgencyPrio(b.key);
        });

        // Detección de entregables pendientes de fases anteriores abiertas (Mejora D)
        const phaseOrderIdx = { 'I': 1, 'II': 2, 'III': 3, 'IV': 4 };
        const activeIdx = phaseOrderIdx[activePhaseId] || 1;
        const earlierPhasesPending = [];

        ['I', 'II', 'III'].forEach(pId => {
            if (phaseOrderIdx[pId] < activeIdx && ui.isPhaseUnlocked(pId, co)) {
                const pDefs = defs.filter(d => {
                    const isP = (ui.getDeliverablePhase ? ui.getDeliverablePhase(d.key) : (d.phase || 'I')) === pId;
                    if (!isP) return false;
                    if (!isCEO && !state.user?.admin && scope === 'MY_ROLE') {
                        return d.role === effectiveRole
                            || (effectiveRole === 'OPERACIONES_IA' && d.role === 'OPERACIONES')
                            || (d.key === 'hoja_taller_fyq' && (effectiveRole === 'OPERACIONES_IA' || effectiveRole === 'OPERACIONES') && docs.hoja_taller_fyq?.status === 'EN_TALLER_OPERARIO');
                    }
                    return true;
                });
                const pendingOrReturned = pDefs.filter(d => {
                    const st = docs[d.key]?.status;
                    return st !== 'DELIVERED_TO_TEACHER';
                });
                if (pendingOrReturned.length > 0) {
                    earlierPhasesPending.push({
                        phaseId: pId,
                        count: pendingOrReturned.length,
                        hasReturned: pendingOrReturned.some(d => docs[d.key]?.status === 'CEO_REVISION' || docs[d.key]?.status === 'DEVUELTO_A_TECNICO' || docs[d.key]?.status === 'RETURNED_BY_TEACHER')
                    });
                }
            }
        });

        let debtBannerHtml = '';
        if (phaseFilter !== 'ALL' && earlierPhasesPending.length > 0 && !earlierPhasesPending.some(ep => ep.phaseId === phaseFilter)) {
            const firstDebt = earlierPhasesPending[0];
            const isTeamDebt = isCEO || state.user?.admin || scope === 'ALL';
            debtBannerHtml = `
            <div class="bg-red-950/80 border-2 border-red-500 p-3 rounded-lg flex flex-col sm:flex-row justify-between items-start sm:items-center gap-2 text-xs font-mono shadow-sm">
                <div class="flex items-center gap-2">
                    ${typeof marsIcon === 'function' ? marsIcon('alert-triangle', 'w-4 h-4 shrink-0 text-amber-300') : ''}
                    <span class="text-red-200">
                        ${isTeamDebt ? 'La empresa tiene' : 'Tienes'} <strong>${firstDebt.count} entrega(s) pendiente(s)${firstDebt.hasReturned ? ' o por corregir' : ''}</strong> de la <strong>Fase ${firstDebt.phaseId}</strong>.
                    </span>
                </div>
                <button type="button" onclick="ui.setRoleDeliverablesPhaseFilter('${firstDebt.phaseId}')" class="min-h-[44px] px-3.5 py-1.5 bg-red-600 hover:bg-white text-white hover:text-black font-bold uppercase rounded transition-all shrink-0">
                    Ir a Fase ${firstDebt.phaseId} ➔
                </button>
            </div>`;
        }

        const inProgressTotal = pendingCount + ceoReviewCount;
        const summaryPillHtml = `<span class="text-xs px-2.5 py-1 rounded bg-slate-900 border border-slate-700 text-slate-300 font-mono">${actionRequiredCount} corregir · ${inProgressTotal} en curso · ${deliveredCount} listas</span>`;

        const phaseDefinitions = [
            { id: 'I', label: 'Fase I' },
            { id: 'II', label: 'Fase II' },
            { id: 'III', label: 'Fase III' },
            { id: 'IV', label: 'Fase IV' }
        ];
        const unlockedPhases = phaseDefinitions.filter(p => ui.isPhaseUnlocked(p.id, co));
        const phaseSelectHtml = `
            <select aria-label="Filtrar por fase" onchange="ui.setRoleDeliverablesPhaseFilter(this.value)" class="min-h-[44px] bg-slate-900 border border-slate-700 rounded px-3 py-1.5 text-base sm:text-xs text-white font-bold outline-none focus:border-mars-cyan">
                <option value="ALL" ${phaseFilter === 'ALL' ? 'selected' : ''}>Todas las fases</option>
                ${unlockedPhases.map(p => `<option value="${p.id}" ${phaseFilter === p.id ? 'selected' : ''}>${p.label}${earlierPhasesPending.some(ep => ep.phaseId === p.id) ? ' (pendientes)' : ''}</option>`).join('')}
            </select>`;

        const scopeSwitchHtml = isUnassignedAuxScope
            ? `<div class="text-xs font-sans text-cyan-200 bg-cyan-950/40 border border-mars-cyan/50 rounded px-3 py-2 flex items-start gap-1.5">${typeof marsIcon === 'function' ? marsIcon('handshake', 'w-4 h-4 shrink-0 mt-0.5') : ''}<span><strong>Modo Auditoría Drive:</strong> abre los enlaces del equipo y comprueba que estén en <strong>«Fomento centros de enseñanza (Lector)»</strong>.</span></div>`
            : `
            <div class="flex items-center gap-1.5">
                <button type="button" onclick="ui.setRoleDeliverablesScopeFilter('MY_ROLE')" class="min-h-[44px] px-3 py-1.5 rounded border text-xs font-bold transition-colors ${scope === 'MY_ROLE' ? 'bg-mars-cyan text-black border-mars-cyan font-black' : 'bg-slate-900 text-slate-300 border-slate-700 hover:text-white'}">
                    ${isCEO ? `Pendientes CEO (${myRolePhaseDefs.length})` : ((state.user?.role === 'AUXILIAR' && co.auxRoleDept) ? `Mi Depto (${this.escapeHTML(co.auxRoleDept.replace('_', ' '))}) (${myRolePhaseDefs.length})` : `Lo mío (${myRolePhaseDefs.length})`)}
                </button>
                <button type="button" onclick="ui.setRoleDeliverablesScopeFilter('ALL')" class="min-h-[44px] px-3 py-1.5 rounded border text-xs font-bold transition-colors ${scope === 'ALL' ? 'bg-mars-cyan text-black border-mars-cyan font-black' : 'bg-slate-900 text-slate-300 border-slate-700 hover:text-white'}">
                    Empresa (${allStartupPhaseDefs.length})
                </button>
            </div>`;

        const isMyTurnNow = (def) => {
            const docObj = docs[def.key];
            const st = docObj ? (docObj.status || 'DELIVERED_TO_TEACHER') : null;
            if (st === 'DELIVERED_TO_TEACHER') return false;
            const isLocked = this.isDeliverableLocked(def.key, co);
            const isOpsWorkshop = (def.key === 'hoja_taller_fyq' && st === 'EN_TALLER_OPERARIO' && (effectiveRole === 'OPERACIONES_IA' || effectiveRole === 'OPERACIONES'));
            if (isLocked && !isOpsWorkshop) return false;
            if (isOpsWorkshop) return true;
            if (def.key === 'hoja_taller_fyq' && st === 'EN_TALLER_OPERARIO' && effectiveRole === 'TECNICO') return false;
            if (def.key === 'hoja_taller_fyq' && (!st || st === 'DRAFT_TECNICO' || st === 'DEVUELTO_A_TECNICO' || st === 'PENDING') && (effectiveRole === 'OPERACIONES_IA' || effectiveRole === 'OPERACIONES')) return false;

            const isSubmittedCeo = (st === 'SUBMITTED_TO_CEO');
            const isReturned = (st === 'CEO_REVISION' || st === 'DEVUELTO_A_TECNICO' || st === 'RETURNED_BY_TEACHER');
            const isTeacherReturn = Boolean(docObj?.returnByTeacher || st === 'RETURNED_BY_TEACHER');
            if (isCEO) return isSubmittedCeo || (isReturned && isTeacherReturn) || def.role === 'CEO';

            const isOwnDepartment = (effectiveRole === def.role) || (def.role === 'OPERACIONES_IA' && effectiveRole === 'OPERACIONES') || (def.key === 'hoja_taller_fyq' && (effectiveRole === 'OPERACIONES_IA' || effectiveRole === 'OPERACIONES' || effectiveRole === 'TECNICO'));
            return isOwnDepartment && !isSubmittedCeo;
        };

        const turnDefs = filteredDefs.filter(d => isMyTurnNow(d));
        const waitDefs = filteredDefs.filter(d => !isMyTurnNow(d) && ((docs[d.key] ? (docs[d.key].status || 'DELIVERED_TO_TEACHER') : null) !== 'DELIVERED_TO_TEACHER'));
        const doneDefs = filteredDefs.filter(d => ((docs[d.key] ? (docs[d.key].status || 'DELIVERED_TO_TEACHER') : null) === 'DELIVERED_TO_TEACHER'));

        const renderDeliverableCard = (def, mode = 'open') => {
            const docObj = docs[def.key];
            const st = docObj ? (docObj.status || 'DELIVERED_TO_TEACHER') : null;
            const sched = (state.data.config?.deliverableSchedule && state.data.config.deliverableSchedule[def.key]) || {};
            const openDate = sched.openDate || def.defaultOpenDate;
            const isLocked = this.isDeliverableLocked(def.key, co);
            const dlDate = sched.deadline || (state.data.config?.deadlines && state.data.config.deadlines[def.key]) ? (sched.deadline || state.data.config.deadlines[def.key]) : def.defaultDate;

            const isReturned = (st === 'CEO_REVISION' || st === 'DEVUELTO_A_TECNICO' || st === 'RETURNED_BY_TEACHER');
            const isDelivered = (st === 'DELIVERED_TO_TEACHER');
            const isSubmittedCeo = (st === 'SUBMITTED_TO_CEO');
            const isWorkshopWork = (st === 'EN_TALLER_OPERARIO');

            const urg = this.getDeliverableUrgencyStyle(def, docObj, co);

            let stepIdx = 0;
            if (isDelivered) stepIdx = 3;
            else if (isSubmittedCeo) stepIdx = 2;
            else if (docObj && docObj.driveUrl && !isReturned) stepIdx = 1;
            else if (isReturned) stepIdx = 1;

            const cardTplUrl = this.getDeliverableTemplateUrl ? this.getDeliverableTemplateUrl(def.key) : '';
            const cardTplHref = cardTplUrl ? (this.isDocsEditorUrl(cardTplUrl) ? this.getGoogleViewUrl(cardTplUrl) : cardTplUrl) : '';

            const steps = [
                { num: '1', title: 'Plantilla Docs', desc: 'Guía oficial' },
                { num: '2', title: 'Enlace Drive', desc: 'Edición en equipo' },
                { num: '3', title: 'Visado CEO', desc: 'Aval directivo' },
                { num: '4', title: 'Evaluación', desc: '100% Ponderado' }
            ];

            let stepperHtml = `
            <div class="grid grid-cols-2 sm:grid-cols-4 gap-2 my-3 py-2 border-y border-slate-800/80 bg-black/40 px-2 rounded">
                ${steps.map((s, idx) => {
                    let stepColor = 'text-slate-500 border-slate-800 bg-slate-900/50';
                    let dot = '○';
                    if (idx < stepIdx || isDelivered) {
                        stepColor = 'text-mars-green border-mars-green/50 bg-mars-green/10';
                        dot = '✓';
                    } else if (idx === stepIdx) {
                        if (isReturned) {
                            stepColor = 'text-red-400 border-red-500 bg-red-950/40';
                            dot = typeof marsIcon === 'function' ? marsIcon('alert-triangle', 'w-3.5 h-3.5 shrink-0') : '!';
                        } else if (isSubmittedCeo) {
                            stepColor = 'text-mars-yellow border-mars-yellow/60 bg-mars-yellow/10';
                            dot = typeof marsIcon === 'function' ? marsIcon('clock', 'w-3.5 h-3.5 shrink-0') : '…';
                        } else {
                            stepColor = 'text-mars-cyan border-mars-cyan/60 bg-mars-cyan/10';
                            dot = '●';
                        }
                    }
                    const safeCardTplHref = this.sanitizeDriveUrl(cardTplHref);
                    if (idx === 0 && safeCardTplHref) {
                        return `
                        <a href="${safeCardTplHref}" target="_blank" rel="noopener noreferrer" title="Abrir Plantilla Oficial del Entregable" class="min-h-[44px] flex flex-col items-center justify-center text-center p-1.5 border ${stepColor} hover:border-mars-cyan hover:bg-mars-cyan/20 rounded min-w-0 transition-all group">
                            <span class="text-xs font-mono font-black inline-flex items-center gap-1">${dot}<span>Paso ${s.num}</span></span>
                            <span class="text-xs font-bold truncate w-full mt-0.5">${s.title}</span>
                        </a>`;
                    }
                    return `
                    <div class="min-h-[44px] flex flex-col items-center justify-center text-center p-1.5 border ${stepColor} rounded min-w-0">
                        <span class="text-xs font-mono font-black inline-flex items-center gap-1">${dot}<span>Paso ${s.num}</span></span>
                        <span class="text-xs font-bold truncate w-full mt-0.5">${s.title}</span>
                    </div>`;
                }).join('')}
            </div>`;

            const cardRubricRaw = (typeof this.getDeliverableRubricUrl === 'function' ? this.getDeliverableRubricUrl(def.key) : '') || (typeof this.getSubjectRubricUrl === 'function' ? this.getSubjectRubricUrl(def.subject) : '');
            const cardRubricHref = cardRubricRaw ? (this.isDocsEditorUrl && this.isDocsEditorUrl(cardRubricRaw) ? this.getGoogleViewUrl(cardRubricRaw) : cardRubricRaw) : '';
            const cardCritInfo = typeof this.getCriterionForDocKey === 'function' ? this.getCriterionForDocKey(def.key) : null;
            const cardHasStruct = cardCritInfo && typeof this.getStructuredRubric === 'function' && Boolean(this.getStructuredRubric(cardCritInfo.subject, cardCritInfo.critId));
            const cardHasBd = cardCritInfo && Boolean(co.grades?.[cardCritInfo.subject]?.rubricBreakdowns?.[cardCritInfo.critId]);
            const safeRubricHref = (cardRubricHref && /^https:\/\//i.test(String(cardRubricHref).trim())) ? encodeURI(String(cardRubricHref).trim()).replace(/"/g, '&quot;') : '';
            const rubricQuickBtnHtml = (cardHasStruct || safeRubricHref) ? `
                ${cardHasStruct ? `<button type="button" onclick="ui.openStudentRubricModal('${this.escapeJsArg(co.id)}', '${this.escapeJsArg(cardCritInfo.subject)}', '${this.escapeJsArg(cardCritInfo.critId)}')" class="min-h-[44px] inline-flex items-center gap-1.5 px-3 py-1.5 border text-xs font-bold rounded transition-colors ${cardHasBd ? 'bg-emerald-950/70 border-emerald-400/70 text-emerald-200 hover:bg-emerald-400 hover:text-black' : 'bg-cyan-950/60 border-mars-cyan/60 text-mars-cyan hover:bg-mars-cyan hover:text-black'}">${cardHasBd ? `${typeof marsIcon === 'function' ? marsIcon('bar-chart', 'w-4 h-4 shrink-0') : ''}<span>Desglose de Nota</span>` : `${typeof marsIcon === 'function' ? marsIcon('clipboard-list', 'w-4 h-4 shrink-0') : ''}<span>Rúbrica</span>`}</button>` : ''}
                ${(!cardHasStruct && safeRubricHref) ? `<a href="${safeRubricHref}" target="_blank" rel="noopener noreferrer" class="min-h-[44px] inline-flex items-center gap-1.5 px-3 py-1.5 bg-mars-pink/15 border border-mars-pink/60 text-mars-pink-soft hover:bg-mars-pink hover:text-white text-xs font-bold rounded transition-colors">${typeof marsIcon === 'function' ? marsIcon('clipboard-list', 'w-4 h-4 shrink-0') : ''}<span>Rúbrica ↗</span></a>` : ''}
            ` : '';

            const isTeacherReturn = !!docObj?.returnByTeacher;
            let returnBannerHtml = '';
            if (isReturned) {
                const retReason = docObj.returnReason || docObj.returnReasonId || 'El documento requiere correcciones antes de su evaluación.';
                const originLabel = isTeacherReturn
                    ? `Devuelto por ${docObj.returnByTeacherRole || 'Profesorado'}`
                    : 'Devuelto por el CEO';
                const instructionMsg = isTeacherReturn
                    ? 'Corregid el documento en Google Docs y el CEO podrá reenviarlo al docente (o podéis subir un enlace nuevo).'
                    : 'Corregid el documento en Google Docs y pulsad Corregir y reenviar.';
                returnBannerHtml = `
                <div role="alert" class="bg-red-950/70 border border-red-500 p-3 rounded-lg space-y-2 text-xs">
                    <div class="flex items-center gap-2 flex-wrap">
                        <span class="bg-red-600 text-white text-xs font-black px-2 py-0.5 rounded inline-flex items-center gap-1">${typeof marsIcon === 'function' ? marsIcon('alert-triangle', 'w-3.5 h-3.5 shrink-0') : ''}<span>Corregir</span></span>
                        <span class="text-red-300 font-mono">${this.escapeHTML(originLabel)}</span>
                    </div>
                    <p class="text-white font-bold break-words">Qué corregir: <span class="text-amber-300 font-normal">"${this.escapeHTML(retReason)}"</span></p>
                    ${docObj.returnDriveUrl && (!this.sanitizeDriveUrl || this.sanitizeDriveUrl(docObj.returnDriveUrl)) ? `
                        <div>
                            <a href="${this.sanitizeDriveUrl ? this.sanitizeDriveUrl(docObj.returnDriveUrl) : encodeURI(docObj.returnDriveUrl).replace(/"/g, '&quot;')}" data-doc-url="${this.escapeAttr(docObj.returnDriveUrl)}" onclick="ui.markDocOpened(this.dataset.docUrl)" target="_blank" rel="noopener noreferrer" class="min-h-[44px] inline-flex items-center gap-1.5 px-3 py-1.5 text-xs bg-red-900/60 border border-red-400 text-white font-bold rounded hover:bg-red-800 transition-colors">
                                ${typeof marsIcon === 'function' ? marsIcon('file-text', 'w-4 h-4 shrink-0') : ''}<span>Ver correcciones en Docs ↗</span>
                            </a>
                        </div>
                    ` : ''}
                    <p class="text-slate-300">${instructionMsg}</p>
                </div>`;
            }

            const isOwnDepartment = (effectiveRole === def.role) || (def.role === 'OPERACIONES_IA' && effectiveRole === 'OPERACIONES') || (def.key === 'hoja_taller_fyq' && (effectiveRole === 'OPERACIONES_IA' || effectiveRole === 'OPERACIONES' || effectiveRole === 'TECNICO'));
            const canRoleEdit = isOwnDepartment;

            const teammateAbsentRescueHtml = (!state.user?.admin && !state.user?.isVip) ? `
                        <details class="text-left bg-slate-950/80 border border-slate-800 p-2 rounded">
                            <summary class="min-h-[44px] flex items-center gap-1 cursor-pointer text-xs font-mono text-amber-300 font-bold select-none">${typeof marsIcon === 'function' ? marsIcon('handshake', 'w-4 h-4') : ''}<span>¿Falta el compañero de turno? Qué puedes adelantar</span></summary>
                            <div class="mt-2 pt-2 border-t border-slate-800 text-xs text-slate-300 space-y-2">
                                <p>• Revisa la vista <strong>Empresa</strong> para comprobar que los enlaces Drive abren sin pedir permiso.</p>
                                <p>• ${(effectiveRole === 'OPERACIONES_IA' || effectiveRole === 'OPERACIONES' || effectiveRole === 'TECNICO') ? 'Registra usos de IA en <strong>Bitácora IA</strong> o avanza el borrador siguiente.' : 'Prepara en Google Docs el borrador de tu siguiente entrega.'}</p>
                                <button type="button" onclick="ui.modalReportInactivity()" class="min-h-[44px] px-3 py-1.5 bg-red-950/60 border border-red-500/50 text-red-200 hover:bg-red-800 text-xs font-bold uppercase rounded inline-flex items-center gap-1">${typeof marsIcon === 'function' ? marsIcon('alert-triangle', 'w-4 h-4') : ''}<span>Avisar al profesorado (Buzón confidencial) ➔</span></button>
                            </div>
                        </details>` : '';
            let actionControlsHtml = '';
            if (def.key === 'hoja_taller_fyq' && isWorkshopWork && (effectiveRole === 'OPERACIONES_IA' || effectiveRole === 'OPERACIONES')) {
                const isHojaPrePhaseIII = !state.user?.admin && this.isDeliverableLocked('hoja_taller_fyq', co);
                actionControlsHtml = `
                <div class="flex flex-col sm:flex-row gap-2 pt-2 border-t border-slate-800">
                    <button type="button" onclick="ui.opsValidateHojaTaller()" class="min-h-[44px] flex-1 inline-flex items-center justify-center gap-1 bg-mars-green text-black font-black uppercase text-xs px-4 py-2 rounded hover:bg-white transition-all">${typeof marsIcon === 'function' ? marsIcon('check-circle', 'w-4 h-4 shrink-0') : ''}<span>${isHojaPrePhaseIII ? 'Validar montaje (Pre-Fase III)' : 'Validar y enviar al CEO'}</span></button>
                    <button type="button" onclick="ui.modalTallerReturnReason()" class="min-h-[44px] flex-1 bg-mars-magenta/20 border border-mars-magenta text-mars-magenta font-bold uppercase text-xs px-4 py-2 rounded hover:bg-mars-magenta hover:text-white transition-all">↩ Reportar incidencia a I+D</button>
                </div>`;
            } else if (def.key === 'hoja_taller_fyq' && isWorkshopWork && effectiveRole === 'TECNICO') {
                actionControlsHtml = `
                <div class="p-2.5 bg-amber-950/30 border border-amber-500/40 rounded space-y-2 text-xs text-amber-200">
                    <span class="flex items-center gap-1.5">${typeof marsIcon === 'function' ? marsIcon('clock', 'w-4 h-4 shrink-0') : ''}<span>Turno de <strong>Operaciones</strong> (comprobación física en taller).</span></span>
                    ${teammateAbsentRescueHtml}
                </div>`;
            } else if (def.key === 'hoja_taller_fyq' && (!st || st === 'DRAFT_TECNICO' || st === 'DEVUELTO_A_TECNICO' || st === 'PENDING') && (effectiveRole === 'OPERACIONES_IA' || effectiveRole === 'OPERACIONES')) {
                actionControlsHtml = `
                <div class="p-2.5 bg-black/40 border border-slate-800 rounded space-y-2 text-xs text-slate-300">
                    <span class="flex items-center gap-1.5">${typeof marsIcon === 'function' ? marsIcon('clock', 'w-4 h-4 shrink-0') : ''}<span>Turno de <strong>Técnico (I+D)</strong>. Cuando la envíe aparecerá aquí para validar.</span></span>
                    ${teammateAbsentRescueHtml}
                </div>`;
            } else if (isLocked) {
                actionControlsHtml = `<div class="p-2.5 bg-black/60 border border-slate-800 rounded text-xs text-slate-400 flex items-center gap-1.5">${typeof marsIcon === 'function' ? marsIcon('lock', 'w-4 h-4 shrink-0') : ''}<span>Se abrirá el ${new Date(openDate).toLocaleDateString()}</span></div>`;
            } else if (isCEO && isSubmittedCeo) {
                actionControlsHtml = `
                <div class="flex flex-col sm:flex-row gap-2 pt-2 border-t border-slate-800">
                    <button type="button" onclick="ui.approveDeliverableByCEO('${this.escapeJsArg(def.key)}')" class="min-h-[44px] flex-1 bg-mars-green text-black font-black uppercase text-xs px-4 py-2 rounded hover:bg-white transition-all">✓ Aprobar y enviar al docente</button>
                    <button type="button" onclick="ui.modalCeoReturnDeliverable('${this.escapeJsArg(def.key)}')" class="min-h-[44px] flex-1 bg-mars-magenta/20 border border-mars-magenta text-mars-magenta font-bold uppercase text-xs px-4 py-2 rounded hover:bg-mars-magenta hover:text-white transition-all">↩ Devolver</button>
                </div>`;
            } else if (isCEO && isReturned && isTeacherReturn) {
                const deptLabel = this.escapeHTML((def.role || '').replace('_', ' '));
                actionControlsHtml = `
                <div class="space-y-2 pt-2 border-t border-red-900/50">
                    <button type="button" onclick="ui.modalCeoResubmitDeliverable('${this.escapeJsArg(def.key)}')" class="min-h-[44px] w-full inline-flex items-center justify-center gap-1.5 bg-amber-400 text-black font-black uppercase text-xs px-4 py-2 rounded hover:bg-white transition-all">${typeof marsIcon === 'function' ? marsIcon('refresh', 'w-4 h-4 shrink-0') : ''}<span>Reenviar corregido al docente</span></button>
                    ${!canRoleEdit ? `<p class="text-xs text-slate-400">También puede subir un enlace nuevo el departamento responsable (${deptLabel}).</p>` : ''}
                </div>`;
            } else if (isDelivered && !isReturned) {
                actionControlsHtml = `
                <div class="p-2.5 bg-mars-green/10 border border-mars-green/40 rounded text-center text-xs text-mars-green font-bold">
                    ✓ Entregado oficialmente al profesorado
                </div>`;
            } else if (!canRoleEdit) {
                const deptLabel = this.escapeHTML((def.role || '').replace('_', ' '));
                const waitMsg = isCEO
                    ? (isReturned
                        ? `${typeof marsIcon === 'function' ? marsIcon('clock', 'w-4 h-4 shrink-0') : ''}<span>Esperando que <strong>${deptLabel}</strong> corrija y reenvíe el documento.</span>`
                        : (isWorkshopWork
                            ? `${typeof marsIcon === 'function' ? marsIcon('settings', 'w-4 h-4 shrink-0') : ''}<span>En taller físico con <strong>Operaciones</strong>.</span>`
                            : `${typeof marsIcon === 'function' ? marsIcon('clock', 'w-4 h-4 shrink-0') : ''}<span>Turno de <strong>${deptLabel}</strong>.</span>`))
                    : `${typeof marsIcon === 'function' ? marsIcon('lock', 'w-4 h-4 shrink-0') : ''}<span>Responsable: <strong>${deptLabel}</strong>.</span>`;
                actionControlsHtml = `
                <div class="p-2.5 bg-black/40 border border-slate-800 rounded space-y-2 text-xs text-slate-300">
                    <span class="flex items-center gap-1.5">${waitMsg}</span>
                    ${(!isDelivered && !isLocked) ? teammateAbsentRescueHtml : ''}
                </div>`;
            } else {
                const isTechHoja = (def.key === 'hoja_taller_fyq' && effectiveRole === 'TECNICO');
                const submitVerb = isTechHoja ? 'a Taller (Operaciones)' : ((isCEO && def.role === 'CEO') ? 'al docente' : 'al CEO');
                const hideHojaUpdateWhileCeo = (def.key === 'hoja_taller_fyq' && isSubmittedCeo && !isCEO);
                actionControlsHtml = hideHojaUpdateWhileCeo ? `
                <div class="p-2.5 bg-black/40 border border-slate-800 rounded space-y-2 text-xs text-slate-300">
                    <span class="flex items-center gap-1.5">${typeof marsIcon === 'function' ? marsIcon('clock', 'w-4 h-4 shrink-0') : ''}<span>En revisión del CEO. Cuando la vise se enviará al docente de FyQ.</span></span>
                    ${teammateAbsentRescueHtml}
                </div>` : `
                <div class="space-y-2 pt-2 border-t border-slate-800">
                    <button type="button" onclick="ui.modalSubmitRoleDeliverable('${this.escapeJsArg(def.key)}')" class="min-h-[44px] w-full ${isReturned ? 'bg-amber-400 text-black hover:bg-white' : 'bg-mars-cyan text-black hover:bg-white'} font-black uppercase text-xs px-4 py-2 rounded transition-all inline-flex items-center justify-center gap-1">
                        ${isReturned ? `${typeof marsIcon === 'function' ? marsIcon('file-edit', 'w-4 h-4 shrink-0') : ''}<span>Corregir y reenviar ${submitVerb}</span>` : (docObj?.driveUrl ? `${typeof marsIcon === 'function' ? marsIcon('file-edit', 'w-4 h-4 shrink-0') : ''}<span>Actualizar enlace Drive</span>` : `${typeof marsIcon === 'function' ? marsIcon('upload', 'w-4 h-4 shrink-0') : ''}<span>Subir enlace Drive (${submitVerb})</span>`)}
                    </button>
                    ${(!isCEO && isSubmittedCeo) ? teammateAbsentRescueHtml : ''}
                </div>`;
            }

            let statusBadge = `<span class="text-xs font-bold text-slate-300 bg-black border border-slate-700 px-2 py-0.5 rounded inline-flex items-center gap-1">${typeof marsIcon === 'function' ? marsIcon('clock', 'w-4 h-4 shrink-0') : ''}<span>Pendiente</span></span>`;
            if (isDelivered) {
                statusBadge = docObj?.autoEscalatedByDeadline
                    ? `<span class="text-xs font-black text-amber-300 bg-amber-950/70 border border-amber-400 px-2 py-0.5 rounded inline-flex items-center gap-1">${typeof marsIcon === 'function' ? marsIcon('zap', 'w-4 h-4 shrink-0') : ''}<span>ELEVADO POR PLAZO</span></span>`
                    : `<span class="text-xs font-black text-mars-green bg-mars-green/20 border border-mars-green px-2 py-0.5 rounded inline-flex items-center gap-1">${typeof marsDot === 'function' ? marsDot('green') : ''}<span>Entregado</span></span>`;
            } else if (isSubmittedCeo) {
                statusBadge = `<span class="text-xs font-black text-mars-yellow bg-mars-yellow/20 border border-mars-yellow px-2 py-0.5 rounded inline-flex items-center gap-1">${typeof marsDot === 'function' ? marsDot('yellow') : ''}<span>Revisión CEO</span></span>`;
                returnBannerHtml = `
                <div class="bg-amber-950/35 border border-amber-400/50 px-3 py-2 rounded-lg text-xs text-amber-200 font-sans">
                    <strong>¿Qué pasa ahora?</strong> ${isCEO ? 'Te toca revisarlo y darle el visto bueno para enviarlo al profesorado.' : 'Tu CEO tiene que revisarlo y darle el visto bueno para que llegue al profesorado.'}
                </div>`;
            } else if (isReturned) {
                const isTallerRet = (def.key === 'hoja_taller_fyq' && docObj?.status === 'DEVUELTO_A_TECNICO');
                statusBadge = `<span class="text-xs font-black text-red-400 bg-red-950/60 border border-red-500 px-2 py-0.5 rounded inline-flex items-center gap-1">${typeof marsDot === 'function' ? marsDot(isTallerRet ? 'amber' : 'red') : ''}<span>${isTallerRet ? 'Devuelto por Taller' : 'Corregir'}</span></span>`;
            } else if (isWorkshopWork) {
                statusBadge = `<span class="text-xs font-black text-cyan-300 bg-slate-900/90 border border-slate-700 px-2 py-0.5 rounded inline-flex items-center gap-1">${typeof marsIcon === 'function' ? marsIcon('settings', 'w-3.5 h-3.5 shrink-0') : ''}<span>En Taller</span></span>`;
            }
            const ballAndCountdownHtml = typeof this.renderDeliverableBallAndCountdown === 'function'
                ? this.renderDeliverableBallAndCountdown(def, docObj, dlDate, co)
                : '';
            const singleStatusPillHtml = isDelivered
                ? (docObj?.autoEscalatedByDeadline
                    ? `<span class="text-xs font-black text-amber-300 bg-amber-950/70 border border-amber-400 px-2 py-0.5 rounded inline-flex items-center gap-1">${typeof marsIcon === 'function' ? marsIcon('zap', 'w-3.5 h-3.5 shrink-0') : ''}<span>ELEVADO POR PLAZO</span></span> <span class="text-xs font-bold text-mars-green bg-mars-green/15 border border-mars-green/50 px-2 py-0.5 rounded inline-flex items-center gap-1">${typeof marsDot === 'function' ? marsDot('green') : ''}<span>En manos del docente</span></span>`
                    : `<span class="text-xs font-black text-mars-green bg-mars-green/20 border border-mars-green px-2 py-0.5 rounded inline-flex items-center gap-1">${typeof marsDot === 'function' ? marsDot('green') : ''}<span>En manos del docente</span></span>`)
                : (ballAndCountdownHtml || statusBadge);

            const formatCompactDeadline = (raw) => {
                const s = String(raw || '');
                const dt = new Date(s);
                if (!isNaN(dt.getTime())) {
                    const day = dt.toLocaleDateString('es-ES', { day: '2-digit', month: 'short' });
                    const time = s.includes('T') ? s.split('T')[1].slice(0, 5) : '';
                    return time ? `${day} · ${time}` : day;
                }
                return s.replace('T', ' ');
            };

            const cardBodyHtml = `
                <div class="flex flex-wrap items-center justify-between gap-2">
                    <div class="flex flex-wrap items-center gap-1.5">
                        <span class="text-xs font-bold px-2 py-0.5 bg-slate-900 border border-slate-700 text-mars-cyan rounded">${phaseFilter === 'ALL' ? `F-${ui.getDeliverablePhase ? ui.getDeliverablePhase(def.key) : (def.phase || 'I')} · ` : ''}${this.escapeHTML(def.subject)} · ${this.escapeHTML(def.weight)}</span>
                        ${singleStatusPillHtml}
                    </div>
                    <span class="text-xs text-slate-300 font-mono">${this.escapeHTML(formatCompactDeadline(dlDate))}</span>
                </div>

                <div>
                    <h4 class="text-white font-orbitron font-bold text-sm sm:text-base">${this.escapeHTML(def.name || def.title || def.shortName || def.key)}</h4>
                    ${scope === 'ALL' ? `<span class="text-xs text-mars-yellow font-mono mt-0.5 block">Responsable: <strong>${this.escapeHTML(def.role.replace('_',' '))}</strong></span>` : ''}
                </div>

                ${returnBannerHtml}

                <details class="border border-slate-800/80 bg-black/30 rounded">
                    <summary class="min-h-[44px] px-3 py-2 flex items-center justify-between gap-2 cursor-pointer select-none text-xs font-mono text-slate-300 hover:text-mars-cyan">
                        <span class="inline-flex items-center gap-1">${typeof marsIcon === 'function' ? marsIcon('info', 'w-4 h-4 shrink-0') : ''}<span>Guía en 4 pasos y descripción</span></span>
                        <span class="shrink-0">▾</span>
                    </summary>
                    <div class="px-3 pb-3 pt-1 space-y-2 border-t border-slate-800/60">
                        <p class="text-xs text-slate-300">${this.escapeHTML(def.desc)}</p>
                        ${stepperHtml}
                    </div>
                </details>

                <div class="flex flex-wrap items-center gap-2 pt-1">
                    ${this.renderDocTemplateBtn(def.key) || `<span class="min-h-[44px] inline-flex items-center gap-1 px-3 py-1.5 text-xs bg-slate-900/70 text-slate-400 border border-slate-800 rounded font-mono">${typeof marsIcon === 'function' ? marsIcon('file-text', 'w-4 h-4 shrink-0') : ''}<span>Sin plantilla aún</span></span>`}
                    ${rubricQuickBtnHtml}
                    ${(() => { const safeMyDocUrl = this.sanitizeDriveUrl(docObj?.driveUrl); return safeMyDocUrl ? `
                        <a href="${safeMyDocUrl}" data-doc-url="${this.escapeAttr(docObj.driveUrl)}" onclick="ui.markDocOpened(this.dataset.docUrl)" target="_blank" rel="noopener noreferrer" class="min-h-[44px] inline-flex items-center gap-1 px-3 py-1.5 text-xs bg-cyan-950/50 text-cyan-300 border border-cyan-500/40 rounded hover:bg-cyan-900/60 transition-colors">
                            ${typeof marsIcon === 'function' ? marsIcon('file-text', 'w-4 h-4 shrink-0') : ''}<span>Abrir mi Doc ↗</span>
                        </a>
                    ` : ''; })()}
                </div>

                ${actionControlsHtml}`;

            const leftAccent = isReturned ? 'border-l-red-500' : (isDelivered ? (urg.tone === 'DELIVERED_LATE' ? 'border-l-mars-magenta' : 'border-l-mars-green') : (urg.tone === 'OVERDUE' ? 'border-l-red-500' : (urg.tone === 'URGENT' || urg.tone === 'SOON' ? 'border-l-amber-400' : 'border-l-mars-cyan')));

            if (mode === 'done_flat') {
                const safeDoneUrl = this.sanitizeDriveUrl(docObj?.driveUrl);
                const doneBadge = docObj?.autoEscalatedByDeadline
                    ? `<span class="text-xs font-black text-amber-300 bg-amber-950/70 border border-amber-400 px-2 py-0.5 rounded inline-flex items-center gap-1">${typeof marsIcon === 'function' ? marsIcon('zap', 'w-3.5 h-3.5 shrink-0') : ''}<span>ELEVADO POR PLAZO</span></span> <span class="text-xs font-bold text-mars-green bg-mars-green/15 border border-mars-green/50 px-2 py-0.5 rounded inline-flex items-center gap-1">${typeof marsDot === 'function' ? marsDot('green') : ''}<span>En manos del docente</span></span>`
                    : `<span class="text-xs font-bold text-mars-green bg-mars-green/15 border border-mars-green/50 px-2 py-0.5 rounded inline-flex items-center gap-1">${typeof marsDot === 'function' ? marsDot('green') : ''}<span>En manos del docente</span></span>`;
                return `
                <div class="bg-mars-card border border-mars-border border-l-4 ${leftAccent} rounded-lg p-3 flex flex-wrap items-center justify-between gap-2 text-xs">
                    <div class="min-w-0 flex-1">
                        <div class="flex flex-wrap items-center gap-1.5">
                            <span class="font-bold text-white">${this.escapeHTML(def.name || def.title || def.shortName || def.key)}</span>
                            <span class="text-slate-400 font-mono">· ${this.escapeHTML(def.subject)}</span>
                            ${doneBadge}
                        </div>
                        ${scope === 'ALL' ? `<span class="text-[11px] text-slate-400 font-mono block mt-0.5">Resp: ${this.escapeHTML(def.role.replace('_',' '))}</span>` : ''}
                    </div>
                    <div class="flex flex-wrap items-center gap-1.5 shrink-0">
                        ${safeDoneUrl ? `<a href="${safeDoneUrl}" data-doc-url="${this.escapeAttr(docObj.driveUrl)}" onclick="ui.markDocOpened(this.dataset.docUrl)" target="_blank" rel="noopener noreferrer" class="min-h-[44px] inline-flex items-center px-3 py-1.5 bg-cyan-950/50 border border-cyan-500/40 text-cyan-300 hover:bg-cyan-900/60 font-bold rounded transition-colors">Abrir Doc ↗</a>` : ''}
                        ${rubricQuickBtnHtml}
                    </div>
                </div>`;
            }

            if (mode === 'compact') {
                return `
                <div class="bg-mars-card border border-mars-border border-l-4 ${leftAccent} rounded-lg p-3.5 space-y-2.5">
                    ${cardBodyHtml}
                </div>`;
            }

            return `
            <div class="terminal-border p-4 sm:p-5 border border-l-4 ${urg.cardClass} ${leftAccent} rounded-lg space-y-3">
                ${cardBodyHtml}
            </div>`;
        };

        const bodyDeliverablesHtml = filteredDefs.length === 0
            ? `<div class="p-6 terminal-border border-dashed rounded-lg text-center space-y-3">
                <p class="text-slate-300 text-xs uppercase">No hay entregables con estos filtros.</p>
                <button type="button" onclick="ui.roleDeliverablesScope='ALL'; ui.roleDeliverablesPhase='ALL'; ui.setRoleDeliverablesStatusFilter('ALL');" class="min-h-[44px] px-4 py-2 bg-slate-900 border border-mars-cyan text-mars-cyan hover:bg-mars-cyan hover:text-black text-xs font-bold uppercase rounded transition-colors inline-flex items-center gap-1">${typeof marsIcon === 'function' ? marsIcon('refresh', 'w-4 h-4') : ''}<span>Ver todos los entregables</span></button>
               </div>`
            : `
            <div class="space-y-5">
                <div class="space-y-2.5">
                    <h3 class="text-xs font-orbitron font-bold uppercase tracking-wider text-mars-pink-soft flex items-center gap-1">${typeof marsDot === 'function' ? marsDot('red') : ''}<span>Tu turno ahora (${turnDefs.length})</span></h3>
                    ${turnDefs.length === 0
                        ? `<div class="terminal-border bg-mars-card p-4 rounded-lg text-xs text-mars-green font-bold inline-flex items-center gap-1 w-full">${typeof marsIcon === 'function' ? marsIcon('check-circle', 'w-4 h-4 shrink-0') : ''}<span>¡Al día! No tienes entregas pendientes en tu turno ahora mismo.</span></div>`
                        : `<div class="space-y-3">${turnDefs.map(d => renderDeliverableCard(d, 'open')).join('')}</div>`}
                </div>

                ${waitDefs.length > 0 ? `
                <div class="space-y-2">
                    <h3 class="text-xs font-orbitron font-bold uppercase tracking-wider text-slate-400 flex items-center gap-1">${typeof marsIcon === 'function' ? marsIcon('clock', 'w-4 h-4 shrink-0') : ''}<span>Esperando a otros (${waitDefs.length})</span></h3>
                    <div class="space-y-2">${waitDefs.map(d => renderDeliverableCard(d, 'compact')).join('')}</div>
                </div>` : ''}

                ${doneDefs.length > 0 ? `
                <div class="space-y-2">
                    <h3 class="text-xs font-orbitron font-bold uppercase tracking-wider text-mars-green flex items-center gap-1">${typeof marsIcon === 'function' ? marsIcon('check-circle', 'w-4 h-4 shrink-0') : ''}<span>Entregadas al profesorado (${doneDefs.length})</span></h3>
                    <div class="space-y-2">${doneDefs.map(d => renderDeliverableCard(d, 'done_flat')).join('')}</div>
                </div>` : ''}
            </div>`;

        const wrapper = document.createElement('div');
        wrapper.className = 'space-y-4';
        wrapper.innerHTML = `
            ${this.renderAuxParityPill ? this.renderAuxParityPill(co) : ''}
            <div class="terminal-border bg-mars-card p-4 sm:p-5 border-t-4 border-t-mars-cyan rounded-lg space-y-3">
                <div class="flex flex-wrap items-center justify-between gap-2">
                    <h2 class="text-base sm:text-lg font-orbitron font-black text-white uppercase tracking-tight flex items-center gap-2">
                        ${typeof marsIcon === 'function' ? marsIcon(isCEO ? 'award' : 'upload', 'w-5 h-5 shrink-0') : ''}<span>${isCEO ? 'Supervisión de Entregables' : 'Entregables'} · ${phaseFilter === 'ALL' ? 'Todas las fases' : `Fase ${this.escapeHTML(phaseFilter)}`}</span>
                    </h2>
                    ${summaryPillHtml}
                </div>

                <div role="tablist" aria-label="Secciones de Entregables y Dossier" class="grid grid-cols-3 gap-1.5 sm:gap-2">
                    <button type="button" role="tab" aria-selected="${activeSection === 'deliverables'}" onclick="ui.setRoleDeliverablesSection('deliverables')" class="min-w-0 min-h-[44px] px-1.5 sm:px-4 py-2 text-[11px] sm:text-xs font-bold uppercase rounded transition-all flex items-center justify-center gap-1 sm:gap-1.5 ${activeSection === 'deliverables' ? 'bg-mars-cyan text-black font-black' : 'bg-slate-900 text-slate-300 hover:text-white border border-slate-700'}">
                        ${typeof marsIcon === 'function' ? marsIcon('upload', 'w-4 h-4 shrink-0') : ''}<span class="truncate">Entregas</span>
                        ${(actionRequiredCount > 0) ? `<span class="inline-flex items-center justify-center bg-red-500 text-white text-xs font-black min-w-[20px] h-5 px-1.5 rounded-full leading-none shrink-0">${actionRequiredCount}</span>` : ''}
                    </button>
                    <button type="button" role="tab" aria-selected="${activeSection === 'grades'}" onclick="ui.setRoleDeliverablesSection('grades')" class="min-w-0 min-h-[44px] px-1.5 sm:px-4 py-2 text-[11px] sm:text-xs font-bold uppercase rounded transition-all flex items-center justify-center gap-1 ${activeSection === 'grades' ? 'bg-mars-cyan text-black font-black' : 'bg-slate-900 text-slate-300 hover:text-white border border-slate-700'}">
                        ${typeof marsIcon === 'function' ? marsIcon('bar-chart', 'w-4 h-4 shrink-0') : ''}<span>Notas</span>
                    </button>
                    <button type="button" role="tab" aria-selected="${activeSection === 'cronograma'}" onclick="ui.setRoleDeliverablesSection('cronograma')" class="min-w-0 min-h-[44px] px-1.5 sm:px-4 py-2 text-[11px] sm:text-xs font-bold uppercase rounded transition-all flex items-center justify-center gap-1 ${activeSection === 'cronograma' ? 'bg-mars-cyan text-black font-black' : 'bg-slate-900 text-slate-300 hover:text-white border border-slate-700'}">
                        ${typeof marsIcon === 'function' ? marsIcon('calendar', 'w-4 h-4 shrink-0') : ''}<span>Fechas</span>
                    </button>
                </div>

                ${activeSection === 'deliverables' ? `
                <div class="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-800">
                    ${scopeSwitchHtml}
                    <div class="flex items-center gap-2">
                        ${phaseSelectHtml}
                        ${statusFilter !== 'ALL' ? `<button type="button" onclick="ui.setRoleDeliverablesStatusFilter('ALL')" class="min-h-[44px] px-3 py-1.5 text-xs font-bold uppercase bg-slate-900 border border-mars-yellow/60 text-mars-yellow hover:bg-mars-yellow hover:text-black rounded transition-colors">✕ Ver todos</button>` : ''}
                    </div>
                </div>` : ''}
            </div>

            ${(activeSection === 'deliverables' && debtBannerHtml) ? debtBannerHtml : ''}

            ${activeSection === 'deliverables' ? bodyDeliverablesHtml : (activeSection === 'grades' ? `
                <div class="space-y-4">
                    ${this.renderDossierEvalHtml(state.user.coId)}
                </div>
            ` : `
                <div class="space-y-4">
                    ${this.renderCronogramaSection ? this.renderCronogramaSection(state.user.coId) : ''}
                </div>
            `)}
        `;

        el.appendChild(wrapper);
    },

    modalDeliverRoleDoc(docKey) {
        return this.modalSubmitRoleDeliverable(docKey);
    },

    modalCeoResubmitDeliverable(docKey) {
        if (!state.user || !state.user.coId) return;
        const co = state.data.companies?.[state.user.coId];
        if (!co || this.getEffectiveRole(co) !== 'CEO') {
            return this.notify("Solo Dirección General (CEO o su Auxiliar vinculado) puede reenviar entregables subsanados al docente.", "warning");
        }
        const def = (typeof DELIVERABLES_DEF !== 'undefined' ? DELIVERABLES_DEF : []).find(d => d.key === docKey);
        if (!def) return;
        const docObj = co.deliverables?.[docKey];
        if (!docObj || (docObj.status !== 'RETURNED_BY_TEACHER' && (!docObj.returnByTeacher || (docObj.status !== 'CEO_REVISION' && docObj.status !== 'DEVUELTO_A_TECNICO')))) {
            return this.notify("Este entregable ya fue reenviado o no tiene pendiente una subsanación docente.", "warning");
        }

        const existingUrl = docObj.driveUrl || '';
        const teacherRole = docObj.returnByTeacherRole || 'Claustro';
        const retReason = docObj.returnReason || docObj.returnReasonId || 'Requiere subsanación docente.';
        const safeRetDocHref = (docObj.returnDriveUrl && (!this.sanitizeDriveUrl || this.sanitizeDriveUrl(docObj.returnDriveUrl)))
            ? (this.sanitizeDriveUrl ? this.sanitizeDriveUrl(docObj.returnDriveUrl) : encodeURI(docObj.returnDriveUrl).replace(/"/g, '&quot;'))
            : '';

        const bodyHtml = `
        <div class="space-y-4 font-mono text-xs">
            <div class="bg-slate-900 border border-mars-cyan/40 p-3 text-slate-200">
                <span class="text-mars-cyan font-bold uppercase block mb-1">SUBSANACIÓN DOCENTE // FASE ${ui.getDeliverablePhase ? ui.getDeliverablePhase(def.key) : (def.phase || 'I')} · ${this.escapeHTML(def.subject)}</span>
                <p class="font-bold text-white uppercase text-sm">${this.escapeHTML(def.name)}</p>
                <p class="text-slate-400 mt-0.5">Dpto. Responsable: <span class="text-mars-yellow font-bold">${this.escapeHTML(def.role.replace('_', ' '))}</span></p>
            </div>

            <div class="bg-red-950/60 border border-red-500 p-3 text-red-200 space-y-1.5">
                <strong class="uppercase text-red-300 block">⚠️ Revisión solicitada por Docente (${this.escapeHTML(teacherRole)}):</strong>
                <p class="italic text-white">"${this.escapeHTML(retReason)}"</p>
                ${safeRetDocHref ? `<a href="${safeRetDocHref}" target="_blank" rel="noopener noreferrer" onclick="ui.markDocOpened('${this.escapeJsArg(docObj.returnDriveUrl || '')}')" class="mt-1 min-h-[44px] inline-flex items-center gap-1.5 px-3 py-1.5 bg-red-900/70 border border-red-400 text-white font-bold rounded hover:bg-red-800 transition-colors"><span>📄 Ver Correcciones del Docente en Docs ↗</span></a>` : ''}
            </div>

            <div class="p-3 bg-amber-950/35 border-2 border-amber-400/70 rounded space-y-2 mb-2">
                <div class="flex items-start gap-2">
                    <span class="text-base shrink-0">🔐</span>
                    <div class="text-xs font-sans text-amber-100 leading-snug">
                        <strong class="text-amber-300 uppercase font-mono block text-[11px]">PASO 1 OBLIGATORIO — Permisos de Lectura en Google Drive:</strong>
                        <span>En tu Google Doc/Drive pulsa <strong>Compartir</strong> ➔ Acceso general ➔ <strong>«Fomento centros de enseñanza (Lector)»</strong>.</span>
                    </div>
                </div>
                <label class="mars-checkbox-label text-xs text-white font-bold cursor-pointer bg-black/50 border border-amber-500/40 px-2.5 py-1.5 rounded w-full">
                    <input type="checkbox" id="ceo-resubmit-perm-check" class="mars-touch-input">
                    <span class="mars-checkbox-visual"></span>
                    <span class="text-[11px] font-sans">✓ He comprobado que el documento está compartido con «Fomento centros de enseñanza (Lector)»</span>
                </label>
            </div>

            <div class="space-y-2">
                <label for="ceo-resubmit-drive-input" class="text-xs text-mars-cyan uppercase font-bold block">Paso 2: Enlace del Documento Subsanado en Google Drive / Docs</label>
                <div class="flex flex-col sm:flex-row gap-2">
                    <input type="url" id="ceo-resubmit-drive-input" value="${this.escapeAttr(existingUrl)}" placeholder="https://docs.google.com/document/d/..." oninput="ui.checkDriveInputLive && ui.checkDriveInputLive(this)" onfocus="this.scrollIntoView({ behavior: 'smooth', block: 'center' })" class="flex-1 bg-black border-2 border-mars-cyan p-3 text-base sm:text-xs text-mars-cyan font-mono outline-none focus:shadow-neon-cyan min-h-[44px]">
                    ${this.renderDriveTestBtnHtml ? this.renderDriveTestBtnHtml('ceo-resubmit-drive-input') : ''}
                </div>
                <p class="text-[11px] text-slate-300 font-sans">Si ya corregisteis el mismo Google Doc o arreglasteis sus permisos de lectura, deja este enlace tal cual; si creasteis un documento nuevo, pégalo aquí.</p>
            </div>
        </div>`;

        const actionsHtml = `
            <button type="button" id="btn-ceo-resubmit-doc" onclick="ui.confirmCeoResubmitDeliverable('${this.escapeJsArg(docKey)}')" class="min-h-[44px] bg-amber-400 text-black font-black uppercase text-xs px-5 py-2.5 hover:bg-white transition-all shadow-sm">
                [ 🔄 Reenviar Documento Subsanado al Docente ]
            </button>
        `;

        this.showModal(`Reenviar Subsanado: ${def.shortName || def.name}`, bodyHtml, actionsHtml);
    },

    async confirmCeoResubmitDeliverable(docKey, skipReadCheck = false, prevalidatedUrl = null) {
        let url = prevalidatedUrl ? String(prevalidatedUrl).trim() : '';
        if (!prevalidatedUrl) {
            const inputEl = document.getElementById('ceo-resubmit-drive-input');
            const permCheckEl = document.getElementById('ceo-resubmit-perm-check');
            if (!inputEl) return;
            url = this.cleanInput(inputEl.value);

            if (!url) {
                if (this.highlightInvalidField) this.highlightInvalidField(url, inputEl);
                return this.notify("Debes indicar un enlace válido de Google Drive / Docs.", "warning");
            }
            if (typeof GOOGLE_DRIVE_REGEX !== 'undefined' && !GOOGLE_DRIVE_REGEX.test(url)) {
                if (this.highlightInvalidField) this.highlightInvalidField(url, inputEl);
                return this.notify("El enlace debe ser una URL válida de Google Drive / Docs.", "error");
            }
            const tplCheck = this.isTemplateDriveUrl ? this.isTemplateDriveUrl(url) : { isTemplate: false };
            if (tplCheck.isTemplate) {
                if (this.highlightInvalidField) this.highlightInvalidField(url, inputEl);
                return this.notify(`⚠️ ${tplCheck.reason}`, "error");
            }
            if (permCheckEl && !permCheckEl.checked) {
                return this.notify("Marca la casilla confirmando que el documento tiene permisos de lectura en Google Drive.", "warning");
            }
            const co = state.data.companies?.[state.user?.coId];
            const docObj = co?.deliverables?.[docKey];
            const retId = String(docObj?.returnReasonId || '').toUpperCase();
            const prevUrl = String(docObj?.driveUrl || '').trim();
            if ((retId === 'ENLACE_INVALIDO' || retId === 'PLANTILLA_INCORRECTA') && prevUrl && url === prevUrl) {
                if (this.highlightInvalidField) this.highlightInvalidField('', inputEl);
                return this.notify("El docente devolvió este trabajo por enlace o plantilla incorrecta. Pega un enlace corregido diferente antes de reenviar.", "error");
            }
            return this.runWithDriveAccessGate(
                url,
                inputEl,
                { label: 'el entregable subsanado', submitBtnId: 'btn-ceo-resubmit-doc' },
                () => this.confirmCeoResubmitDeliverable(docKey, skipReadCheck, url)
            );
        }
        const co = state.data.companies?.[state.user?.coId];
        const docObj = co?.deliverables?.[docKey];
        if (!skipReadCheck && docObj?.returnDriveUrl) {
            return this.confirmDocOpenedBeforeAction(docObj.returnDriveUrl, () => this.confirmCeoResubmitDeliverable(docKey, true, url), 'Sí, ya revisé las correcciones');
        }
        const btn = document.getElementById('btn-ceo-resubmit-doc');
        if (btn && btn.disabled) return;
        const prevBtnText = btn ? btn.innerText : '';
        if (btn) {
            btn.disabled = true;
            btn.innerText = '⏳ Reenviando...';
        }
        try {
            const ok = await state.resubmitDeliverableByCEO(docKey, url);
            if (ok) {
                this.closeModal();
            }
        } finally {
            if (btn) {
                btn.disabled = false;
                btn.innerText = prevBtnText || 'Reenviar al Docente';
            }
        }
    },

    modalSubmitRoleDeliverable(docKey) {
        if (!state.user) return;
        const co = state.data.companies[state.user.coId];
        if (!co) return;

        const def = (typeof DELIVERABLES_DEF !== 'undefined' ? DELIVERABLES_DEF : []).find(d => d.key === docKey);
        if (!def) return;

        const effectiveRole = this.getEffectiveRole(co);
        const isDeptMatch = (effectiveRole === def.role)
            || (def.role === 'OPERACIONES_IA' && effectiveRole === 'OPERACIONES')
            || (def.key === 'hoja_taller_fyq' && (effectiveRole === 'OPERACIONES_IA' || effectiveRole === 'OPERACIONES' || effectiveRole === 'TECNICO'));
        if (!state.user.admin && !isDeptMatch) {
            return this.notify(`Solo el departamento responsable (${(def.role || '').replace('_', ' ')}) puede elaborar y subir este entregable. El CEO solo puede visarlo tras recibirlo.`, "warning");
        }
        if (!state.user.admin && docKey !== 'hoja_taller_fyq' && this.isDeliverableLocked(docKey, co)) {
            return this.notify("Este entregable se encuentra bloqueado hasta su fecha de apertura oficial.", "warning");
        }

        const docObj = co.deliverables?.[docKey];
        const docStUpper = String(docObj?.status || '').toUpperCase();
        if (!state.user.admin && docKey === 'hoja_taller_fyq' && docStUpper === 'SUBMITTED_TO_CEO') {
            return this.notify("La Hoja de Taller está pendiente de visado por el CEO.", "warning");
        }
        if (!state.user.admin && docKey === 'hoja_taller_fyq' && ['DELIVERED_TO_TEACHER', 'REVIEWED', 'ACCEPTED', 'GRADED', 'APPROVED'].includes(docStUpper) && !docObj?.returnByTeacher) {
            return this.notify("La Hoja de Taller ya está entregada al profesorado y no puede modificarse salvo subsanación docente.", "warning");
        }
        const existingUrl = docObj?.driveUrl || '';
        const isReturned = (docObj?.status === 'CEO_REVISION' || docObj?.status === 'DEVUELTO_A_TECNICO');

        const tplBtnHtml = this.renderDocTemplateBtn(docKey);
        const modalRubricRaw = (typeof this.getDeliverableRubricUrl === 'function' ? this.getDeliverableRubricUrl(docKey) : '') || (typeof this.getSubjectRubricUrl === 'function' ? this.getSubjectRubricUrl(def.subject) : '');
        const modalRubricHref = modalRubricRaw ? (this.isDocsEditorUrl && this.isDocsEditorUrl(modalRubricRaw) ? this.getGoogleViewUrl(modalRubricRaw) : modalRubricRaw) : '';
        const modalCritInfo = typeof this.getCriterionForDocKey === 'function' ? this.getCriterionForDocKey(docKey) : null;
        const modalHasStruct = modalCritInfo && typeof this.getStructuredRubric === 'function' && Boolean(this.getStructuredRubric(modalCritInfo.subject, modalCritInfo.critId));
        const modalHasBd = modalCritInfo && Boolean(co.grades?.[modalCritInfo.subject]?.rubricBreakdowns?.[modalCritInfo.critId]);
        const bodyHtml = `
        <div class="space-y-4 font-mono text-xs">
            <div class="bg-slate-900 border border-mars-cyan/40 p-3 text-slate-200">
                <span class="text-mars-cyan font-bold uppercase block mb-1">ENTREGABLE OFICIAL // FASE ${ui.getDeliverablePhase ? ui.getDeliverablePhase(def.key) : (def.phase || 'I')}</span>
                <p class="font-bold text-white uppercase text-sm">${this.escapeHTML(def.name)}</p>
                <p class="text-slate-400 mt-1">${this.escapeHTML(def.desc)}</p>
            </div>
            ${(docKey === 'brandIdentity_dec' || docKey === 'brandIdentity_apr') ? `
            <div class="bg-cyan-950/35 border border-mars-cyan/50 p-3 rounded text-xs font-sans text-cyan-100">
                🎨 <strong>Logo y Eslogan incluidos:</strong> incluye vuestro Eslogan y Logo dentro de este Google Doc. Al entregarlo contará automáticamente como vuestro Logo y Eslogan oficial (tras revisión de CEO y Coordinación).
            </div>` : ''}
            ${(tplBtnHtml || modalRubricHref || modalHasStruct) ? `
            <div class="bg-black/60 border border-slate-800 p-3 rounded space-y-2">
                ${tplBtnHtml ? `<span class="text-[10px] text-mars-cyan font-bold uppercase block">Paso 1 — Plantilla Oficial del Entregable:</span>${tplBtnHtml}` : ''}
                ${modalHasStruct ? `<button type="button" onclick="ui.openStudentRubricModal('${this.escapeJsArg(co.id)}', '${this.escapeJsArg(modalCritInfo.subject)}', '${this.escapeJsArg(modalCritInfo.critId)}')" class="min-h-[44px] w-full inline-flex items-center justify-center gap-1.5 px-3 py-2 border text-xs font-mono font-bold uppercase rounded transition-colors ${modalHasBd ? 'bg-emerald-950/70 border-emerald-400/70 text-emerald-200 hover:bg-emerald-400 hover:text-black' : 'bg-cyan-950/60 border-mars-cyan/60 text-mars-cyan hover:bg-mars-cyan hover:text-black'}">${modalHasBd ? '📊 Ver Desglose de Nota' : '📋 Ver Rúbrica Interactiva'}</button>` : ''}
                ${(() => { const safeModalRubric = this.sanitizeDriveUrl(modalRubricHref); return safeModalRubric ? `<a href="${safeModalRubric}" target="_blank" rel="noopener noreferrer" class="min-h-[44px] w-full inline-flex items-center justify-center gap-1.5 px-3 py-2 bg-mars-pink/15 border border-mars-pink/60 text-mars-pink-soft hover:bg-mars-pink hover:text-white text-xs font-mono font-bold uppercase rounded transition-colors">📋 Ver Rúbrica de Evaluación ↗</a>` : ''; })()}
            </div>
            ` : ''}

            ${isReturned ? `
                <div class="bg-red-950/60 border border-red-500 p-3 text-red-300">
                    <strong class="uppercase block mb-1">⚠️ Observaciones del CEO / Claustro:</strong>
                    <p class="italic text-white">"${this.escapeHTML(docObj.returnReason || docObj.returnReasonId || 'Requiere subsanación')}"</p>
                    ${(() => { const safeRetUrl = this.sanitizeDriveUrl(docObj.returnDriveUrl); return safeRetUrl ? `<a href="${safeRetUrl}" target="_blank" rel="noopener noreferrer" class="mt-2 min-h-[44px] inline-flex items-center gap-1.5 px-3 py-2 bg-red-950/60 border border-red-500/40 rounded text-xs text-red-200 underline font-bold"><span>Ver documento con anotaciones en Google Drive ↗</span></a>` : ''; })()}
                </div>
            ` : ''}

            <div class="p-3 bg-amber-950/35 border-2 border-amber-400/70 rounded space-y-2 mb-2">
                <div class="flex items-start gap-2">
                    <span class="text-base shrink-0">🔐</span>
                    <div class="text-xs font-sans text-amber-100 leading-snug">
                        <strong class="text-amber-300 uppercase font-mono block text-[11px]">${(tplBtnHtml || modalRubricHref || modalHasStruct) ? 'Paso 2 obligatorio' : 'Paso 1 obligatorio'} — Permisos de Lectura en Google Drive:</strong>
                        <span>En tu Google Doc/Drive pulsa <strong>Compartir</strong> ➔ Acceso general ➔ <strong>«Fomento centros de enseñanza (Lector)»</strong>.</span>
                    </div>
                </div>
                <label class="mars-checkbox-label text-xs text-white font-bold cursor-pointer bg-black/50 border border-amber-500/40 px-2.5 py-1.5 rounded w-full">
                    <input type="checkbox" id="deliverable-drive-perm-check" class="mars-touch-input">
                    <span class="mars-checkbox-visual"></span>
                    <span class="text-[11px] font-sans">✓ He compartido el documento con «Fomento centros de enseñanza (Lector)»</span>
                </label>
            </div>
            <div class="space-y-2">
                <label for="deliverable-drive-input" class="text-xs text-mars-cyan uppercase font-bold block">${(tplBtnHtml || modalRubricHref || modalHasStruct) ? 'Paso 3' : 'Paso 2'}: Enlace de TU documento rellenado en Google Drive / Docs</label>
                <div class="flex flex-col sm:flex-row gap-2">
                    <input type="url" id="deliverable-drive-input" value="${this.escapeHTML(existingUrl)}" placeholder="https://docs.google.com/document/d/..." oninput="ui.checkDriveInputLive && ui.checkDriveInputLive(this); ui.updateDeliverablePrecheckUI && ui.updateDeliverablePrecheckUI();" onfocus="this.scrollIntoView({ behavior: 'smooth', block: 'center' })" class="flex-1 bg-black border-2 border-mars-cyan p-3 text-base sm:text-xs text-mars-cyan font-mono outline-none focus:shadow-neon-cyan min-h-[44px]">
                    ${this.renderDriveTestBtnHtml ? this.renderDriveTestBtnHtml('deliverable-drive-input') : ''}
                </div>
                <div id="deliverable-precheck-bar" class="grid grid-cols-1 sm:grid-cols-3 gap-1.5 pt-1 text-[11px] font-sans">
                    <span id="deliv-chk-url" class="px-2 py-1 rounded border border-slate-700 bg-slate-900 text-slate-300">⬜ 1. Enlace Drive válido</span>
                    <span id="deliv-chk-tpl" class="px-2 py-1 rounded border border-slate-700 bg-slate-900 text-slate-300">⬜ 2. No es plantilla vacía</span>
                    <span id="deliv-chk-perm" class="px-2 py-1 rounded border border-slate-700 bg-slate-900 text-slate-300">⬜ 3. Permisos marcados (Lector)</span>
                </div>
                <p class="text-[11px] text-slate-300 font-sans">${tplBtnHtml ? 'No pegues el enlace de la plantilla vacía (<code>/copy</code>): usa primero <strong>[📋 Hacer Copia en Drive]</strong> y pega aquí el enlace de vuestra copia.' : 'Crea vuestro documento en Google Drive y comparte el enlace como <strong>«Fomento centros de enseñanza (Lector)»</strong>.'}</p>
            </div>
        </div>`;

        const isTechHojaModal = (docKey === 'hoja_taller_fyq' && effectiveRole === 'TECNICO');
        const submitModalBtnLabel = isTechHojaModal
            ? '[ 🔧 ENVIAR ITERACIÓN A TALLER (OPERACIONES) ]'
            : ((effectiveRole === 'CEO' && def.role === 'CEO') ? '[ 🚀 ENTREGAR AL DOCENTE ]' : '[ 🚀 REMITIR AL CEO PARA SU VISADO ]');
        const actionsHtml = `
            <button type="button" id="btn-submit-role-deliverable" onclick="ui.submitRoleDeliverable('${this.escapeJsArg(docKey)}')" class="min-h-[44px] bg-mars-cyan text-black font-black uppercase text-xs px-5 py-2.5 hover:bg-white transition-all shadow-sm">
                ${submitModalBtnLabel}
            </button>
        `;

        this.showModal(`Entregar: ${def.shortName || def.name}`, bodyHtml, actionsHtml);
        setTimeout(() => {
            const chk = document.getElementById('deliverable-drive-perm-check');
            if (chk) chk.onchange = () => { if (this.updateDeliverablePrecheckUI) this.updateDeliverablePrecheckUI(); };
            if (this.updateDeliverablePrecheckUI) this.updateDeliverablePrecheckUI();
        }, 20);
    },

    updateDeliverablePrecheckUI() {
        const inputEl = document.getElementById('deliverable-drive-input');
        const permEl = document.getElementById('deliverable-drive-perm-check');
        const chkUrl = document.getElementById('deliv-chk-url');
        const chkTpl = document.getElementById('deliv-chk-tpl');
        const chkPerm = document.getElementById('deliv-chk-perm');
        if (!inputEl || !chkUrl || !chkTpl || !chkPerm) return;
        const val = this.cleanInput ? this.cleanInput(inputEl.value) : String(inputEl.value || '').trim();
        const urlOk = Boolean(val && (typeof GOOGLE_DRIVE_REGEX !== 'undefined' ? GOOGLE_DRIVE_REGEX.test(val) : /^https:\/\/(docs|drive)\.google\.com\//i.test(val)));
        const tplOk = Boolean(urlOk && !(this.isTemplateDriveUrl && this.isTemplateDriveUrl(val).isTemplate));
        const permOk = Boolean(permEl && permEl.checked);
        const setPill = (el, ok, label, failLabel) => {
            el.className = ok
                ? 'px-2 py-1 rounded border border-emerald-500/60 bg-emerald-950/60 text-emerald-200 font-bold'
                : 'px-2 py-1 rounded border border-slate-700 bg-slate-900 text-slate-300';
            el.textContent = (ok ? '✅ ' : '⬜ ') + (ok ? label : (failLabel || label));
        };
        setPill(chkUrl, urlOk, '1. Enlace Drive válido');
        setPill(chkTpl, tplOk, '2. Copia propia válida', urlOk && !tplOk ? '2. Es plantilla vacía (/copy)' : '2. No es plantilla vacía');
        setPill(chkPerm, permOk, '3. Permisos marcados (Lector)');
    },

    renderDeliverableBallAndCountdown(def, docObj, dlDate, co) {
        if (!def) return '';
        const st = docObj?.status || '';
        const effRole = this.getEffectiveRole ? this.getEffectiveRole(co) : String(state.user?.role || '').toUpperCase();
        const defRole = def.role === 'OPERACIONES' ? 'OPERACIONES_IA' : def.role;
        const isDelivered = ['DELIVERED_TO_TEACHER', 'DOCENTE_REVIEW_DELIVERABLE', 'REVIEWED', 'ACCEPTED'].includes(st);
        const isLocked = typeof this.isDeliverableLocked === 'function' ? this.isDeliverableLocked(def.key, co) : false;
        const isOpsWorkshop = (def.key === 'hoja_taller_fyq' && st === 'EN_TALLER_OPERARIO' && (effRole === 'OPERACIONES_IA' || effRole === 'OPERACIONES'));
        const isMyTurn = (effRole === defRole) || (def.key === 'hoja_taller_fyq' && effRole === 'TECNICO' && (!st || st === 'DRAFT_TECNICO' || st === 'DEVUELTO_A_TECNICO'));

        let ballBadge = '';
        if (isDelivered) {
            ballBadge = `<span class="text-[11px] font-sans font-bold px-2 py-0.5 rounded bg-emerald-950/50 border border-emerald-500/50 text-emerald-300 inline-flex items-center gap-1">${typeof marsDot === 'function' ? marsDot('green') : ''}<span>En manos del docente</span></span>`;
        } else if (st === 'SUBMITTED_TO_CEO') {
            ballBadge = `<span class="text-[11px] font-sans font-bold px-2 py-0.5 rounded bg-amber-950/50 border border-amber-500/50 text-amber-300 inline-flex items-center gap-1">${typeof marsDot === 'function' ? marsDot('yellow') : ''}<span>Turno del CEO</span></span>`;
        } else if (st === 'EN_TALLER_OPERARIO') {
            ballBadge = `<span class="text-[11px] font-sans font-bold px-2 py-0.5 rounded bg-slate-900/90 border border-slate-700 text-cyan-300 inline-flex items-center gap-1">${typeof marsIcon === 'function' ? marsIcon('settings', 'w-4 h-4 shrink-0') : ''}<span>Turno de Taller</span></span>`;
        } else if (st === 'RETURNED_BY_TEACHER' || st === 'CEO_REVISION' || st === 'DEVUELTO_A_TECNICO') {
            ballBadge = `<span class="text-[11px] font-sans font-bold px-2 py-0.5 rounded bg-amber-950/60 border border-amber-500/60 text-amber-300 inline-flex items-center gap-1">${typeof marsDot === 'function' ? marsDot('amber') : ''}<span>Subsanar</span></span>`;
        } else if (isLocked && !isOpsWorkshop) {
            ballBadge = `<span class="text-[11px] font-sans font-bold px-2 py-0.5 rounded bg-slate-900 border border-slate-700 text-slate-300 inline-flex items-center gap-1">${typeof marsIcon === 'function' ? marsIcon('lock', 'w-3.5 h-3.5 shrink-0') : ''}<span>Próxima apertura</span></span>`;
        } else if (isMyTurn) {
            ballBadge = `<span class="text-[11px] font-sans font-bold px-2 py-0.5 rounded bg-cyan-950/60 border border-cyan-400/60 text-cyan-200 inline-flex items-center gap-1">${typeof marsDot === 'function' ? marsDot('cyan') : ''}<span>Tu turno</span></span>`;
        } else {
            const roleHuman = (def.key === 'hoja_taller_fyq' && !st) ? 'Técnico' : String(defRole || '').replace('_', ' ');
            ballBadge = `<span class="text-[11px] font-sans font-bold px-2 py-0.5 rounded bg-slate-900 border border-slate-700 text-slate-300 inline-flex items-center gap-1">${typeof marsIcon === 'function' ? marsIcon('clock', 'w-4 h-4 shrink-0') : ''}<span>Turno de ${this.escapeHTML(roleHuman)}</span></span>`;
        }

        let countdownBadge = '';
        if (!isDelivered && dlDate) {
            let dlMs = NaN;
            if (typeof state !== 'undefined' && typeof state._parseMadridDateMs === 'function') {
                dlMs = state._parseMadridDateMs(dlDate, !String(dlDate).includes('T'));
            }
            if (!Number.isFinite(dlMs)) {
                const sDl = String(dlDate);
                dlMs = new Date(sDl.includes('T') ? sDl : (sDl + 'T23:59:59')).getTime();
            }
            if (Number.isFinite(dlMs)) {
                const diffMs = dlMs - Date.now();
                const diffH = Math.ceil(diffMs / 3600000);
                const diffD = Math.ceil(diffMs / 86400000);
                if (diffMs < 0) {
                    countdownBadge = `<span class="text-[11px] font-mono font-bold px-2 py-0.5 rounded bg-red-950/70 border border-mars-magenta/60 text-red-300 inline-flex items-center gap-1">${typeof marsIcon === 'function' ? marsIcon('x-circle', 'w-4 h-4 shrink-0') : ''}<span>Plazo vencido</span></span>`;
                } else if (diffH <= 48) {
                    countdownBadge = `<span class="text-[11px] font-mono font-bold px-2 py-0.5 rounded bg-red-950/70 border border-mars-magenta/60 text-red-300 inline-flex items-center gap-1">${typeof marsIcon === 'function' ? marsIcon('alert-triangle', 'w-4 h-4 shrink-0') : ''}<span>¡Últimas ${Math.max(1, diffH)} h!</span></span>`;
                } else if (diffD <= 7) {
                    countdownBadge = `<span class="text-[11px] font-mono font-bold px-2 py-0.5 rounded bg-amber-950/60 border border-amber-500/60 text-amber-200 inline-flex items-center gap-1">${typeof marsIcon === 'function' ? marsIcon('clock', 'w-4 h-4 shrink-0') : ''}<span>Quedan ${diffD} días</span></span>`;
                } else {
                    countdownBadge = `<span class="text-[11px] font-mono px-2 py-0.5 rounded bg-slate-900 border border-slate-700 text-slate-300 inline-flex items-center gap-1">${typeof marsIcon === 'function' ? marsIcon('calendar', 'w-4 h-4 shrink-0') : ''}<span>Quedan ${diffD} días</span></span>`;
                }
            }
        }
        return `${ballBadge}${countdownBadge}`;
    },

    modalCeoLedgerPreview() {
        if (!state.user || state.user.admin) return;
        const co = state.data.companies?.[state.user.coId];
        if (!co) return;
        const ledger = Array.isArray(co.ledger) ? co.ledger : [];
        const committed = state.getCommittedB2CBalance ? state.getCommittedB2CBalance(co) : 0;
        const freeBal = state.getFreeVirtualBalance ? state.getFreeVirtualBalance(co) : Number(co.balance || 0);
        const rows = ledger.slice(0, 50).map(e => `
            <tr class="border-b border-slate-800/70">
                <td class="py-1.5 px-2 text-slate-400 text-[11px] whitespace-nowrap">${this.escapeHTML(e.date || '--')}</td>
                <td class="py-1.5 px-2 text-white font-sans text-xs">${this.escapeHTML(e.concept || '')}</td>
                <td class="py-1.5 px-2 text-right font-mono font-bold text-xs whitespace-nowrap tabular-nums ${Number(e.delta || 0) >= 0 ? 'text-mars-green' : 'text-mars-magenta'}">${Number(e.delta || 0) >= 0 ? '+' : ''}${Number(e.delta || 0).toFixed(2)} €v</td>
            </tr>`).join('') || `<tr><td colspan="3" class="py-4 text-center text-slate-400 italic text-xs">Sin movimientos registrados todavía.</td></tr>`;
        const html = `
            <div class="space-y-3">
                <div class="grid grid-cols-1 sm:grid-cols-3 gap-2 text-center bg-black/60 border border-slate-800 p-2.5 rounded">
                    <div><span class="text-[10px] text-slate-400 uppercase block">Disponible</span><strong class="text-mars-green font-mono text-xs whitespace-nowrap tabular-nums">${Number(co.balance || 0).toFixed(2)} €v</strong></div>
                    <div><span class="text-[10px] text-slate-400 uppercase block">Comprometido</span><strong class="text-mars-yellow font-mono text-xs whitespace-nowrap tabular-nums">${committed.toFixed(2)} €v</strong></div>
                    <div><span class="text-[10px] text-slate-400 uppercase block">Libre Real</span><strong class="text-mars-cyan font-mono text-xs whitespace-nowrap tabular-nums">${freeBal.toFixed(2)} €v</strong></div>
                </div>
                <div class="max-h-72 overflow-y-auto overflow-x-auto border border-slate-800 rounded">
                    <table class="w-full text-left font-mono border-separate border-spacing-0">
                        <thead class="sticky top-0 z-10 bg-slate-950 text-[11px] font-mono uppercase text-slate-300">
                            <tr>
                                <th class="p-2 sticky top-0 bg-slate-950 border-b border-slate-700">Fecha</th>
                                <th class="p-2 sticky top-0 bg-slate-950 border-b border-slate-700">Concepto</th>
                                <th class="p-2 text-right sticky top-0 bg-slate-950 border-b border-slate-700">Importe</th>
                            </tr>
                        </thead>
                        <tbody>${rows}</tbody>
                    </table>
                </div>
                ${ledger.length > 50 ? `<p class="text-[11px] text-slate-400 font-sans text-center">Mostrando los últimos 50 de ${ledger.length} movimientos (Finanzas dispone de los filtros completos).</p>` : ''}
            </div>`;
        this.showModal("Historial de Cobros y Pagos (€v)", html, "");
    },

    renderHojaTallerHistoryHtml(hojaObj) {
        const hist = Array.isArray(hojaObj?.history) ? hojaObj.history : [];
        if (hist.length === 0) {
            return `
            <div class="mt-3 pt-3 border-t border-slate-800/80">
                <p class="text-xs text-slate-400 font-sans italic">📜 Histórico de Montaje del Cohete (0 iteraciones todavía). Cada envío de I+D y revisión/incidencia de Operaciones quedará registrado aquí para elaborar la entrega final en Fase III.</p>
            </div>`;
        }
        const statusActionFallback = {
            EN_TALLER_OPERARIO: 'ENVIO_A_TALLER',
            DRAFT_TECNICO: 'REVISION_TALLER_OK',
            DEVUELTO_A_TECNICO: 'INCIDENCIA_TALLER',
            CEO_REVISION: 'DEVUELTO_CEO',
            SUBMITTED_TO_CEO: 'ELEVADO_A_CEO',
            DELIVERED_TO_TEACHER: 'VISADO_CEO'
        };
        const rows = [...hist].reverse().map((ev, idx) => {
            const iterNum = ev.iteration || (hist.length - idx);
            const effAction = ev.action || statusActionFallback[ev.status] || 'ACTUALIZACION_A_TALLER';
            const effActor = ev.actor || ev.by || 'EQUIPO';
            const effDate = ev.date || (ev.at ? new Date(Number(ev.at)).toLocaleString('es-ES', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' }) : '');
            const effSummary = ev.summary || (
                effAction === 'INCIDENCIA_TALLER' ? 'Incidencia registrada en Taller.'
                : effAction === 'REVISION_TALLER_OK' ? 'Montaje verificado en Taller.'
                : effAction === 'ELEVADO_A_CEO' ? 'Ensamble validado en Taller y elevado al CEO.'
                : effAction === 'VISADO_CEO' ? 'Hoja de Taller visada por el CEO y enviada a FyQ.'
                : effAction === 'DEVUELTO_CEO' ? 'Hoja de Taller devuelta por el CEO.'
                : 'Actualización de la Hoja de Taller registrada.'
            );
            let badgeCls = 'text-cyan-300 bg-cyan-950/60 border-cyan-500/40';
            let badgeTxt = (typeof this.formatHojaActionLabel === 'function') ? this.formatHojaActionLabel(effAction) : (effAction || 'Registro');
            if (effAction === 'INCIDENCIA_TALLER' || effAction === 'DEVUELTO_CEO') {
                badgeCls = 'text-amber-300 bg-amber-950/60 border-amber-500/50';
            } else if (effAction === 'REVISION_TALLER_OK' || effAction === 'ELEVADO_A_CEO' || effAction === 'VISADO_CEO' || effAction === 'SUBSANADO_CEO') {
                badgeCls = 'text-mars-green bg-mars-green/10 border-mars-green/40';
            }
            const safeEvUrl = ev.driveUrl && typeof GOOGLE_DRIVE_REGEX !== 'undefined' && GOOGLE_DRIVE_REGEX.test(ev.driveUrl) ? ev.driveUrl : '';
            return `
            <div class="bg-black/50 border border-slate-800 p-2.5 rounded text-xs flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <div class="min-w-0 flex-1 space-y-0.5">
                    <div class="flex items-center gap-2 flex-wrap">
                        <span class="font-mono font-bold text-white">#${iterNum}</span>
                        <span class="text-[11px] font-mono px-2 py-0.5 border rounded ${badgeCls}">${this.escapeHTML(badgeTxt)}</span>
                        <span class="text-[11px] text-slate-400 font-mono">${this.escapeHTML(effActor)}${effDate ? ` · ${this.escapeHTML(effDate)}` : ''}${ev.bomCount !== undefined ? ` · BOM: ${Number(ev.bomCount)} uds` : ''}</span>
                    </div>
                    <p class="text-slate-200 font-sans leading-snug break-words">${this.escapeHTML(effSummary)}</p>
                </div>
                ${(() => { const cleanEvUrl = this.sanitizeDriveUrl(safeEvUrl); return cleanEvUrl ? `<a href="${cleanEvUrl}" target="_blank" rel="noopener noreferrer" class="min-h-[44px] inline-flex items-center gap-1 px-3 py-1.5 bg-slate-900 border border-cyan-500/40 text-cyan-300 hover:border-cyan-300 rounded font-mono text-xs shrink-0"><span>Ver Doc ↗</span></a>` : ''; })()}
            </div>`;
        }).join('');
        return `
        <details class="mt-4 pt-3 border-t border-slate-800/80" ${hist.length <= 3 ? 'open' : ''}>
            <summary class="min-h-[44px] cursor-pointer flex items-center justify-between gap-2 text-xs font-mono font-bold text-mars-cyan hover:text-white select-none">
                <span>📜 Histórico de Montaje del Cohete (${hist.length} ${hist.length === 1 ? 'iteración' : 'iteraciones'} I+D ⇄ Taller)</span>
                <span class="text-slate-400 shrink-0">▼ Ver</span>
            </summary>
            <div class="mt-2 space-y-2 max-h-64 overflow-y-auto pr-1">
                ${rows}
            </div>
        </details>`;
    },

    async submitRoleDeliverable(docKey) {
        const inputEl = document.getElementById('deliverable-drive-input');
        const permCheckEl = document.getElementById('deliverable-drive-perm-check');
        if (!inputEl) return;
        const url = this.cleanInput(inputEl.value);

        if (!url) {
            if (this.highlightInvalidField) this.highlightInvalidField(url, inputEl);
            return this.notify("Debes indicar un enlace válido de Google Drive / Docs.", "warning");
        }
        if (typeof GOOGLE_DRIVE_REGEX !== 'undefined' && !GOOGLE_DRIVE_REGEX.test(url)) {
            if (this.highlightInvalidField) this.highlightInvalidField(url, inputEl);
            return this.notify("El enlace debe ser una URL válida de Google Drive / Docs.", "error");
        }
        const tplCheck = this.isTemplateDriveUrl ? this.isTemplateDriveUrl(url) : { isTemplate: false };
        if (tplCheck.isTemplate) {
            if (this.highlightInvalidField) this.highlightInvalidField(url, inputEl);
            return this.notify(`⚠️ ${tplCheck.reason}`, "error");
        }
        if (permCheckEl && !permCheckEl.checked) {
            return this.notify("Marca la casilla confirmando que el enlace tiene permisos de lectura en Google Drive.", "warning");
        }
        const co = state.data.companies[state.user.coId];
        if (!co) return;

        const prevDocObj = co.deliverables?.[docKey];
        const prevRetId = String(prevDocObj?.returnReasonId || '').toUpperCase();
        const prevDocUrl = String(prevDocObj?.driveUrl || '').trim();
        if ((prevDocObj?.status === 'CEO_REVISION' || prevDocObj?.status === 'DEVUELTO_A_TECNICO') && (prevRetId === 'ENLACE_INVALIDO' || prevRetId === 'PLANTILLA_INCORRECTA') && prevDocUrl && url === prevDocUrl) {
            if (this.highlightInvalidField) this.highlightInvalidField('', inputEl);
            return this.notify("Este entregable fue devuelto por enlace o plantilla incorrecta. Pega un enlace corregido diferente antes de reenviar.", "error");
        }

        const def = (typeof DELIVERABLES_DEF !== 'undefined' ? DELIVERABLES_DEF : []).find(d => d.key === docKey);
        if (!def) return;

        const effectiveRole = this.getEffectiveRole(co);
        const isDeptMatch = (effectiveRole === def.role)
            || (def.role === 'OPERACIONES_IA' && effectiveRole === 'OPERACIONES')
            || (docKey === 'hoja_taller_fyq' && (effectiveRole === 'OPERACIONES_IA' || effectiveRole === 'OPERACIONES' || effectiveRole === 'TECNICO'));
        if (!state.user.admin && !isDeptMatch) {
            return this.notify(`Solo el departamento responsable (${(def.role || '').replace('_', ' ')}) puede subir este entregable. El CEO debe esperar a recibirlo para visarlo.`, "warning");
        }
        if (!state.user.admin && docKey !== 'hoja_taller_fyq' && this.isDeliverableLocked(docKey, co)) {
            return this.notify("Este entregable se encuentra bloqueado hasta su fecha de apertura oficial.", "warning");
        }
        const curDocCheck = co.deliverables?.[docKey];
        const curDocStUpper = String(curDocCheck?.status || '').toUpperCase();
        if (!state.user.admin && docKey === 'hoja_taller_fyq' && curDocStUpper === 'SUBMITTED_TO_CEO') {
            return this.notify("La Hoja de Taller está en revisión del CEO y no puede modificarse ahora.", "warning");
        }
        if (!state.user.admin && docKey === 'hoja_taller_fyq' && ['DELIVERED_TO_TEACHER', 'REVIEWED', 'ACCEPTED', 'GRADED', 'APPROVED'].includes(curDocStUpper) && !curDocCheck?.returnByTeacher) {
            return this.notify("La Hoja de Taller ya está entregada al profesorado y no puede modificarse salvo subsanación docente.", "warning");
        }
        return this.runWithDriveAccessGate(url, inputEl, { label: def.shortName || def.name || 'este entregable', submitBtnId: 'btn-submit-role-deliverable' }, async () => {
        const submitBtn = document.getElementById('btn-submit-role-deliverable');
        if (submitBtn && submitBtn.disabled) return;
        const prevSubmitText = submitBtn ? submitBtn.innerText : '';
        if (submitBtn) {
            submitBtn.disabled = true;
            submitBtn.innerText = '⏳ Enviando...';
        }
        try {

        // Si es Hoja de Taller (DOC_10)
        if (docKey === 'hoja_taller_fyq') {
            if (effectiveRole === 'TECNICO' && typeof state.sendHojaTallerToWorkshop === 'function') {
                const ok = await state.sendHojaTallerToWorkshop(url);
                if (ok) ui.closeModal();
                return;
            }
            if ((effectiveRole === 'OPERACIONES_IA' || effectiveRole === 'OPERACIONES') && !state.user.admin) {
                const isHojaLocked = this.isDeliverableLocked('hoja_taller_fyq', co);
                if (isHojaLocked) {
                    if (typeof this.opsValidateHojaTaller === 'function') {
                        await this.opsValidateHojaTaller();
                        this.closeModal();
                    } else {
                        this.notify("🔒 La elevación oficial al CEO se habilita en Fase III (15/02/2027). Usa el panel de Taller en Recepción.", "warning");
                    }
                    return;
                }
                co.deliverables = co.deliverables || {};
                const prevOps = (co.deliverables.hoja_taller_fyq && typeof co.deliverables.hoja_taller_fyq === 'object') ? co.deliverables.hoja_taller_fyq : {};
                const prevHistOps = Array.isArray(prevOps.history) ? [...prevOps.history] : [];
                const nowOpsIso = new Date().toISOString();
                const opsAuthor = (state.user.role !== effectiveRole) ? `${state.user.role} (${effectiveRole})` : effectiveRole;
                prevHistOps.push({
                    id: 'HT-' + Date.now(),
                    iteration: prevHistOps.length + 1,
                    action: 'ELEVADO_A_CEO',
                    actor: opsAuthor,
                    date: new Date().toLocaleString(),
                    driveUrl: url,
                    summary: 'Validación física en Taller completada y elevada al CEO para su visado hacia FyQ.'
                });
                const newDocOps = {
                    ...prevOps,
                    driveUrl: url,
                    url: url,
                    status: 'SUBMITTED_TO_CEO',
                    history: prevHistOps,
                    updatedAt: nowOpsIso
                };
                if (prevOps.returnByTeacher || prevOps.wasTeacherReturned) {
                    newDocOps.wasTeacherReturned = true;
                    if (prevOps.returnByTeacherRole) newDocOps.returnByTeacherRole = prevOps.returnByTeacherRole;
                }
                delete newDocOps.returnByTeacher;
                delete newDocOps.returnReason;
                delete newDocOps.returnReasonId;
                delete newDocOps.returnDriveUrl;
                let opsRes = null;
                if (typeof state.executeAction === 'function') {
                    opsRes = await state.executeAction('SUBMIT_DELIVERABLE', {
                        key: 'hoja_taller_fyq',
                        driveUrl: url,
                        status: 'SUBMITTED_TO_CEO',
                        history: prevHistOps
                    });
                } else {
                    co.deliverables.hoja_taller_fyq = newDocOps;
                    co.updatedAt = Date.now();
                    state.save(state.user.coId);
                    opsRes = { ok: true };
                }
                if (!opsRes || !opsRes.ok) {
                    return this.notify(`❌ ${opsRes?.error || 'No se pudo elevar la Hoja de Taller al CEO.'}`, "error");
                }
                if (typeof ui.pushNotification === 'function') {
                    ui.pushNotification(state.user.coId, 'CEO', '🔧 Operaciones ha validado la Hoja de Taller (DOC_10) y la ha elevado para tu visado hacia FyQ.', 'info', { view: 'dashboard' });
                }
                this.closeModal();
                this.notify("✅ Hoja de Taller validada en Taller y elevada al CEO para su visado.", "success");
                this.render();
                return;
            }
            co.deliverables = co.deliverables || {};
            const prev = (co.deliverables.hoja_taller_fyq && typeof co.deliverables.hoja_taller_fyq === 'object') ? co.deliverables.hoja_taller_fyq : {};
            const prevHistory = Array.isArray(prev.history) ? [...prev.history] : [];
            const isAdminOverride = Boolean(state.user.admin);
            const nextStatus = isAdminOverride ? 'DELIVERED_TO_TEACHER' : 'EN_TALLER_OPERARIO';
            const newDoc = {
                ...prev,
                driveUrl: url,
                url: url,
                status: nextStatus,
                history: prevHistory,
                updatedAt: new Date().toISOString()
            };
            if (prev.returnByTeacher || prev.wasTeacherReturned) {
                newDoc.wasTeacherReturned = true;
                if (prev.returnByTeacherRole) newDoc.returnByTeacherRole = prev.returnByTeacherRole;
            }
            newDoc.returnReasonId = null;
            newDoc.returnReason = null;
            newDoc.returnDriveUrl = null;
            newDoc.returnByTeacher = null;
            if (typeof state._appendHojaHistoryEntry === 'function') {
                state._appendHojaHistoryEntry(newDoc, co, {
                    actor: this.getActorRoleLabel ? this.getActorRoleLabel(co) : effectiveRole,
                    action: prevHistory.length > 0 ? 'ACTUALIZACION_A_TALLER' : 'ENVIO_A_TALLER',
                    summary: 'Hoja de Taller registrada desde Mis Entregables y remitida a Taller.',
                    driveUrl: url
                });
            }
            let actionOkHoja = false;
            let errMsgHoja = '';
            try {
                if (typeof state.executeAction === 'function') {
                    const resH = await state.executeAction('SUBMIT_DELIVERABLE', {
                        key: 'hoja_taller_fyq',
                        driveUrl: url,
                        status: nextStatus,
                        history: newDoc.history
                    });
                    actionOkHoja = Boolean(resH && (resH.success || resH.ok));
                    if (!actionOkHoja) errMsgHoja = resH?.error || '';
                }
            } catch(e) { actionOkHoja = false; }
            if (!actionOkHoja) {
                return this.notify("❌ " + (errMsgHoja || "No se pudo remitir la Hoja de Taller en el servidor."), "error");
            }
            const coFreshHoja = state.data.companies?.[state.user.coId] || co;
            coFreshHoja.deliverables = coFreshHoja.deliverables || {};
            if (!coFreshHoja.deliverables.hoja_taller_fyq || !Array.isArray(coFreshHoja.deliverables.hoja_taller_fyq.history) || coFreshHoja.deliverables.hoja_taller_fyq.history.length === 0) {
                coFreshHoja.deliverables.hoja_taller_fyq = newDoc;
            }
            state.saveLocalOnly();
            ui.pushNotification(state.user.coId, 'OPERACIONES_IA', '⚙️ Hoja de Taller enviada al operario para comprobación de ensamble.', 'info', { view: 'cart' });
            ui.closeModal();
            this.notify("✅ Hoja de Taller remitida a taller para comprobación de ensamble.", "success");
            this.render();
            return;
        }

        // Entregable general: remite al CEO (o al Docente únicamente si quien lo envía es Coordinación/Admin o el propio CEO en entregas CEO)
        co.deliverables = co.deliverables || {};
        const prevDoc = (co.deliverables[docKey] && typeof co.deliverables[docKey] === 'object') ? co.deliverables[docKey] : {};
        const prevMs = state._parseSafeTs ? state._parseSafeTs(prevDoc.updatedAt) : (Date.parse(prevDoc.updatedAt) || 0);
        const monoIso = new Date(Math.max(Date.now(), prevMs + 1)).toISOString();
        const isCEO = Boolean(state.user.admin) || (effectiveRole === 'CEO' && def.role === 'CEO');
        const targetStatus = isCEO ? 'DELIVERED_TO_TEACHER' : 'SUBMITTED_TO_CEO';
        const cameFromTeacher = Boolean(prevDoc.returnByTeacher || prevDoc.wasTeacherReturned);
        const newDoc = {
            driveUrl: url,
            url: url,
            status: targetStatus,
            submittedBy: (effectiveRole !== state.user.role) ? `${state.user.role} (${effectiveRole})` : state.user.role,
            returnCount: Number(prevDoc.returnCount) || 0,
            updatedAt: monoIso
        };
        if (prevDoc.firstDeliveredAt) {
            newDoc.firstDeliveredAt = prevDoc.firstDeliveredAt;
        } else if (targetStatus === 'DELIVERED_TO_TEACHER') {
            newDoc.firstDeliveredAt = monoIso;
        }
        if (targetStatus === 'DELIVERED_TO_TEACHER' && cameFromTeacher) {
            newDoc.resubmittedAfterTeacherReturn = true;
            newDoc.resubmittedAt = monoIso;
        } else if (targetStatus === 'SUBMITTED_TO_CEO' && cameFromTeacher) {
            newDoc.wasTeacherReturned = true;
            if (prevDoc.returnByTeacherRole) newDoc.returnByTeacherRole = prevDoc.returnByTeacherRole;
        }
        let actionOk = false;
        let errMsg = '';
        try {
            if (typeof state.executeAction === 'function') {
                const resSub = await state.executeAction('SUBMIT_DELIVERABLE', {
                    key: docKey,
                    driveUrl: url,
                    status: targetStatus,
                    ...(cameFromTeacher && targetStatus === 'SUBMITTED_TO_CEO' ? { wasTeacherReturned: true, returnByTeacherRole: prevDoc.returnByTeacherRole || '' } : {}),
                    ...(cameFromTeacher && targetStatus === 'DELIVERED_TO_TEACHER' ? { resubmittedAfterTeacherReturn: true } : {})
                });
                actionOk = Boolean(resSub && (resSub.success || resSub.ok));
                if (!actionOk) errMsg = resSub?.error || '';
            }
        } catch(e) {}
        if (!actionOk) {
            return this.notify("❌ " + (errMsg || "No se pudo guardar el entregable en el servidor. Comprueba tu conexión."), "error");
        }

        const coFresh = state.data.companies?.[state.user.coId] || co;
        coFresh.deliverables = coFresh.deliverables || {};
        coFresh.deliverables[docKey] = newDoc;
        if (typeof state.syncCompanyLenDeliverables === 'function') {
            state.syncCompanyLenDeliverables(coFresh, state.user.coId);
        }
        state.saveLocalOnly();

        if (!isCEO) {
            const senderLabel = (effectiveRole !== state.user.role) ? `${state.user.role} (${effectiveRole})` : state.user.role;
            ui.pushNotification(state.user.coId, 'CEO', `📤 "${def?.shortName || def?.name || docKey}" remitido por ${senderLabel} para visado.`, 'info', { view: 'role_deliverables', section: 'deliverables', docKey });
        }

        ui.closeModal();
        this.notify(isCEO ? "✅ Entregable visado y remitido al Claustro Docente." : "✅ Entregable transmitido al CEO para su visado formal.", "success");
        this.render();
        } finally {
            if (submitBtn) {
                submitBtn.disabled = false;
                submitBtn.innerText = prevSubmitText || 'Enviar';
            }
        }
        });
    },

    async approveSpecialItemByCEO(reqId, skipReadCheck = false) {
        if (!state.user || this.getEffectiveRole() !== 'CEO') return;
        const coId = state.user.coId;
        let co = state.data.companies[coId];
        if (!co || !co.specialItemRequests) return;
        if (this.isCompanyBankrupt && this.isCompanyBankrupt(co)) {
            return this.notifyBankruptcyLock();
        }

        const req = co.specialItemRequests.find(r => r.id === reqId);
        if (!req) return this.notify("Solicitud de material I+D no localizada.", "error");
        if (req.status !== 'PENDIENTE_CEO') return this.notify("Esta solicitud ya ha sido tramitada.", "info");
        if (!skipReadCheck && typeof this.confirmDocOpenedBeforeAction === 'function') {
            return this.confirmDocOpenedBeforeAction(req.driveUrl, () => this.approveSpecialItemByCEO(reqId, true), 'Sí, Aprobar y Elevar');
        }
        if (this.acquireActionLock && !this.acquireActionLock('ceo-special-' + reqId, 1500)) return;

        const prevReqSnap = { ...req };
        req.status = 'PENDIENTE_COORDINACION';
        req.approvedByCEO = true;
        req.approvedAt = Date.now();
        req.updatedAt = Date.now();

        state.data.pendingCustom = state.data.pendingCustom || [];
        const existingIdx = state.data.pendingCustom.findIndex(p => p.id === req.id);
        const prevCustomSnap = existingIdx >= 0 ? { ...state.data.pendingCustom[existingIdx] } : null;
        const customObj = {
            id: req.id,
            company: coId,
            name: req.name,
            driveUrl: req.driveUrl,
            date: req.date || new Date().toLocaleDateString(),
            status: 'PENDIENTE_COORDINACION',
            approvedByCEO: true,
            approvedAt: Date.now()
        };
        if (existingIdx >= 0) {
            state.data.pendingCustom[existingIdx] = customObj;
        } else {
            state.data.pendingCustom.push(customObj);
        }

        co.updatedAt = Date.now();
        state.save(coId);
        const synced = (typeof state.pushToCloud === 'function') ? await state.pushToCloud(false) : true;
        if (synced === false) {
            const coFresh = state.data.companies?.[coId];
            const reqFresh = coFresh?.specialItemRequests?.find(r => r.id === reqId);
            if (reqFresh) Object.assign(reqFresh, prevReqSnap);
            const curCustIdx = (state.data.pendingCustom || []).findIndex(p => p.id === req.id);
            if (prevCustomSnap && curCustIdx >= 0) state.data.pendingCustom[curCustIdx] = prevCustomSnap;
            else if (prevCustomSnap && curCustIdx < 0) state.data.pendingCustom.push(prevCustomSnap);
            else if (!prevCustomSnap && curCustIdx >= 0) state.data.pendingCustom = state.data.pendingCustom.filter(p => p.id !== req.id);
            if (typeof state._markUnsyncedDirty === 'function') state._markUnsyncedDirty(false);
            state.saveLocalOnly();
            this.render();
            return this.notify("❌ No se pudo sincronizar la aprobación con el servidor.", "error");
        }

        ui.pushNotification(coId, 'TECNICO', `✓ Tu solicitud de material I+D ha sido visada por el CEO y elevada a Coordinación Docente.`, 'success', { view: 'market', marketTab: 'SPECIAL', anchorId: 'tech-special-items-panel' });

        this.notify("✅ Solicitud de material I+D visada y elevada a Coordinación Docente con notificación de aviso.", "success");
        this.render();
    },

    modalRejectSpecialItemByCEO(reqId) {
        if (!state.user || this.getEffectiveRole() !== 'CEO') return;
        const reasons = [
            "Presupuesto de tesorería insuficiente para este componente",
            "La memoria técnica de I+D requiere mayor concreción de planos y tolerancias",
            "Componente redundante con materiales ya disponibles en SUPER-MARSKET",
            "Incompatible con las directrices y normas de seguridad aeroespacial AEE",
            "Revisar permisos de lectura compartidos en Google Drive"
        ];
        const reasonOptions = reasons.map(r => `<option value="${this.escapeHTML(r)}">${this.escapeHTML(r)}</option>`).join('');

        const html = `
            <div class="space-y-4 font-mono text-xs">
                <div class="p-3 bg-red-950/40 border border-red-500/50 text-slate-200">
                    <p class="text-red-400 font-bold uppercase mb-1">↩ Devolución a I+D (Zero-Text):</p>
                    <p class="font-sans text-[11px]">Selecciona el motivo tipificado para devolver la solicitud de material fuera de catálogo al Dpto. Técnico.</p>
                </div>
                <div>
                    <label for="reject-special-item-reason" class="text-mars-yellow uppercase font-bold block mb-1">Motivo Tipificado de Devolución</label>
                    <select id="reject-special-item-reason" class="w-full min-h-[44px] bg-slate-900 border border-slate-700 p-2.5 text-base sm:text-xs text-white uppercase outline-none focus:border-red-400">
                        ${reasonOptions}
                    </select>
                </div>
            </div>
        `;
        const actions = `<button type="button" onclick="ui.rejectSpecialItemByCEO('${this.escapeJsArg(reqId)}')" class="min-h-[44px] bg-red-600 text-white px-5 py-2.5 text-xs font-black uppercase hover:bg-white hover:text-red-600 transition-all">[ ↩ Devolver a Técnico ]</button>`;
        this.showModal("Devolver Solicitud de Material I+D", html, actions);
    },

    async rejectSpecialItemByCEO(reqId) {
        if (!state.user || this.getEffectiveRole() !== 'CEO') return;
        const elReason = document.getElementById('reject-special-item-reason');
        if (!elReason) return;
        const reason = this.cleanInput(elReason.value).trim();

        const coId = state.user.coId;
        let co = state.data.companies[coId];
        if (!co || !co.specialItemRequests) return;

        const req = co.specialItemRequests.find(r => r.id === reqId);
        if (!req) return;
        if (this.acquireActionLock && !this.acquireActionLock('ceo-reject-special-' + reqId, 1500)) return;

        const prevSnap = { ...req };
        req.status = 'DEVUELTO_CEO';
        req.returnReason = reason;
        req.rejectedAt = Date.now();
        req.updatedAt = Date.now();

        co.updatedAt = Date.now();
        state.save(coId);
        const synced = (typeof state.pushToCloud === 'function') ? await state.pushToCloud(false) : true;
        if (synced === false) {
            const coFresh = state.data.companies?.[coId];
            const reqFresh = coFresh?.specialItemRequests?.find(r => r.id === reqId);
            if (reqFresh) Object.assign(reqFresh, prevSnap);
            if (typeof state._markUnsyncedDirty === 'function') state._markUnsyncedDirty(false);
            state.saveLocalOnly();
            this.render();
            return this.notify("❌ No se pudo guardar la devolución en el servidor.", "error");
        }

        ui.pushNotification(coId, 'TECNICO', `↩ Solicitud de material I+D devuelta por el CEO: "${reason}".`, 'warning', { view: 'market', marketTab: 'SPECIAL', anchorId: 'tech-special-items-panel' });
        this.closeModal();
        this.notify("Solicitud de material devuelta al Dpto. Técnico.", "info");
        this.render();
    },

    modalLaunchLicense() {
        if (!state.user || this.getEffectiveRole() !== 'CEO') return;
        const co = state.data.companies[state.user.coId];
        if (!co) return;

        if (!this.isLaunchLicenseUnlocked(co)) {
            const hasPrelim = typeof state.hasPreliminaryDelivered === 'function' ? state.hasPreliminaryDelivered(co) : Boolean(co.deliverables?.preliminaryReport?.status === 'DELIVERED_TO_TEACHER');
            const msg = !hasPrelim
                ? "⛔ Trámite bloqueado: Se requiere haber entregado formalmente el Informe Técnico Preliminar (DOC FYQ) al Claustro Docente antes de tramitar la Licencia AESA."
                : "⛔ Trámite bloqueado: Falta la primera compra de materiales (aprobada por Finanzas y comprada por Operaciones) antes de tramitar la Licencia AESA.";
            return this.notify(msg, "error");
        }

        const initFee = (typeof LAUNCH_LICENSE_FEE !== 'undefined') ? LAUNCH_LICENSE_FEE : 50;
        const resubFee = (typeof LAUNCH_LICENSE_RESUBMISSION_FEE !== 'undefined') ? LAUNCH_LICENSE_RESUBMISSION_FEE : 10;
        const isResubmission = Boolean(co.launchLicense && co.launchLicense.status === 'DENEGADA' && Number(co.launchLicense.feePaid || 0) >= initFee);
        const feeToPay = isResubmission ? resubFee : initFee;
        const hasReportUrl = Boolean(isResubmission && co.launchLicense?.rejectReportUrl && typeof GOOGLE_DRIVE_REGEX !== 'undefined' && GOOGLE_DRIVE_REGEX.test(co.launchLicense.rejectReportUrl));
        const existingReason = (isResubmission && (co.launchLicense.rejectReason || hasReportUrl))
            ? `<div class="p-3 bg-red-950/40 border border-red-500/50 text-red-200 text-xs space-y-2">
                   <div>
                       <strong class="uppercase text-red-400 block mb-0.5">❌ Motivo de Denegación Previa:</strong>
                       <span>"${this.escapeHTML(co.launchLicense.rejectReason || 'Requiere subsanación técnica.')}"</span>
                   </div>
                   ${(() => { const safeRejUrl = hasReportUrl ? this.sanitizeDriveUrl(co.launchLicense.rejectReportUrl) : ''; return safeRejUrl ? `
                       <a href="${safeRejUrl}" target="_blank" rel="noopener noreferrer" class="min-h-[44px] inline-flex items-center gap-1.5 px-3 py-1.5 text-xs bg-red-900/50 text-red-100 border border-red-400/60 rounded font-mono hover:bg-red-800/70 transition-colors">
                           <span>📄 Ver Informe de No Admisión Docente ↗</span>
                       </a>
                   ` : ''; })()}
               </div>`
            : '';

        const curLicStatusModal = String(co.launchLicense?.status || '').toUpperCase();
        if (['APROBADA', 'APROBADO', 'APROBADA_DOCENTE'].includes(curLicStatusModal)) {
            return this.notify("La Licencia de Lanzamiento AESA ya está aprobada y no requiere volver a tramitarse.", "info");
        }
        const rawBalAesa = Number(co.balance || 0);
        const curBalAesa = typeof state.getFreeVirtualBalance === 'function' ? state.getFreeVirtualBalance(co) : rawBalAesa;
        const committedAesa = Math.max(0, Math.round((rawBalAesa - curBalAesa) * 100) / 100);
        const balAfterAesa = curBalAesa - feeToPay;
        const lowBalAesaBanner = curBalAesa < feeToPay
            ? `<div class="p-3 bg-red-950/70 border border-red-500 text-red-200 text-xs font-sans rounded">⚠️ <strong>Saldo libre insuficiente:</strong> Tienes <strong>${curBalAesa.toFixed(2)} €v libres</strong>${committedAesa > 0 ? ` (${rawBalAesa.toFixed(2)} €v en caja − ${committedAesa.toFixed(2)} €v comprometidos en pedidos B2C)` : ''} y la tasa cuesta <strong>${feeToPay.toFixed(2)} €v</strong> (faltan ${(feeToPay - curBalAesa).toFixed(2)} €v). Consigue ingresos en Contratos, Patrocinios o B2B antes de tramitar.</div>`
            : '';

        const html = `
            <div class="space-y-4 font-mono text-xs">
                ${lowBalAesaBanner}
                <div class="p-3 bg-mars-yellow/10 border border-mars-yellow text-slate-200 space-y-1">
                    <p class="text-mars-yellow font-bold uppercase flex items-center gap-1.5">
                        <span>🚀 Permiso de Lanzamiento AESA</span>
                    </p>
                    <p class="font-sans text-xs leading-relaxed">
                        Para abrir el Banco de Pruebas en Fase II, el CEO debe presentar y firmar la solicitud oficial ante Coordinación Docente ${isResubmission ? `(tasa de subsanación: <strong>${resubFee} €v</strong>).` : `(tasa administrativa: <strong>${initFee} €v</strong>).`}
                    </p>
                </div>
                ${existingReason}
                <div class="mb-2">
                    ${this.renderDocTemplateBtn('DOC_14_LICENCIA_AESA', '📄 Ver Plantilla Licencia AESA')}
                </div>
                <div>
                    <label for="launch-license-drive-url" class="text-mars-cyan uppercase font-bold block mb-1">
                        Enlace a Solicitud Formal AESA en Google Drive / Docs (URL)
                    </label>
                    ${(() => {
                        const dt = this.renderDriveTestBtnHtml ? this.renderDriveTestBtnHtml('launch-license-drive-url', 'launch-license-perm-check') : { btn: '', checkbox: '' };
                        return `
                        <div class="flex flex-col sm:flex-row gap-2">
                            <input type="url" id="launch-license-drive-url" value="${isResubmission && co.launchLicense?.driveUrl ? this.escapeHTML(co.launchLicense.driveUrl) : ''}" placeholder="https://docs.google.com/document/d/... o https://drive.google.com/..." onfocus="this.scrollIntoView({ behavior: 'smooth', block: 'center' })" class="flex-1 min-h-[44px] bg-slate-900 border border-mars-cyan p-2.5 text-base sm:text-xs text-white outline-none focus:border-white font-mono" required>
                            ${dt.btn || ''}
                        </div>
                        <div class="mt-2">${dt.checkbox || ''}</div>`;
                    })()}
                </div>
                <div class="p-3 bg-black/60 border border-slate-800 space-y-2">
                    <label class="mars-checkbox-label flex items-start gap-2.5 cursor-pointer text-slate-200 text-xs font-sans min-h-[44px]">
                        <input type="checkbox" id="launch-license-sign-check" class="mars-touch-input">
                        <span class="mars-checkbox-visual mt-0.5"></span>
                        <span>Confirmo como CEO que he revisado el documento del equipo en Drive y cumple las normas de seguridad del banco de pruebas.</span>
                    </label>
                </div>
                <div class="p-2.5 bg-black/60 border border-slate-800 space-y-1 text-xs">
                    <div class="flex justify-between items-center">
                        <span class="text-slate-300">${isResubmission ? 'Tasa de Subsanación AESA:' : 'Tasa Administrativa AESA:'}</span>
                        <span class="text-mars-yellow font-bold font-orbitron tabular-nums">-${feeToPay.toFixed(2)} €v</span>
                    </div>
                    <div class="flex justify-between items-center border-t border-slate-800 pt-1 font-mono">
                        <span class="text-slate-400">Saldo libre (${curBalAesa.toFixed(2)} €v) ➔ Tras pagar:</span>
                        <span class="${balAfterAesa <= 0 ? 'text-red-300 font-bold' : 'text-mars-green font-bold'} tabular-nums">${balAfterAesa.toFixed(2)} €v</span>
                    </div>
                </div>
            </div>
        `;
        const actions = `<button type="button" id="btn-submit-launch-license" ${curBalAesa < feeToPay ? 'disabled' : ''} onclick="ui.submitLaunchLicense()" class="min-h-[44px] ${curBalAesa < feeToPay ? 'bg-slate-800 text-slate-400 cursor-not-allowed' : 'bg-mars-yellow text-black hover:bg-white'} px-6 py-2.5 text-xs font-black uppercase tracking-wider transition-all shadow-[0_0_10px_rgba(255,204,0,0.3)]">${curBalAesa < feeToPay ? `🔒 Saldo insuficiente (Faltan ${(feeToPay - curBalAesa).toFixed(2)} €v)` : (isResubmission ? `[ 🔄 Firmar y Reenviar Subsanación (-${feeToPay} €v) ]` : `[ ✍️ Firmar y Tramitar Licencia (-${feeToPay} €v) ]`)}</button>`;
        this.showModal("Tramitación de Licencia de Lanzamiento AESA", html, actions);
    },

    async submitLaunchLicense() {
        if (!state.user || this.getEffectiveRole() !== 'CEO') return;
        const elUrl = document.getElementById('launch-license-drive-url');
        const elCheck = document.getElementById('launch-license-sign-check');
        if (!elUrl || !elCheck) return;
        const urlCheck = this.validateStudentDriveUrl(elUrl.value, elUrl, { required: true, label: 'la Solicitud AESA' });
        if (!urlCheck.valid) return;
        const driveUrl = urlCheck.url;
        if (this.requireDrivePermCheck && !this.requireDrivePermCheck('launch-license-perm-check')) return;
        if (!elCheck.checked) {
            return this.notify("Debes marcar la casilla de certificación y firma digital del CEO.", "warning");
        }

        const coId = state.user.coId;
        let co = state.data.companies[coId];
        if (!co) return;
        if (co.launchLicense && co.launchLicense.status === 'PENDIENTE_DOCENTE') {
            return this.notify("La Licencia AESA ya se encuentra enviada y pendiente de resolución docente.", "info");
        }
        if (co.launchLicense && ['APROBADA', 'APROBADO', 'APROBADA_DOCENTE'].includes(String(co.launchLicense.status || '').toUpperCase())) {
            return this.notify("La Licencia de Lanzamiento AESA ya está aprobada y no requiere volver a abonarse.", "info");
        }
        if (!this.isLaunchLicenseUnlocked(co)) {
            const hasPrelim = typeof state.hasPreliminaryDelivered === 'function' ? state.hasPreliminaryDelivered(co) : Boolean(co.deliverables?.preliminaryReport?.status === 'DELIVERED_TO_TEACHER');
            const msg = !hasPrelim
                ? "⛔ Trámite bloqueado: Se requiere haber entregado formalmente el Informe Técnico Preliminar (DOC FYQ) al Claustro Docente antes de tramitar la Licencia AESA."
                : "⛔ Trámite bloqueado: Falta la primera compra de materiales (aprobada por Finanzas y comprada por Operaciones) antes de tramitar la Licencia AESA.";
            return this.notify(msg, "error");
        }

        const initFee = (typeof LAUNCH_LICENSE_FEE !== 'undefined') ? LAUNCH_LICENSE_FEE : 50;
        const resubFee = (typeof LAUNCH_LICENSE_RESUBMISSION_FEE !== 'undefined') ? LAUNCH_LICENSE_RESUBMISSION_FEE : 10;
        const isResubmission = Boolean(co.launchLicense && co.launchLicense.status === 'DENEGADA' && Number(co.launchLicense.feePaid || 0) >= initFee);
        const feeToPay = isResubmission ? resubFee : initFee;

        if (feeToPay > 0 && this.isCompanyBankrupt && this.isCompanyBankrupt(co)) {
            return this.notifyBankruptcyLock();
        }
        const freeBalAesa = typeof state.getFreeVirtualBalance === 'function' ? state.getFreeVirtualBalance(co) : Number(co.balance || 0);
        if (feeToPay > 0 && (Number(co.balance || 0) < feeToPay || freeBalAesa < feeToPay)) {
            return this.notify(`Saldo libre insuficiente (${freeBalAesa.toFixed(2)} €v libres): se requieren ${feeToPay} €v de tesorería para la ${isResubmission ? 'tasa de subsanación' : 'tasa administrativa'} de la licencia AESA.`, "error");
        }

        return this.runWithDriveAccessGate(driveUrl, elUrl, { label: 'la Solicitud AESA', submitBtnId: 'btn-submit-launch-license' }, async () => {
            if (this.acquireActionLock && !this.acquireActionLock('submit-aesa-' + coId, 2000)) return;
            const res = await state.executeAction('REQUEST_LAUNCH_LICENSE', {
                coId,
                driveUrl
            });
            if (res && res.ok) {
                this.closeModal();
                this.notify(isResubmission ? `✅ Subsanación de Licencia AESA reenviada al claustro (-${feeToPay} €v).` : `✅ Licencia AESA tramitada exitosamente. Tasa de ${feeToPay} €v abonada y remitida al claustro para su validación.`, "success");
                this.updateHUD();
                this.render();
            } else {
                this.notify(`❌ ${res?.error || 'No se pudo tramitar la Licencia AESA en el servidor.'}`, "error");
            }
        });
    },

    modalPublishPressRelease(phaseKey) {
        if (!state.user || this.getEffectiveRole() !== 'CEO') return;
        const co = state.data.companies[state.user.coId];
        if (!co) return;

        if (String(phaseKey) === 'II') {
            if (co.deliverables?.lenAd?.returnByTeacher) {
                return this.modalCeoResubmitDeliverable('lenAd');
            }
            this.notify("ℹ️ El Anuncio publicitario (Fase II) lo elabora Marketing desde Entregables y tú lo visas en tu Bandeja.", "info");
            this.navigate('role_deliverables');
            return;
        }

        const meta = this.getLenPublicationMeta ? this.getLenPublicationMeta(phaseKey) : { phase: phaseKey, shortName: 'Nota de prensa', definite: 'la Nota de prensa', docKey: phaseKey === 'I' ? 'DOC_15_NOTA_PRENSA' : null };
        if (!this.isPressReleaseUnlocked(phaseKey, co)) {
            const prPhases = typeof PRESS_RELEASE_PHASES !== 'undefined' ? PRESS_RELEASE_PHASES : [];
            const phaseDef = prPhases.find(p => p.phase === phaseKey);
            return this.notify(`🔒 ${meta.shortName} de Fase ${phaseKey} permanece bloqueado/a hasta su fecha de apertura (${phaseDef?.phaseCutoffLabel || ''}).`, "warning");
        }

        const prPhases = typeof PRESS_RELEASE_PHASES !== 'undefined' ? PRESS_RELEASE_PHASES : [
            { phase: 'I', deliverableKey: 'lenPressRelease', title: 'Nota de prensa — Cierre Fase I', deadlineLabel: '22/12/2026', requiredContent: 'Presentación del concepto de cohete, capital obtenido por patrocinio y objetivos corporativos.', docKey: 'DOC_15_NOTA_PRENSA' },
            { phase: 'III', deliverableKey: 'lenReportage', title: 'Reportaje — Cierre Fase III', deadlineLabel: '31/03/2027', requiredContent: 'Conclusiones de taller, dificultades de montaje superadas y preparación para el Pitch final.', docKey: null },
            { phase: 'IV', deliverableKey: 'lenNews', title: 'Noticia — Cierre Fase IV', deadlineLabel: '30/04/2027', requiredContent: 'Validación científica final, rendimiento de propelentes y propuesta de valor para el Gran Concurso Aeroespacial.', docKey: null }
        ];
        const phaseDef = prPhases.find(p => p.phase === phaseKey) || prPhases[0];
        const lenPrMap = { I: 'lenPressRelease', III: 'lenReportage', IV: 'lenNews' };
        const mappedDocKey = phaseDef.deliverableKey || lenPrMap[phaseKey];
        const existingPr = co.pressReleases?.[phaseKey] || null;
        const existingDeliv = mappedDocKey ? co.deliverables?.[mappedDocKey] : null;
        const prefillUrl = existingPr?.driveUrl || existingDeliv?.driveUrl || '';
        const returnReason = existingDeliv?.returnReason || existingPr?.returnReason || '';
        const returnDriveUrl = existingDeliv?.returnDriveUrl || existingPr?.returnDriveUrl || '';
        const isReturnedPr = Boolean(existingPr?.status === 'RETURNED' || existingDeliv?.returnByTeacher);

        const schedGuideUrl = String(state.data?.config?.deliverableSchedule?.[mappedDocKey]?.guideDocUrl || '').trim();
        const defGuideObj = (typeof DELIVERABLES_DEF !== 'undefined' && Array.isArray(DELIVERABLES_DEF)) ? DELIVERABLES_DEF.find(d => d && d.key === mappedDocKey) : null;
        const fallbackGuideUrl = String(defGuideObj?.defaultGuideDocUrl || '').trim();
        const rawTemplateUrl = schedGuideUrl || fallbackGuideUrl;
        const safeTemplateUrl = rawTemplateUrl ? (this.sanitizeDriveUrl ? this.sanitizeDriveUrl(rawTemplateUrl) : encodeURI(rawTemplateUrl).replace(/"/g, '&quot;')) : '';
        const templateBlockHtml = meta.docKey === 'DOC_15_NOTA_PRENSA'
            ? this.renderDocTemplateBtn('DOC_15_NOTA_PRENSA', '📄 Plantilla de Nota de prensa')
            : (safeTemplateUrl
                ? `<div class="flex flex-wrap gap-2">
                        <a href="${safeTemplateUrl}" target="_blank" rel="noopener noreferrer" class="min-h-[44px] inline-flex items-center gap-1.5 px-3 py-2 bg-slate-900 border border-mars-cyan/60 text-mars-cyan hover:bg-mars-cyan hover:text-black rounded font-bold text-xs transition-colors">📄 Plantilla de ${this.escapeHTML(meta.shortName)} ↗</a>
                   </div>`
                : `<p class="text-[11px] text-slate-300 font-sans leading-relaxed">Coordinación subirá la plantilla oficial de este entregable cuando corresponda. Mientras tanto, puedes redactarlo en un Google Doc propio y compartirlo con permiso de lectura.</p>`);

        const dtPr = this.renderDriveTestBtnHtml ? this.renderDriveTestBtnHtml('press-release-drive-url', 'press-release-share-ok') : { btn: '', checkbox: '' };
        const html = `
            <div class="space-y-4 font-sans text-xs">
                ${isReturnedPr ? `
                <div class="p-3 bg-red-950/50 border border-red-500 text-red-200 rounded space-y-1.5">
                    <span class="font-bold uppercase text-red-300 block">⚠️ Subsanación solicitada por el profesorado:</span>
                    <p class="font-sans text-[11px]">${this.escapeHTML(returnReason || 'Revisa el documento y los permisos antes de reenviar.')}</p>
                    ${(() => {
                        const safeRetUrl = returnDriveUrl ? (this.sanitizeDriveUrl ? this.sanitizeDriveUrl(returnDriveUrl) : encodeURI(returnDriveUrl).replace(/"/g, '&quot;')) : '';
                        return safeRetUrl ? `<a href="${safeRetUrl}" target="_blank" rel="noopener noreferrer" class="min-h-[44px] inline-flex items-center px-3 py-1.5 bg-red-900/60 border border-amber-400/60 rounded text-xs text-amber-300 hover:bg-amber-400 hover:text-black font-mono font-bold transition-colors">Ver notas del docente ↗</a>` : '';
                    })()}
                </div>` : ''}
                <div class="p-3 bg-cyan-950/40 border border-cyan-500/40 text-slate-200 space-y-1 rounded">
                    <p class="text-cyan-400 font-bold uppercase">${this.escapeHTML(phaseDef.title)}</p>
                    <p class="font-sans text-[11px] leading-relaxed">
                        Fecha límite: <strong>${this.escapeHTML(phaseDef.deadlineLabel)}</strong>. Resume los avances de todas las áreas antes de publicarla en «Órbita.».
                    </p>
                </div>
                <div class="p-3 bg-black/60 border border-slate-800 text-slate-300 space-y-1 rounded">
                    <span class="text-mars-yellow font-bold uppercase text-[11px] block">Estructura obligatoria:</span>
                    <p class="font-sans text-[11px]">${this.escapeHTML(phaseDef.requiredContent)}</p>
                </div>
                <div class="p-3 bg-slate-950 border border-slate-800 rounded space-y-2">
                    <span class="text-xs text-mars-cyan font-bold uppercase block">1. Haz tu copia en Drive</span>
                    ${templateBlockHtml}
                </div>
                <div class="p-3 bg-slate-950 border border-slate-800 rounded space-y-2">
                    <label for="press-release-drive-url" class="text-xs text-mars-cyan uppercase font-bold block">
                        2. Pega el enlace <span class="text-slate-400 font-normal normal-case">(no /copy)</span>
                    </label>
                    <div class="flex flex-col sm:flex-row gap-2">
                        <input type="url" id="press-release-drive-url" value="${this.escapeAttr(prefillUrl)}" placeholder="https://docs.google.com/document/d/... o https://drive.google.com/..." onfocus="this.scrollIntoView({ behavior: 'smooth', block: 'center' })" class="flex-1 min-h-[44px] bg-slate-900 border border-mars-cyan p-2.5 text-base sm:text-xs text-white outline-none focus:border-white font-mono" required>
                        ${dtPr.btn || ''}
                    </div>
                </div>
                <div class="p-3 bg-amber-950/35 border-2 border-amber-400/70 rounded space-y-2">
                    <span class="text-amber-300 uppercase font-bold block text-xs">3. Comprueba permisos y envía</span>
                    <p class="text-[11px] text-amber-100 font-sans leading-snug">En Google Drive pulsa <strong>Compartir</strong> ➔ Acceso general ➔ <strong>«Fomento centros de enseñanza (Lector)»</strong>.</p>
                    <label class="mars-checkbox-label text-xs text-white font-bold cursor-pointer bg-black/50 border border-amber-500/40 px-2.5 py-2 rounded w-full min-h-[44px]">
                        <input type="checkbox" id="press-release-share-ok" class="mars-touch-input">
                        <span class="mars-checkbox-visual"></span>
                        <span class="text-xs font-sans">Confirmo el acceso «Fomento centros de enseñanza (Lector)»</span>
                    </label>
                </div>
            </div>
        `;
        const actions = `<button type="button" id="btn-submit-press-release" onclick="ui.submitPressRelease('${this.escapeJsArg(phaseDef.phase)}')" class="min-h-[44px] bg-mars-cyan text-black px-6 py-2.5 text-xs font-black uppercase tracking-wider hover:bg-white transition-all shadow-[0_0_10px_rgba(0,255,204,0.3)]">📰 Enviar a Redacción de Órbita.</button>`;
        this.showModal(`Enviar ${meta.shortName} (Fase ${phaseDef.phase})`, html, actions);
    },

    openMyStartupArticleInOrbita(phaseHint = '') {
        const myCoId = String(state.user?.coId || '').trim();
        const newsList = Array.isArray(state.data?.news) ? state.data.news : [];
        const matching = newsList.filter(n =>
            n &&
            String(n.status || 'PUBLISHED').toUpperCase() === 'PUBLISHED' &&
            myCoId &&
            String(n.companyId || n.coId || '').trim() === myCoId
        );
        matching.sort((a, b) => (Number(b.timestamp || b.updatedAt || 0) - Number(a.timestamp || a.updatedAt || 0)));
        const exactPhase = phaseHint ? matching.find(n => String(n.doc15Phase || '') === String(phaseHint)) : null;
        const targetArticle = exactPhase || matching[0] || null;
        this.newsSectionTab = 'marsket';
        this.navigate('news');
        if (targetArticle && targetArticle.id && typeof this.openSavedArticleFullReader === 'function') {
            setTimeout(() => {
                if (typeof this.openSavedArticleFullReader === 'function') {
                    this.openSavedArticleFullReader(targetArticle.id);
                }
            }, 30);
        } else if (!targetArticle && typeof this.notify === 'function') {
            this.notify("Mostrando la sección MARS-KET 2.0 de Órbita. (tu artículo aparecerá aquí en cuanto Redacción lo publique).", "info");
        }
        return targetArticle ? targetArticle.id : null;
    },

    async submitPressRelease(phaseKey, skipConfirm = false) {
        if (!state.user || this.getEffectiveRole() !== 'CEO') return;
        if (String(phaseKey) === 'II') {
            return this.notify("ℹ️ El Anuncio publicitario (Fase II) corresponde a Marketing desde Entregables.", "info");
        }
        const meta = this.getLenPublicationMeta ? this.getLenPublicationMeta(phaseKey) : { phase: phaseKey, shortName: 'Nota de prensa', definite: 'la Nota de prensa' };
        const elUrl = document.getElementById('press-release-drive-url');
        if (!elUrl) return;

        const urlCheck = this.validateStudentDriveUrl(elUrl.value, elUrl, { required: true, label: meta.definite });
        if (!urlCheck.valid) return;
        if (this.requireDrivePermCheck) {
            if (!this.requireDrivePermCheck('press-release-share-ok')) return;
        } else {
            const shareChk = document.getElementById('press-release-share-ok');
            if (shareChk && !shareChk.checked) {
                return this.notify(`⚠️ Marca la casilla confirmando que compartiste ${meta.definite} con «Fomento centros de enseñanza (Lector)».`, "warning");
            }
        }
        const driveUrl = urlCheck.url;
        const coId = state.user.coId;
        let co = state.data.companies[coId];
        if (!co) return;

        if (!this.isPressReleaseUnlocked(phaseKey, co)) {
            return this.notify(`🔒 ${meta.shortName} de Fase ${phaseKey} permanece bloqueado/a hasta su fecha de apertura.`, "warning");
        }
        const doSendPr = async () => {
            if (this.acquireActionLock && !this.acquireActionLock('submit-pr-' + phaseKey, 1500)) return;
            const prBtn = document.getElementById('btn-submit-press-release');
            const prBtnText = prBtn ? prBtn.textContent : '';
            if (prBtn) { prBtn.disabled = true; prBtn.textContent = '⏳ Enviando...'; }
            try {

        const prevPr = co.pressReleases?.[phaseKey];
        const prevPrTs = prevPr ? Math.max(Number(prevPr.updatedAt) || 0, Number(prevPr.publishedAt) || 0, Number(prevPr.returnedAt) || 0) : 0;
        const nowTs = Math.max(Date.now(), prevPrTs + 1);
        const wasReturned = Boolean(prevPr && prevPr.status === 'RETURNED');
        const lenPrMap = { I: 'lenPressRelease', II: 'lenAd', III: 'lenReportage', IV: 'lenNews' };
        const mappedDocKey = lenPrMap[phaseKey];

        // Enviar primero al servidor antes de mutar estado local
        let prActionOk = true;
        let prErrMsg = '';
        try {
            if (mappedDocKey && typeof state.executeAction === 'function') {
                const resPr = await state.executeAction('SUBMIT_DELIVERABLE', {
                    key: mappedDocKey,
                    driveUrl: driveUrl,
                    status: 'DELIVERED_TO_TEACHER',
                    ...(wasReturned ? { resubmittedAfterTeacherReturn: true } : {})
                });
                prActionOk = Boolean(resPr && (resPr.success || resPr.ok));
                if (!prActionOk) prErrMsg = resPr?.error || '';
            }
        } catch(e) { prActionOk = false; }
        if (!prActionOk) {
            return this.notify("❌ " + (prErrMsg || "No se pudo enviar el documento en el servidor."), "error");
        }

        const coFreshPr = state.data.companies?.[coId] || co;
        coFreshPr.pressReleases = coFreshPr.pressReleases || {};
        coFreshPr.pressReleases[phaseKey] = {
            id: 'PR-' + coId + '-' + phaseKey,
            phase: phaseKey,
            status: 'PENDING_REVIEW',
            returnReason: '',
            returnDriveUrl: '',
            resubmittedAfterTeacherReturn: wasReturned,
            resubmittedAt: wasReturned ? nowTs : 0,
            title: `${meta.shortName} (Fase ${phaseKey}) — ${coFreshPr.name}`,
            driveUrl: driveUrl,
            publishedAt: nowTs,
            updatedAt: nowTs,
            publishedDate: new Date().toLocaleDateString(),
            author: this.getActorRoleLabel ? this.getActorRoleLabel(coFreshPr) : 'CEO'
        };
        coFreshPr.updatedAt = nowTs;

        if (mappedDocKey) {
            const prevDeliv = (coFreshPr.deliverables?.[mappedDocKey] && typeof coFreshPr.deliverables[mappedDocKey] === 'object') ? coFreshPr.deliverables[mappedDocKey] : {};
            coFreshPr.deliverables = coFreshPr.deliverables || {};
            coFreshPr.deliverables[mappedDocKey] = {
                ...prevDeliv,
                driveUrl: driveUrl,
                url: driveUrl,
                status: 'DELIVERED_TO_TEACHER',
                returnByTeacher: false,
                returnReason: null,
                returnReasonId: null,
                returnDriveUrl: null,
                resubmittedAfterTeacherReturn: wasReturned,
                resubmittedAt: wasReturned ? new Date(nowTs).toISOString() : undefined,
                firstDeliveredAt: prevDeliv.firstDeliveredAt || new Date(nowTs).toISOString(),
                updatedAt: new Date(nowTs).toISOString()
            };
        }

        state.data.pressReleases = Array.isArray(state.data.pressReleases)
            ? state.data.pressReleases.filter(p => !(p && String(p.coId) === String(coId) && String(p.phase) === String(phaseKey)))
            : [];
        const item = {
            id: 'PR-' + coId + '-' + phaseKey,
            coId: coId,
            companyName: coFreshPr.name,
            classGroup: coFreshPr.classGroup || 'A',
            phase: phaseKey,
            status: 'PENDING_REVIEW',
            title: `${meta.shortName} (Fase ${phaseKey}) — ${coFreshPr.name}`,
            driveUrl: driveUrl,
            publishedAt: nowTs,
            updatedAt: nowTs,
            publishedDate: new Date().toLocaleDateString()
        };
        state.data.pressReleases.unshift(item);

        ui.pushNotification(coId, 'ALL', `📰 El CEO ha remitido ${meta.definite} de Fase ${phaseKey} a Lengua y Coordinación para su revisión y publicación.`, 'info', { view: 'news' });
        state.saveLocalOnly();

        this.closeModal();
        this.notify("✅ Enviado a Lengua y Coordinación. Coordinación podrá redactar la noticia en Órbita tras revisar vuestro documento.", "success");
        this.render();
            } finally {
                if (prBtn && prBtn.isConnected !== false) {
                    prBtn.disabled = false;
                    prBtn.textContent = prBtnText;
                }
            }
        };
        return this.runWithDriveAccessGate(driveUrl, elUrl, { label: meta.definite, submitBtnId: 'btn-submit-press-release' }, () => {
            if (!skipConfirm && typeof this.confirmAction === 'function') {
                return this.confirmAction(
                    '📰 Confirmar envío a Órbita.',
                    `Vas a enviar ${meta.definite} de la Fase ${phaseKey}.\nPasará a revisión de Redacción (profesorado de Lengua / Coordinación).`,
                    doSendPr,
                    'Sí, Enviar a Redacción'
                );
            }
            return doSendPr();
        });
    },

    setNewsClassFilter(cls) {
        this.newsClassFilter = cls || 'ALL';
        this.render();
    },

    setNewsPhaseFilter(ph) {
        this.newsPhaseFilter = ph || 'ALL';
        this.render();
    },

    insertFormatTag(textareaId, tagStart, tagEnd = '') {
        const textarea = document.getElementById(textareaId);
        if (!textarea) return;
        const start = textarea.selectionStart || 0;
        const end = textarea.selectionEnd || 0;
        const text = textarea.value;
        const selected = text.substring(start, end);
        const replacement = selected ? `${tagStart}${selected}${tagEnd}` : `${tagStart}${tagEnd}`;
        textarea.value = text.substring(0, start) + replacement + text.substring(end);
        textarea.focus();
        const cursor = selected ? start + replacement.length : start + tagStart.length;
        textarea.setSelectionRange(cursor, cursor);
    },

    renderFormattedNewsText(raw) {
        if (!raw) return '';
        const safe = this.escapeHTML(String(raw));
        const paragraphs = safe.split(/\n{2,}/);

        return paragraphs.map(p => {
            let line = p.trim();
            if (!line) return '';

            // Negrita: **texto**
            line = line.replace(/\*\*(.+?)\*\*/g, '<strong class="text-white font-bold">$1</strong>');
            // Cursiva: *texto* o _texto_
            line = line.replace(/\*([^\*]+?)\*/g, '<em class="text-amber-200/95 italic font-sans">$1</em>');
            line = line.replace(/_([^_]+?)_/g, '<em class="text-amber-200/95 italic font-sans">$1</em>');

            // Detectar si son viñetas
            const lines = line.split('\n');
            const isBulletList = lines.every(l => l.trim().startsWith('- ') || l.trim().startsWith('• '));
            if (isBulletList) {
                const listItems = lines.map(l => {
                    const itemContent = l.trim().replace(/^[-•]\s*/, '');
                    return `<li class="leading-relaxed">${itemContent}</li>`;
                }).join('');
                return `<ul class="list-disc pl-5 space-y-1 mb-3 text-slate-200 font-sans">${listItems}</ul>`;
            }

            // Saltos de línea simples dentro del párrafo
            line = line.replace(/\n/g, '<br>');
            return `<p class="mb-3 leading-relaxed text-slate-200 font-sans">${line}</p>`;
        }).filter(Boolean).join('');
    },

    processNanoBananaImageFile(inputEl, targetHiddenId, previewContainerId, clearUrlId = null, opts = null) {
        if (!inputEl || !inputEl.files || !inputEl.files[0]) return;
        const file = inputEl.files[0];
        if (!file.type.startsWith('image/')) {
            return this.notify("Por favor, selecciona un archivo de imagen válido (PNG, JPG, WEBP).", "warning");
        }
        const maxDim = Number(opts?.maxDim) || 900;
        const quality = Number(opts?.quality) || 0.78;
        const keepOrigBytes = Number(opts?.keepOriginalUnderBytes) || (90 * 1024);

        const reader = new FileReader();
        reader.onload = (e) => {
            const img = new Image();
            img.onload = () => {
                let w = img.width || maxDim;
                let h = img.height || maxDim;
                let outDataUrl = '';

                if (file.size <= keepOrigBytes && w <= maxDim && h <= maxDim && typeof e.target?.result === 'string') {
                    outDataUrl = e.target.result;
                } else {
                    if (w > maxDim || h > maxDim) {
                        if (w > h) {
                            h = Math.max(1, Math.round((h * maxDim) / w));
                            w = maxDim;
                        } else {
                            w = Math.max(1, Math.round((w * maxDim) / h));
                            h = maxDim;
                        }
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
                    outDataUrl = canvas.toDataURL('image/webp', quality) || canvas.toDataURL('image/jpeg', quality);
                }

                const hiddenInput = document.getElementById(targetHiddenId);
                if (hiddenInput) hiddenInput.value = outDataUrl;
                if (clearUrlId) {
                    const urlInput = document.getElementById(clearUrlId);
                    if (urlInput) urlInput.value = '';
                }

                const previewEl = document.getElementById(previewContainerId);
                const kb = Math.max(1, Math.round((String(outDataUrl).length * 0.75) / 1024));
                const renderPreview = (srcUrl, labelExtra = '') => {
                    if (!previewEl) return;
                    previewEl.innerHTML = `
                        <div class="relative group mt-2 border border-amber-400/50 rounded overflow-hidden max-h-48 bg-black flex items-center justify-center">
                            <img src="${this.escapeAttr(srcUrl)}" alt="Vista previa Nano Banana 3" class="max-h-48 w-full object-contain">
                            <span class="absolute bottom-1 right-1 bg-black/80 text-[10px] text-amber-300 font-mono px-1.5 py-0.5 rounded border border-amber-500/40">✓ ${w}×${h} px · ${kb} KB${labelExtra}</span>
                        </div>
                    `;
                    previewEl.classList.remove('hidden');
                };
                renderPreview(outDataUrl);

                if (state.user?.admin && typeof outDataUrl === 'string' && outDataUrl.startsWith('data:image/')) {
                    const token = typeof state.getAuthToken === 'function' ? state.getAuthToken(state.user, state.data) : '';
                    if (token) {
                        if (hiddenInput) hiddenInput.dataset.uploading = '1';
                        renderPreview(outDataUrl, ' · ⏳ Subiendo al servidor...');
                        const ctrl = typeof AbortController !== 'undefined' ? new AbortController() : null;
                        const tId = ctrl ? setTimeout(() => ctrl.abort(), 15000) : null;
                        fetch('/api/media/upload', {
                            method: 'POST',
                            headers: { 'Content-Type': 'application/json', 'X-Marsket-Auth': token },
                            body: JSON.stringify({ dataUrl: outDataUrl }),
                            signal: ctrl ? ctrl.signal : undefined
                        })
                            .then(r => r.ok ? r.json() : null)
                            .then(res => {
                                if (res && res.success && res.url && hiddenInput) {
                                    hiddenInput.value = res.url;
                                    renderPreview(res.url, ' · ☁️ Servidor OK');
                                }
                            })
                            .catch(() => {})
                            .finally(() => {
                                if (hiddenInput) delete hiddenInput.dataset.uploading;
                                if (tId) clearTimeout(tId);
                            });
                    }
                }
            };
            img.onerror = () => this.notify("❌ No se pudo leer esa imagen (prueba JPG, PNG o WebP).", "error");
            img.src = e.target.result;
        };
        reader.onerror = () => this.notify("❌ Error al cargar el archivo de imagen.", "error");
        reader.readAsDataURL(file);
    },

    async waitForMediaUpload(...elementIds) {
        const els = elementIds
            .map(id => (typeof id === 'string' && typeof document !== 'undefined') ? document.getElementById(id) : id)
            .filter(Boolean);
        if (!els.some(el => el.dataset && el.dataset.uploading === '1')) return;
        for (let i = 0; i < 65 && els.some(el => el.dataset && el.dataset.uploading === '1'); i++) {
            await new Promise(r => setTimeout(r, 150));
        }
    },

    previewNanoBananaUrl(url, previewContainerId) {
        const previewEl = document.getElementById(previewContainerId);
        if (!previewEl) return;
        const cleanUrl = String(url || '').trim();
        if (!cleanUrl) {
            previewEl.innerHTML = '';
            previewEl.classList.add('hidden');
            return;
        }
        const driveMatch = cleanUrl.match(/drive\.google\.com\/file\/d\/([a-zA-Z0-9_-]+)/i)
            || cleanUrl.match(/drive\.google\.com\/(?:open|uc|thumbnail)\?(?:[^#]*&)?id=([a-zA-Z0-9_-]+)/i);
        const directSrc = (driveMatch && driveMatch[1])
            ? `https://drive.google.com/thumbnail?id=${driveMatch[1]}&sz=w1600`
            : cleanUrl;
        const proxySrc = (!driveMatch && /^https?:\/\//i.test(cleanUrl)) ? ('/api/news/image?url=' + encodeURIComponent(cleanUrl)) : '';
        previewEl.innerHTML = `
            <div class="relative group mt-2 border border-cyan-400/50 rounded overflow-hidden max-h-48 bg-black flex items-center justify-center">
                <img src="${this.escapeAttr(directSrc)}" alt="Vista previa" data-proxy="${this.escapeAttr(proxySrc)}" class="max-h-48 w-full object-contain" onerror="if(this.dataset.proxy && !this.dataset.triedProxy){this.dataset.triedProxy='1';if(typeof ui.loadProxiedPreviewImage==='function'){ui.loadProxiedPreviewImage(this);return;}this.src=this.dataset.proxy;return;}this.onerror=null;this.parentElement.innerHTML='<span class=\\'text-xs text-red-400 p-2 font-mono\\'>No se pudo cargar la imagen desde la URL. Comprueba el enlace o descarga la foto y súbela como archivo.</span>'">
                <span class="absolute bottom-1 right-1 bg-black/80 text-[10px] text-cyan-300 font-mono px-1.5 py-0.5 rounded border border-cyan-500/40">${driveMatch ? 'Google Drive' : 'Enlace URL'}</span>
            </div>
        `;
        previewEl.classList.remove('hidden');
    },

    async loadProxiedPreviewImage(imgEl) {
        if (!imgEl || !imgEl.dataset?.proxy) return;
        const proxyUrl = imgEl.dataset.proxy;
        const showFail = () => {
            if (imgEl.parentElement) {
                imgEl.parentElement.innerHTML = '<span class="text-xs text-red-400 p-2 font-mono">No se pudo cargar la imagen desde la URL. Comprueba el enlace o descarga la foto y súbela como archivo.</span>';
            }
        };
        try {
            const token = (typeof state !== 'undefined' && typeof state.getAuthToken === 'function')
                ? state.getAuthToken(state.user, state.data)
                : '';
            const headers = token ? { 'X-Marsket-Auth': token } : {};
            const resp = await (typeof state !== 'undefined' && typeof state.fetchWithTimeout === 'function' ? state.fetchWithTimeout.bind(state) : fetch)(proxyUrl, { headers });
            if (!resp.ok) return showFail();
            const blob = await resp.blob();
            if (!blob || !blob.size || !blob.type || !/^image\//i.test(blob.type)) return showFail();
            const objUrl = URL.createObjectURL(blob);
            imgEl.onload = () => { try { URL.revokeObjectURL(objUrl); } catch (_e) {} };
            imgEl.onerror = () => { try { URL.revokeObjectURL(objUrl); } catch (_e) {} showFail(); };
            imgEl.src = objUrl;
        } catch (_e) {
            showFail();
        }
    },

    getCurrentPhaseKey() {
        if (typeof ui.getCurrentPhaseInfo === 'function') {
            return ui.getCurrentPhaseInfo().key;
        }
        const now = Date.now();
        if (now >= new Date('2027-05-19T00:00:00').getTime()) return 'V';
        if (now >= new Date('2027-03-31T00:00:00').getTime()) return 'IV';
        if (now >= new Date('2027-02-15T00:00:00').getTime()) return 'III';
        if (now >= new Date('2026-12-15T00:00:00').getTime()) return 'II';
        return 'I';
    },

    renderActiveContractTacticalBanner(co) {
        if (!co) return '';
        const curPhase = this.getCurrentPhaseKey();
        const signed = co.contracts?.[curPhase];
        const isAdmin = Boolean(state.user && state.user.admin);
        const isStudentCEO = Boolean(!isAdmin && state.user && this.getEffectiveRole(co) === 'CEO');
        const isMasterOrAdmin = Boolean(isAdmin || co.unlockAllContracts === true);
        const win = typeof CONTRACTS_PHASE_WINDOWS !== 'undefined' ? CONTRACTS_PHASE_WINDOWS[curPhase] : null;
        const isUnlocked = isMasterOrAdmin
            || (typeof this.isContractPhaseUnlocked === 'function' ? this.isContractPhaseUnlocked(curPhase, co) : (win && Date.now() >= new Date(win.selectionStart).getTime()));

        if (!signed && !isUnlocked) {
            return '';
        }

        if (signed && signed.contractId) {
            const isCompleted = signed.status === 'CUMPLIDO';
            const isFailed = signed.status === 'NO_CUMPLIDO';
            const statusBadge = isCompleted
                ? '<span style="background-color: var(--mars-inline-ok-solid-bg, #00ff66) !important; color: var(--mars-inline-ok-solid-fg, #000000) !important; font-weight: 900 !important; box-shadow: var(--mars-inline-ok-glow, 0 0 8px rgba(0,255,102,0.45)) !important;" class="text-[10px] font-mono px-2 py-0.5 rounded whitespace-nowrap">✅ CUMPLIDO</span>'
                : (isFailed
                    ? '<span style="background-color: var(--mars-inline-err-solid-bg, #ff0055) !important; color: #ffffff !important; font-weight: 900 !important; box-shadow: var(--mars-inline-err-glow, 0 0 8px rgba(255,0,85,0.45)) !important;" class="text-[10px] font-mono px-2 py-0.5 rounded whitespace-nowrap">❌ NO CUMPLIDO</span>'
                    : '<span style="background-color: var(--mars-inline-cyan-bg, rgba(0, 240, 255, 0.2)) !important; border: 1px solid var(--mars-inline-cyan-bd, #00f0ff) !important; color: var(--mars-inline-cyan-soft-fg, #cffafe) !important; font-weight: bold !important;" class="text-[10px] font-mono px-2 py-0.5 rounded whitespace-nowrap">⏳ EN CURSO</span>');

            let bannerStyle = 'background-color: var(--mars-inline-cyan-tint, rgba(0, 240, 255, 0.07)) !important; border: 2px solid var(--mars-inline-cyan-bd, #00f0ff) !important; box-shadow: var(--mars-inline-cyan-glow, 0 0 12px rgba(0, 240, 255, 0.16)) !important;';
            if (isCompleted) {
                bannerStyle = 'background-color: var(--mars-inline-ok-tint, rgba(0, 255, 102, 0.08)) !important; border: 2px solid var(--mars-inline-ok-bd, #00ff66) !important; box-shadow: var(--mars-inline-ok-glow-lg, 0 0 16px rgba(0, 255, 102, 0.25)) !important;';
            } else if (isFailed) {
                bannerStyle = 'background-color: var(--mars-inline-err-tint, rgba(255, 0, 85, 0.08)) !important; border: 2px solid var(--mars-inline-err-bd, #ff0055) !important; box-shadow: var(--mars-inline-err-glow-lg, 0 0 16px rgba(255, 0, 85, 0.25)) !important;';
            }

            return `
            <details style="${bannerStyle}" class="mb-4 rounded overflow-hidden">
                <summary class="cursor-pointer select-none px-3 py-2 flex items-center justify-between gap-2 min-h-[44px] list-none">
                    <div class="flex items-center gap-2 min-w-0 flex-1">
                        <span class="text-[10px] font-orbitron font-bold uppercase px-1.5 py-0.5 bg-mars-pink/20 text-mars-pink-soft border border-mars-pink/40 shrink-0">🤝 F${this.escapeHTML(curPhase)}</span>
                        <span class="font-orbitron font-bold text-white text-xs uppercase truncate">${this.escapeHTML(signed.company)}</span>
                        ${statusBadge}
                    </div>
                    <div class="flex items-center gap-1.5 shrink-0 font-mono text-[11px]">
                        <span class="hidden sm:inline text-mars-green font-bold">+${signed.reward}</span>
                        <span class="hidden sm:inline text-slate-500">/</span>
                        <span class="hidden sm:inline text-mars-magenta font-bold">-${signed.penalty} €v</span>
                        <span class="text-mars-pink-soft font-bold text-[10px] uppercase px-1.5 py-0.5 bg-mars-pink/15 border border-mars-pink/40 rounded">Ver ▾</span>
                    </div>
                </summary>
                <div class="px-3 pb-3 pt-2.5 border-t border-slate-800/70 space-y-2.5">
                    <div>
                        <h4 class="font-orbitron font-bold text-white text-xs sm:text-sm uppercase tracking-wide break-words">${this.escapeHTML(signed.company)} — ${this.escapeHTML(signed.title)}</h4>
                        <p class="text-xs text-slate-200 mt-1 leading-relaxed"><strong class="text-mars-cyan uppercase">Requisitos:</strong> ${this.escapeHTML(typeof gamification !== 'undefined' && gamification.getContractRequirementsText ? gamification.getContractRequirementsText(signed, signed.requirements) : signed.requirements)}</p>
                    </div>
                    <div class="flex flex-wrap items-center justify-between gap-2 pt-1 border-t border-slate-800/60">
                        <div class="flex items-center gap-1.5 font-mono text-xs">
                            <span style="background-color: var(--mars-inline-ok-bg, rgba(0, 255, 102, 0.15)) !important; border: 1px solid var(--mars-inline-ok-bd, #00ff66) !important; color: var(--mars-inline-ok-fg, #00ff66) !important;" class="px-2 py-1 font-bold rounded">+${signed.reward} €v</span>
                            <span style="background-color: var(--mars-inline-err-bg, rgba(255, 0, 85, 0.15)) !important; border: 1px solid var(--mars-inline-err-bd, #ff0055) !important; color: var(--mars-inline-err-fg, #ff0055) !important;" class="px-2 py-1 font-bold rounded">-${signed.penalty} €v</span>
                        </div>
                        ${!isAdmin ? `<button type="button" onclick="ui.navigate('contracts', { subTab: 'contracts' })" class="min-h-[44px] px-3 py-1.5 bg-mars-pink/15 hover:bg-mars-pink text-mars-pink-soft hover:text-white border border-mars-pink/40 font-bold text-xs uppercase tracking-wider transition-all">Ver Misión ➔</button>` : ''}
                    </div>
                </div>
            </details>`;
        } else {
            if (isAdmin) {
                return `
                <div class="bg-slate-900/50 border border-slate-800 px-3 py-2 mb-3 rounded flex items-center justify-between gap-2 text-[11px] font-mono text-slate-400">
                    <span>🤝 Contratos Fase ${this.escapeHTML(curPhase)}: startup sin contrato comercial suscrito.</span>
                </div>`;
            }
            if (!isStudentCEO) {
                return `
                <div class="bg-slate-900/50 border border-slate-800 px-3 py-2 mb-3 rounded flex flex-wrap items-center justify-between gap-2 text-[11px] font-mono text-slate-400">
                    <span>🤝 Contratos Fase ${this.escapeHTML(curPhase)}: pendiente de selección por Dirección General (CEO).</span>
                    <button type="button" onclick="ui.navigate('contracts', { subTab: 'contracts' })" class="min-h-[44px] px-3 py-1.5 text-mars-cyan hover:underline font-bold">Ver opciones ➔</button>
                </div>`;
            }
            return `
            <div class="bg-slate-900/60 border border-slate-700 px-3 py-2 mb-4 rounded flex flex-wrap items-center justify-between gap-2">
                <div class="flex items-center gap-2 min-w-0 flex-1">
                    <span class="text-sm shrink-0">🤝</span>
                    <span class="text-xs text-slate-300 font-mono truncate">Fase ${this.escapeHTML(curPhase)}: sin contrato comercial suscrito.</span>
                </div>
                <button type="button" onclick="ui.navigate('contracts', { subTab: 'contracts' })" class="shrink-0 min-h-[44px] px-3 py-1.5 bg-mars-cyan text-black hover:bg-white font-bold text-xs uppercase tracking-wider transition-all whitespace-nowrap rounded">
                    ✍️ Elegir Contrato ➔
                </button>
            </div>`;
        }
    },

    renderRoleActivePhaseDeliverableBanner(co) {
        if (!co || !state.user) return '';
        const role = state.user.role;
        if (role === 'DOCENTE') return '';

        const curPhase = (typeof this.getCurrentPhaseKey === 'function') ? this.getCurrentPhaseKey() : 'I';
        const defs = typeof DELIVERABLES_DEF !== 'undefined' ? DELIVERABLES_DEF : [];

        const targetRole = this.getEffectiveRole(co) || role;
        const isAuxInParity = (role === 'AUXILIAR' && co?.auxRoleDept && targetRole !== 'AUXILIAR');

        const myActiveDeliverables = defs.filter(d => {
            const p = (typeof this.getDeliverablePhase === 'function') ? this.getDeliverablePhase(d.key) : (d.phase || 'I');
            if (p !== curPhase) return false;
            if (targetRole === 'CEO') return true;
            if (targetRole === 'OPERACIONES' || targetRole === 'OPERACIONES_IA') {
                return d.role === 'OPERACIONES' || d.role === 'OPERACIONES_IA';
            }
            if (targetRole === 'TECNICO' && d.key === 'hoja_taller_fyq') return true;
            return d.role === targetRole;
        });

        if (myActiveDeliverables.length === 0) return '';

        const docs = co.deliverables || {};
        const priorityScore = (d) => {
            const docItem = docs[d.key];
            const st = (typeof docItem === 'object' && docItem) ? docItem.status : (typeof docItem === 'string' && docItem ? 'DELIVERED_TO_TEACHER' : 'PENDING');
            if (st === 'CEO_REVISION' || st === 'DEVUELTO_A_TECNICO' || st === 'RETURNED_BY_CEO' || st === 'RETURNED_BY_TEACHER') return 0;
            if (targetRole === 'CEO' && st === 'SUBMITTED_TO_CEO') return 1;
            if (st === 'PENDING') return 2;
            if (st === 'SUBMITTED_TO_CEO') return 3;
            return 4;
        };
        const sortedActiveDeliverables = [...myActiveDeliverables].sort((a, b) => priorityScore(a) - priorityScore(b));

        const bIco = (k, c = 'w-4 h-4') => (typeof marsIcon === 'function' ? marsIcon(k, c) : '');
        const renderBannerCard = (d) => {
            const docItem = docs[d.key];
            const rawStatus = (typeof docItem === 'object' && docItem) ? docItem.status : (typeof docItem === 'string' && docItem ? 'DELIVERED_TO_TEACHER' : 'PENDING');
            
            let statusBadge = `<span class="text-xs font-mono font-bold px-2 py-0.5 rounded bg-slate-800 text-amber-300 border border-amber-500/40 inline-flex items-center gap-1">${bIco('compass', 'w-4 h-4')}<span>Tu turno · PENDIENTE</span></span>`;
            if (targetRole === 'CEO' && d.role !== 'CEO' && rawStatus === 'PENDING') {
                statusBadge = `<span class="text-xs font-mono font-bold px-2 py-0.5 rounded bg-slate-900 text-slate-300 border border-slate-700 inline-flex items-center gap-1">${bIco('clock', 'w-4 h-4')}<span>Turno de: ${this.escapeHTML((d.role || '').replace('_', ' '))}</span></span>`;
            } else if ((targetRole === 'OPERACIONES_IA' || targetRole === 'OPERACIONES') && d.key === 'hoja_taller_fyq' && (rawStatus === 'DRAFT_TECNICO' || rawStatus === 'DEVUELTO_A_TECNICO' || rawStatus === 'PENDING')) {
                statusBadge = `<span class="text-xs font-mono font-bold px-2 py-0.5 rounded bg-slate-900 text-slate-300 border border-slate-700 inline-flex items-center gap-1">${bIco('clock', 'w-4 h-4')}<span>Turno de: I+D (TÉCNICO)</span></span>`;
            } else if (d.key === 'hoja_taller_fyq' && rawStatus === 'EN_TALLER_OPERARIO' && targetRole === 'TECNICO') {
                statusBadge = `<span class="text-xs font-mono font-bold px-2 py-0.5 rounded bg-slate-900/90 text-cyan-300 border border-slate-700 inline-flex items-center gap-1">${bIco('settings', 'w-4 h-4')}<span>EN TALLER · Turno Operaciones</span></span>`;
            } else if (d.key === 'hoja_taller_fyq' && rawStatus === 'EN_TALLER_OPERARIO') {
                statusBadge = `<span class="text-xs font-mono font-bold px-2 py-0.5 rounded bg-slate-900/90 text-cyan-300 border border-slate-700 inline-flex items-center gap-1">${bIco('settings', 'w-4 h-4')}<span>EN TALLER · Tu turno</span></span>`;
            }
            let borderStyle = 'border: 1px solid rgba(245, 158, 11, 0.4);';
            
            if (rawStatus === 'SUBMITTED_TO_CEO') {
                statusBadge = `<span class="text-[11px] font-mono font-bold px-2 py-0.5 rounded bg-cyan-950 text-cyan-300 border border-cyan-400 inline-flex items-center gap-1">${bIco(targetRole === 'CEO' ? 'alert-triangle' : 'clock', 'w-4 h-4')}<span>${targetRole === 'CEO' ? 'Tu turno · VISAR' : 'Turno de: CEO'}</span></span>`;
                borderStyle = 'border: 1px solid rgba(0, 240, 255, 0.5);';
            } else if (rawStatus === 'DELIVERED_TO_TEACHER') {
                statusBadge = `<span style="background-color: var(--mars-inline-ok-bg, rgba(0, 255, 102, 0.15)); border: 1px solid var(--mars-inline-ok-bd, #00ff66); color: var(--mars-inline-ok-fg, #00ff66);" class="text-[11px] font-mono font-bold px-2 py-0.5 rounded inline-flex items-center gap-1">${bIco('check-circle', 'w-4 h-4')}<span>ENTREGADO A DOCENTE</span></span>`;
                borderStyle = 'border: 1px solid rgba(0, 255, 102, 0.4);';
            } else if (rawStatus === 'CEO_REVISION' || rawStatus === 'DEVUELTO_A_TECNICO' || rawStatus === 'RETURNED_BY_CEO' || rawStatus === 'RETURNED_BY_TEACHER') {
                statusBadge = `<span style="background-color: var(--mars-inline-err-bg, rgba(255, 0, 85, 0.15)); border: 1px solid var(--mars-inline-err-bd, #ff0055); color: var(--mars-inline-err-fg, #ff0055);" class="text-[11px] font-mono font-bold px-2 py-0.5 rounded inline-flex items-center gap-1">${bIco('refresh', 'w-4 h-4')}<span>SUBSANAR</span></span>`;
                borderStyle = 'border: 1px solid rgba(255, 0, 85, 0.5);';
            } else if (rawStatus === 'REVIEWED' || rawStatus === 'ACCEPTED') {
                statusBadge = '<span style="background-color: var(--mars-inline-ok-solid-bg, #00ff66); color: var(--mars-inline-ok-solid-fg, #000); font-weight: 900;" class="text-[11px] font-mono px-2 py-0.5 rounded">✓ CALIFICADO</span>';
                borderStyle = 'border: 1px solid #00ff66;';
            }

            const schedDl = state.data?.config?.deliverableSchedule?.[d.key]?.deadline || state.data?.config?.deadlines?.[d.key] || d.defaultDate;
            const deadlineLabel = schedDl ? String(schedDl).replace('T', ' ') : 'Fin de Fase';
            const isOpsWaitingTechHoja = (targetRole === 'OPERACIONES_IA' || targetRole === 'OPERACIONES') && d.key === 'hoja_taller_fyq' && (rawStatus === 'DRAFT_TECNICO' || rawStatus === 'DEVUELTO_A_TECNICO' || rawStatus === 'PENDING');
            const isTechWaitingOpsHoja = (targetRole === 'TECNICO') && d.key === 'hoja_taller_fyq' && rawStatus === 'EN_TALLER_OPERARIO';
            const canDirectSubmit = (targetRole !== 'CEO') && !isOpsWaitingTechHoja && !isTechWaitingOpsHoja && (rawStatus === 'PENDING' || rawStatus === 'DRAFT_TECNICO' || rawStatus === 'CEO_REVISION' || rawStatus === 'DEVUELTO_A_TECNICO' || rawStatus === 'RETURNED_BY_CEO' || rawStatus === 'RETURNED_BY_TEACHER');

            return `
            <div style="${borderStyle}" class="bg-black/60 p-3 rounded flex flex-col lg:flex-row justify-between items-start lg:items-center gap-2.5">
                <div class="min-w-0 flex-1">
                    <div class="flex items-center gap-2 flex-wrap mb-1">
                        <span class="text-[10px] font-mono font-bold uppercase tracking-wider text-mars-cyan">[${this.escapeHTML(d.subject || 'LOMLOE')} • ${this.escapeHTML(d.weight || '')}]</span>
                        <span class="text-[10px] font-mono text-slate-400">Límite: ${this.escapeHTML(deadlineLabel)}</span>
                        ${statusBadge}
                    </div>
                    <h5 class="font-orbitron font-bold text-white text-xs uppercase tracking-tight break-words">${this.escapeHTML(d.name || d.title || d.key)}</h5>
                </div>
                <div class="flex flex-wrap items-center gap-2 shrink-0">
                    ${this.renderDocTemplateBtn(d.key)}
                    ${canDirectSubmit ? `
                        <button type="button" onclick="ui.modalSubmitRoleDeliverable('${this.escapeJsArg(d.key)}')" class="shrink-0 min-h-[44px] px-3.5 py-1.5 bg-mars-cyan hover:bg-white text-black font-black uppercase text-[11px] rounded transition-all flex items-center gap-1.5 shadow-sm">
                            ${bIco('upload', 'w-4 h-4')}<span>Subir Enlace Ahora ➔</span>
                        </button>
                    ` : `
                        <button type="button" onclick="ui.current = 'role_deliverables'; ui.roleDeliverablesPhase = '${curPhase}'; ui.roleDeliverablesScope = 'MY_ROLE'; ui.render();" class="shrink-0 min-h-[44px] px-3.5 py-1.5 bg-slate-900 hover:bg-mars-cyan hover:text-black text-mars-cyan border border-mars-cyan/60 font-bold uppercase text-[11px] rounded transition-all flex items-center gap-1.5 shadow-sm">
                            ${bIco('upload', 'w-4 h-4')}<span>Ver en Mis Entregables ➔</span>
                        </button>
                    `}
                </div>
            </div>`;
        };

        const primaryHtml = renderBannerCard(sortedActiveDeliverables[0]);
        const restDeliverables = sortedActiveDeliverables.slice(1);
        const allRoleDone = myActiveDeliverables.every(d => {
            const docItem = docs[d.key];
            const st = (typeof docItem === 'object' && docItem) ? docItem.status : (typeof docItem === 'string' && docItem ? 'DELIVERED_TO_TEACHER' : 'PENDING');
            return st === 'DELIVERED_TO_TEACHER' || st === 'REVIEWED' || st === 'ACCEPTED';
        });
        let countdownChipHtml = '';
        if (allRoleDone) {
            countdownChipHtml = `<span class="text-[11px] font-mono font-bold px-2.5 py-0.5 rounded bg-emerald-950/60 border border-emerald-500/60 text-emerald-300 whitespace-nowrap inline-flex items-center gap-1">${bIco('check', 'w-4 h-4')}<span>Fase al día</span></span>`;
        } else if (typeof this.getPhaseClockMetrics === 'function') {
            const clock = this.getPhaseClockMetrics(co);
            if (clock) {
                if (clock.isDeadlinePassed) {
                    countdownChipHtml = `<span class="text-[11px] font-mono font-bold px-2.5 py-0.5 rounded bg-red-950/70 border border-mars-magenta/70 text-red-300 whitespace-nowrap inline-flex items-center gap-1">${bIco('alert-triangle', 'w-4 h-4')}<span>Plazo vencido</span></span>`;
                } else if (clock.daysRemaining <= 3) {
                    const urgencyText = clock.daysRemaining <= 1 ? '¡Último día!' : `¡Últimos ${clock.daysRemaining} días!`;
                    countdownChipHtml = `<span class="text-[11px] font-mono font-bold px-2.5 py-0.5 rounded bg-red-950/70 border border-red-500 text-red-300 whitespace-nowrap inline-flex items-center gap-1">${bIco('alert-triangle', 'w-4 h-4')}<span>${urgencyText}</span></span>`;
                } else {
                    countdownChipHtml = `<span class="text-[11px] font-mono font-bold px-2.5 py-0.5 rounded bg-slate-900 border border-slate-700 text-amber-300 whitespace-nowrap inline-flex items-center gap-1">${bIco('clock', 'w-4 h-4')}<span>Cierre en ${clock.daysRemaining} días</span></span>`;
                }
            }
        }
        const itemsHtml = restDeliverables.length > 0 ? `
            ${primaryHtml}
            <details class="mt-2 bg-black/40 border border-slate-800 rounded">
                <summary class="min-h-[44px] px-3 py-2 cursor-pointer flex items-center justify-between gap-2 text-xs font-mono text-slate-300 hover:text-mars-cyan select-none">
                    <span class="inline-flex items-center gap-1.5">${bIco('clipboard-list', 'w-4 h-4')}<span>Ver los otros ${restDeliverables.length} entregable(s) de tu rol en Fase ${this.escapeHTML(curPhase)}</span></span>
                    <span class="text-mars-cyan shrink-0">▼ Ver</span>
                </summary>
                <div class="p-2 pt-0 space-y-2">
                    ${restDeliverables.map(renderBannerCard).join('')}
                </div>
            </details>
        ` : primaryHtml;

        return `
        <div class="terminal-border bg-slate-950/80 border border-slate-800 p-3.5 sm:p-4 mb-6 rounded shadow-sm">
            <div class="flex flex-wrap justify-between items-center gap-2 mb-2.5 border-b border-slate-800 pb-2">
                <div class="flex items-center gap-2 flex-wrap">
                    <span class="inline-flex items-start gap-1.5 min-w-0">
                        ${bIco('compass', 'w-4 h-4 text-mars-cyan')}
                        <span class="text-[11px] font-orbitron font-bold uppercase tracking-wider text-slate-300">
                            Tu Misión Fase ${this.escapeHTML(curPhase)} (${this.escapeHTML(targetRole.replace('_', ' '))})
                        </span>
                    </span>
                    ${isAuxInParity ? `<span class="text-[10px] font-mono px-2 py-0.5 bg-cyan-950/60 border border-cyan-500/40 text-cyan-300 rounded inline-flex items-center gap-1">${bIco('handshake', 'w-4 h-4')}<span>Apoyo Auxiliar · Voto propio en Asamblea</span></span>` : ''}
                </div>
                <div class="flex items-center gap-2.5 flex-wrap">
                    ${countdownChipHtml}
                    <button type="button" onclick="ui.current = 'role_deliverables'; ui.roleDeliverablesPhase = '${curPhase}'; ui.roleDeliverablesScope = 'ALL'; ui.render();" class="text-[11px] text-mars-cyan hover:underline font-mono min-h-[44px] inline-flex items-center gap-1">
                        ${bIco('map', 'w-4 h-4')}<span>Mapa del Equipo ↗</span>
                    </button>
                </div>
            </div>
            <div class="space-y-2">
                ${itemsHtml}
            </div>
        </div>`;
    },

    isContractPhaseUnlocked(phase, co) {
        if (typeof state !== 'undefined' && typeof state.isContractPhaseUnlocked === 'function') {
            return state.isContractPhaseUnlocked(phase, co);
        }
        if (!co) return false;
        if (co.unlockAllContracts === true || (state.user && state.user.admin)) {
            return true;
        }
        const win = typeof CONTRACTS_PHASE_WINDOWS !== 'undefined' ? CONTRACTS_PHASE_WINDOWS[phase] : null;
        if (!win) return false;
        return Date.now() >= new Date(win.selectionStart).getTime();
    },

    isPressReleaseUnlocked(phaseKey, co) {
        if (typeof state !== 'undefined' && typeof state.isPressReleaseUnlocked === 'function') {
            return state.isPressReleaseUnlocked(phaseKey, co);
        }
        if (!co && state.user) co = state.data?.companies?.[state.user.coId];
        if (!co) return false;
        if (co.unlockAllContracts === true || (state.user && state.user.admin)) {
            return true;
        }
        const prPhases = typeof PRESS_RELEASE_PHASES !== 'undefined' ? PRESS_RELEASE_PHASES : [];
        const p = prPhases.find(item => item.phase === phaseKey);
        if (!p || !p.phaseCutoff) return false;
        return Date.now() >= new Date(p.phaseCutoff).getTime();
    },

    isPhaseBalanceUnlocked(phaseKey, co) {
        if (typeof state !== 'undefined' && typeof state.isPhaseBalanceUnlocked === 'function') {
            return state.isPhaseBalanceUnlocked(phaseKey, co);
        }
        return true;
    },

    isPhaseBalanceInWindow(phaseKey, co) {
        if (typeof state !== 'undefined' && typeof state.isPhaseBalanceInWindow === 'function') {
            return state.isPhaseBalanceInWindow(phaseKey, co);
        }
        return true;
    },

    isLaunchLicenseUnlocked(co) {
        if (typeof state !== 'undefined' && typeof state.isLaunchLicenseUnlocked === 'function') {
            return state.isLaunchLicenseUnlocked(co);
        }
        if (!co && state.user) co = state.data?.companies?.[state.user.coId];
        if (!co) return false;
        if (co.unlockAllContracts === true || (state.user && state.user.admin)) {
            return true;
        }
        const pItem = co.deliverables?.['preliminaryReport'];
        const hasPrelim = Boolean(pItem && ((pItem.status === 'DELIVERED_TO_TEACHER' && pItem.driveUrl) || (typeof pItem === 'string' && pItem.length > 0)));
        const hasPurchase = Boolean(Array.isArray(co.orders) && co.orders.some(o => o && ['EJECUTADO', 'PARCIAL_EJECUTADO'].includes(String(o.status || '').toUpperCase())));
        return hasPrelim && hasPurchase;
    },

    isBudgetInitialDelivered(co) {
        if (typeof state !== 'undefined' && typeof state.isBudgetInitialDelivered === 'function') {
            return state.isBudgetInitialDelivered(co);
        }
        if (!co && state.user) co = state.data?.companies?.[state.user.coId];
        if (!co) return false;
        if (co.unlockAllContracts === true || (state.user && state.user.admin)) {
            return true;
        }
        const p = co.deliverables?.['budgetInitial'];
        if (!p) return false;
        if (typeof p === 'string' && p.trim().length > 0) return true;
        if (typeof p === 'object' && p !== null) {
            const st = String(p.status || '');
            if (st === 'ACCEPTED' || st === 'REVIEWED' || st === 'APPROVED' || st === 'APROBADO') return true;
            if (st === 'DELIVERED_TO_TEACHER' && p.driveUrl && String(p.driveUrl).trim().length > 0) return true;
        }
        return false;
    },

    setContractsPhaseTab(phase) {
        if (!state.user) return;
        const co = state.data.companies[state.user.coId];
        if (!this.isContractPhaseUnlocked(phase, co)) {
            return this.notify(`🔒 Las licitaciones de la Fase ${phase} estarán clasificadas hasta el inicio de su fase oficial.`, 'info');
        }
        this.contractsPhaseTab = phase;
        this.render();
    },

    setContractsSubTab(tab) {
        this.contractsSubTab = ['contracts', 'sponsors', 'league'].includes(tab) ? tab : 'contracts';
        this.render();
    },

    setLeagueScopeFilter(scope) {
        this.leagueScopeFilter = (scope === 'class') ? 'class' : 'promo';
        this.render();
    },

    setLeagueSubTab(subTab) {
        this.leagueSubTab = subTab === 'duels' ? 'duels' : 'ranking';
        this.render();
    },

    setDuelsSelectedWindow(windowId) {
        this.duelsSelectedWindowId = windowId ? String(windowId) : null;
        this.render();
    },

    renderStudentDuelsSection(co, viewerIsTest) {
        const myCid = String(state.user?.coId || co?.id || '');
        const scopeKey = (typeof gamification !== 'undefined' && gamification.getDuelScopeKeyForCompany)
            ? gamification.getDuelScopeKeyForCompany(co, myCid)
            : (viewerIsTest ? 'test' : 'promo');
        const scopeObj = state.data?.duels?.scopes?.[scopeKey] || { activeWindowId: null, windows: [] };
        const windows = Array.isArray(scopeObj.windows) ? scopeObj.windows.filter(w => w && typeof w === 'object') : [];
        const myDuelWins = Math.max(0, Math.floor(Number(co?.duelWins || 0)));
        const isAux = String(state.user?.role || '').toUpperCase() === 'AUXILIAR';
        const fmtDateShort = (raw) => {
            const s = String(raw || '').trim();
            const m = s.match(/^(\d{4})-(\d{2})-(\d{2})/);
            if (!m) return s || '—';
            return `${m[3]}/${m[2]}/${m[1]}`;
        };

        if (windows.length === 0) {
            const cfgWins = Array.isArray(state.data?.config?.duelWindows) ? state.data.config.duelWindows : [];
            const activeCfgWins = cfgWins.filter(w => w && (!w.optional || w.enabled));
            return `
            <div id="student-duels-panel" class="terminal-border bg-mars-card p-4 sm:p-5 border-t-4 border-t-mars-cyan space-y-4">
                <div class="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-2">
                    <div>
                        <span class="text-[10px] font-mono uppercase text-mars-cyan font-bold">Torneo por Divisiones // Sin riesgo en caja</span>
                        <h3 class="text-base sm:text-lg font-orbitron font-black text-white uppercase flex items-center gap-1">${typeof marsIcon === 'function' ? marsIcon('swords', 'w-5 h-5 shrink-0') : ''}<span>Duelos Generales</span></h3>
                    </div>
                    <span class="px-2.5 py-1 text-xs font-mono font-bold rounded bg-slate-900 border border-mars-cyan/50 text-mars-cyan whitespace-nowrap inline-flex items-center gap-1">${typeof marsIcon === 'function' ? marsIcon('swords', 'w-4 h-4 shrink-0') : ''}<span>×${myDuelWins} · Permanente</span></span>
                </div>
                <p class="text-xs text-slate-300 leading-relaxed">
                    Próximamente arrancarán las ventanas de duelo en <strong>divisiones de 8 startups</strong> (<strong>División 1</strong> a <strong>División 4</strong>, reparto 100 % por IGE público).
                    Puntúan la mejora real de tu <strong>IGE público</strong> más el <strong>Bonus Temático (0–4 pt)</strong>. Perder nunca resta dinero del taller.
                </p>
                ${isAux ? `<p class="text-[11px] font-mono text-mars-cyan bg-cyan-950/30 border border-mars-cyan/30 rounded px-3 py-2">🤝 Como rol Auxiliar, tus acciones suman y participan igual en el marcador de tu grupo.</p>` : ''}
                ${activeCfgWins.length > 0 ? `
                <div class="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    ${activeCfgWins.map(cw => `
                    <div class="bg-black/40 border border-slate-800 rounded p-3 space-y-1">
                        <div class="text-xs font-bold text-white">${this.escapeHTML(cw.label || cw.id)}</div>
                        <div class="text-[11px] font-mono text-slate-400">📅 ${this.escapeHTML(fmtDateShort(cw.opensAt))} – ${this.escapeHTML(fmtDateShort(cw.endsAt))}</div>
                    </div>`).join('')}
                </div>` : ''}
            </div>`;
        }

        // Seleccionar ventana: elegida por usuario > activa > última liquidada
        let selectedWin = null;
        if (this.duelsSelectedWindowId) {
            selectedWin = windows.find(w => String(w.id || '') === String(this.duelsSelectedWindowId)) || null;
        }
        if (!selectedWin && scopeObj.activeWindowId) {
            selectedWin = windows.find(w => String(w.id || '') === String(scopeObj.activeWindowId)) || null;
        }
        if (!selectedWin) {
            const settled = windows.filter(w => String(w.status || '').toUpperCase() === 'SETTLED')
                .sort((a, b) => Number(b.settledAt || 0) - Number(a.settledAt || 0));
            selectedWin = settled[0] || windows[windows.length - 1];
        }

        const effStatus = (typeof gamification !== 'undefined' && gamification.getDuelWindowEffectiveStatus)
            ? gamification.getDuelWindowEffectiveStatus(selectedWin)
            : String(selectedWin.effectiveStatus || selectedWin.status || 'SCHEDULED').toUpperCase();
        const statusBadge = effStatus === 'SETTLED'
            ? `<span class="px-2 py-0.5 text-[10px] font-mono font-bold uppercase rounded bg-emerald-950/70 border border-mars-green/60 text-mars-green whitespace-nowrap">Liquidada</span>`
            : (effStatus === 'PENDING_SETTLEMENT'
                ? `<span class="px-2 py-0.5 text-[10px] font-mono font-bold uppercase rounded bg-amber-950/70 border border-mars-yellow/70 text-mars-yellow whitespace-nowrap">Pendiente de cierre</span>`
                : `<span class="px-2 py-0.5 text-[10px] font-mono font-bold uppercase rounded bg-cyan-950/70 border border-mars-cyan/60 text-mars-cyan whitespace-nowrap">En curso</span>`);

        const groups = Array.isArray(selectedWin.groups) ? selectedWin.groups : [];
        const resultsMap = (selectedWin.results && typeof selectedWin.results === 'object') ? selectedWin.results : {};
        const myGroup = groups.find(g => Array.isArray(g.memberIds) && g.memberIds.map(String).includes(myCid)) || groups[0] || null;
        const myDivNum = myGroup ? Number(myGroup.division || 1) : 1;
        const myDivLabel = (typeof gamification !== 'undefined' && gamification.getDuelDivisionLabel)
            ? gamification.getDuelDivisionLabel(myDivNum)
            : `División ${myDivNum}`;
        const myRes = resultsMap[myCid] || null;
        const myBonus = Math.max(0, Math.min(4, Math.floor(Number(myRes?.bonusPts || 0))));
        const myBonusPct = Math.round((myBonus / 4) * 100);
        const activeChallenges = (typeof gamification !== 'undefined' && gamification.getDuelChallengesForWindow)
            ? gamification.getDuelChallengesForWindow(selectedWin)
            : [];
        const nextHint = (typeof gamification !== 'undefined' && gamification.getDuelBonusNextStepHint)
            ? gamification.getDuelBonusNextStepHint(selectedWin.themeKey, myRes?.bonusBreakdown, selectedWin.bonusChallengeIds)
            : 'Suma una acción verificada de la ventana para activar tu Bonus.';
        const showInactiveWarn = (effStatus === 'OPEN' || effStatus === 'PENDING_SETTLEMENT')
            && myRes
            && (myRes.qualified === false || (myRes.qualified === undefined && Number(myRes.totalPts || 0) <= 0 && Number(myRes.bonusPts || 0) === 0));

        const vStats = (selectedWin.virtualStats && typeof selectedWin.virtualStats === 'object')
            ? selectedWin.virtualStats
            : { deltaIge: 0, deltaIgeCause: 'NEUTRAL', bonusPts: 0, totalPts: 0 };

        const buildGroupRowsHtml = (grp) => {
            const members = Array.isArray(grp.memberIds) ? grp.memberIds : [];
            const defRank = Math.max(1, members.length || 8);
            const rows = members.map((rawMid) => {
                const mid = String(rawMid || '');
                const isVirtual = mid === 'AEE_INDEX_VIRTUAL';
                const rCo = isVirtual ? null : (state.data?.companies?.[mid] || null);
                const rData = isVirtual ? null : (resultsMap[mid] || null);
                const rank = isVirtual ? defRank : Number(rData?.rank || defRank);
                const deltaIge = isVirtual ? Number(vStats.deltaIge || 0) : Number(rData?.deltaIge || 0);
                const deltaCause = isVirtual ? String(vStats.deltaIgeCause || 'NEUTRAL').toUpperCase() : String(rData?.deltaIgeCause || 'NEUTRAL').toUpperCase();
                const bonusPts = isVirtual ? Number(vStats.bonusPts || 0) : Number(rData?.bonusPts || 0);
                const totalPts = isVirtual ? Number(vStats.totalPts || 0) : Number(rData?.totalPts || 0);
                const movement = isVirtual ? 'STAY' : String(rData?.movement || 'STAY').toUpperCase();
                const retired = Boolean(rData?.retired);
                const isOwn = !isVirtual && mid === myCid;
                const displayName = isVirtual ? 'Índice AEE (Virtual)' : String(rCo?.name || mid);
                const clsLabel = isVirtual ? 'AEE' : String(rCo?.classGroup || 'A').toUpperCase();
                return { mid, isVirtual, rCo, rank, deltaIge, deltaCause, bonusPts, totalPts, movement, retired, isOwn, displayName, clsLabel, tieBreakLabel: rData?.tieBreakLabel || null };
            });
            const hasVirtual = rows.some(r => r.isVirtual);
            if (hasVirtual) {
                rows.sort((a, b) => {
                    if (a.retired !== b.retired) return a.retired ? 1 : -1;
                    if (b.totalPts !== a.totalPts) return b.totalPts - a.totalPts;
                    if (b.bonusPts !== a.bonusPts) return b.bonusPts - a.bonusPts;
                    if (a.isVirtual !== b.isVirtual) return a.isVirtual ? 1 : -1;
                    return a.rank - b.rank;
                });
                rows.forEach((r, idx) => {
                    if (!r.retired) r.rank = idx + 1;
                });
            } else {
                rows.sort((a, b) => (a.rank - b.rank) || (b.totalPts - a.totalPts));
            }

            return rows.map((row) => {
                const moveHtml = row.movement === 'UP'
                    ? `<span title="Asciende" class="text-mars-green font-bold">⬆️</span>`
                    : (row.movement === 'DOWN'
                        ? `<span title="Desciende" class="text-mars-magenta font-bold">⬇️</span>`
                        : `<span title="Se mantiene" class="text-slate-400">➖</span>`);
                const deltaStr = (typeof gamification !== 'undefined' && gamification.formatSignedDeltaIge)
                    ? gamification.formatSignedDeltaIge(row.deltaIge)
                    : (row.deltaIge > 0 ? `+${row.deltaIge.toFixed(1)}` : row.deltaIge.toFixed(1));
                const deltaColor = row.deltaIge > 0 ? 'text-mars-green' : (row.deltaIge < 0 ? (row.deltaCause === 'SANCTION' ? 'text-mars-magenta' : 'text-mars-yellow') : 'text-slate-300');
                const causeChip = (row.deltaIge < 0 && !row.retired && !row.isVirtual)
                    ? (row.deltaCause === 'SANCTION'
                        ? `<span class="px-1.5 py-0.5 text-[10px] font-mono rounded bg-black/70 border border-mars-magenta/60 text-mars-magenta whitespace-nowrap">Sanción AEE</span>`
                        : `<span class="px-1.5 py-0.5 text-[10px] font-mono rounded bg-black/70 border border-mars-yellow/60 text-mars-yellow whitespace-nowrap">Reajuste récords</span>`)
                    : '';
                const totalStr = row.retired ? '—' : ((typeof gamification !== 'undefined' && gamification.formatSignedDeltaIge) ? gamification.formatSignedDeltaIge(row.totalPts) : row.totalPts.toFixed(1));
                const avatarHtml = row.isVirtual
                    ? `<div class="w-7 h-7 rounded bg-slate-900 border border-slate-600 flex items-center justify-center text-xs shrink-0">🤖</div>`
                    : this.renderCompanyAvatarHtml(row.rCo || { name: row.displayName }, 'w-7 h-7 shrink-0');

                return `
                <div class="rounded border ${row.isOwn ? 'border-mars-cyan/70 bg-cyan-950/25' : 'border-slate-800 bg-black/45'} px-3 py-2.5 space-y-1">
                    <div class="flex items-center justify-between gap-2 min-w-0">
                        <div class="flex items-center gap-2 min-w-0 flex-1">
                            <span class="font-orbitron font-black text-xs w-5 text-center shrink-0 tabular-nums ${(!row.isVirtual && row.rank === 1) ? 'text-mars-yellow' : 'text-slate-300'}">${row.retired ? '—' : `#${row.rank}`}</span>
                            <span class="text-xs shrink-0">${moveHtml}</span>
                            ${avatarHtml}
                            <div class="min-w-0 flex-1">
                                <span class="font-bold text-xs text-white truncate block">${this.escapeHTML(row.displayName)}${row.isOwn ? ' <span class="text-[10px] font-mono text-mars-cyan">(Tú)</span>' : ''}${row.retired ? ' <span class="text-[10px] font-mono text-slate-400">(Retirada)</span>' : ''}</span>
                            </div>
                        </div>
                        <div class="text-right shrink-0">
                            <span class="font-orbitron font-black text-sm text-white tabular-nums whitespace-nowrap">${this.escapeHTML(totalStr)}</span>
                            <span class="block text-[10px] font-mono uppercase text-slate-400">${row.isVirtual ? 'referencia' : 'pt total'}</span>
                        </div>
                    </div>
                    <div class="flex flex-wrap items-center gap-x-2 gap-y-1 pl-7 text-[11px] font-mono">
                        <span class="${deltaColor} tabular-nums whitespace-nowrap">Cambio IGE ${this.escapeHTML(deltaStr)}</span>
                        ${causeChip}
                        <span class="text-mars-cyan tabular-nums whitespace-nowrap">Bonus +${row.bonusPts}/4</span>
                        ${row.isVirtual
                            ? `<span class="text-slate-400">· Mediana promoción</span>`
                            : `<span class="text-slate-500">· Clase ${this.escapeHTML(row.clsLabel)}</span>
                        ${row.tieBreakLabel ? `<span class="text-[10px] text-slate-400">· ${this.escapeHTML(row.tieBreakLabel)}</span>` : ''}`}
                    </div>
                </div>`;
            }).join('');
        };

        // Titulares de medallas robables del ámbito (SIN mostrar códigos EXC_06 / EXC_07 al alumnado)
        const holdersObj = (scopeObj.holders && typeof scopeObj.holders === 'object') ? scopeObj.holders : null;
        const findScopeHolderName = (medalCode) => {
            if (holdersObj) {
                if (medalCode === 'EXC_06' && Object.prototype.hasOwnProperty.call(holdersObj, 'crownName')) {
                    return holdersObj.crownName ? String(holdersObj.crownName) : null;
                }
                if (medalCode === 'EXC_07' && Object.prototype.hasOwnProperty.call(holdersObj, 'throneName')) {
                    return holdersObj.throneName ? String(holdersObj.throneName) : null;
                }
            }
            const entries = Object.entries(state.data?.companies || {});
            for (const [cid, item] of entries) {
                if (!item) continue;
                const isItemTest = (typeof gamification !== 'undefined' && gamification.isTestCompany)
                    ? gamification.isTestCompany(item, cid)
                    : Boolean(item.isTestCompany || cid === 'sandbox_master' || cid === 'sandbox_student' || String(item.classGroup || '').toUpperCase() === 'TEST');
                if (isItemTest !== viewerIsTest) continue;
                if (item.achievements && item.achievements[medalCode]) {
                    return String(item.name || cid);
                }
            }
            return null;
        };
        const crownHolder = findScopeHolderName('EXC_06');
        const throneHolder = findScopeHolderName('EXC_07');

        const otherGroups = myGroup ? groups.filter(g => Number(g.division) !== Number(myGroup.division)) : [];
        const otherStartupsCount = otherGroups.reduce((acc, g) => acc + (Array.isArray(g.memberIds) ? g.memberIds.filter(m => String(m) !== 'AEE_INDEX_VIRTUAL').length : 0), 0);

        return `
        <div id="student-duels-panel" class="terminal-border bg-mars-card p-4 sm:p-5 border-t-4 border-t-mars-cyan space-y-4">
            <!-- Cabecera del grupo propio -->
            <div class="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3">
                <div class="min-w-0 space-y-1">
                    <div class="flex flex-wrap items-center gap-2">
                        <span class="px-2 py-0.5 text-[10px] font-orbitron font-bold uppercase bg-cyan-950/70 border border-mars-cyan text-mars-cyan rounded">${this.escapeHTML(myDivLabel)}</span>
                        ${statusBadge}
                    </div>
                    <h3 class="text-base sm:text-lg font-orbitron font-black text-white uppercase leading-tight">${this.escapeHTML(selectedWin.label || 'Duelo General')}</h3>
                    <div class="text-[11px] font-mono text-slate-400">📅 ${this.escapeHTML(fmtDateShort(selectedWin.opensAt))} – ${this.escapeHTML(fmtDateShort(selectedWin.endsAt))}${effStatus === 'PENDING_SETTLEMENT' ? ' · Esperando cierre docente' : ''}</div>
                </div>
                <div class="flex flex-wrap items-center gap-2 shrink-0">
                    <span class="px-3 py-1.5 text-xs font-mono font-bold rounded bg-slate-900 border border-mars-cyan/50 text-mars-cyan whitespace-nowrap">⚔️ ×${myDuelWins} · Permanente</span>
                </div>
            </div>

            ${windows.length > 1 ? `
            <div class="flex flex-nowrap overflow-x-auto sm:flex-wrap sm:overflow-visible gap-2 pb-1">
                ${windows.map(w => {
                    const isSel = String(w.id || '') === String(selectedWin.id || '');
                    const shortLbl = String(w.label || w.id).split('·')[0].trim();
                    return `<button type="button" onclick="ui.setDuelsSelectedWindow('${this.escapeJsArg(w.id)}')" class="min-h-[44px] px-3 py-2 text-xs font-mono font-bold uppercase rounded shrink-0 whitespace-nowrap transition-colors ${isSel ? 'bg-mars-cyan text-black' : 'bg-slate-900 border border-slate-700 text-slate-300 hover:border-mars-cyan'}">${this.escapeHTML(shortLbl)}</button>`;
                }).join('')}
            </div>` : ''}

            ${isAux ? `<div class="text-[11px] font-mono text-mars-cyan bg-cyan-950/30 border border-mars-cyan/30 rounded px-3 py-2">🤝 Tu rol Auxiliar participa y suma exactamente igual en los duelos de tu equipo.</div>` : ''}

            <!-- Mini-barra de Bonus Temático + 1 único siguiente paso -->
            <div class="bg-black/45 border border-slate-800 rounded p-3 space-y-2">
                <div class="flex items-center justify-between gap-2 text-xs font-mono">
                    <span class="text-slate-200 font-bold">Bonus Temático</span>
                    <span class="text-mars-cyan font-black tabular-nums">${myBonus} / 4 pt</span>
                </div>
                <div class="w-full h-2 bg-slate-900 border border-slate-700 rounded overflow-hidden">
                    <div class="h-full bg-mars-cyan transition-all" style="width:${myBonusPct}%;"></div>
                </div>
                ${activeChallenges.length > 0 ? `
                <div class="grid grid-cols-1 sm:grid-cols-2 gap-1.5 pt-0.5">
                    ${activeChallenges.map(ch => {
                        const cPts = (typeof gamification !== 'undefined' && gamification.getDuelChallengeScoreFromBreakdown)
                            ? gamification.getDuelChallengeScoreFromBreakdown(ch.id, myRes?.bonusBreakdown)
                            : 0;
                        const done = cPts >= 2;
                        return `<div class="px-2.5 py-1.5 rounded border text-[11px] font-mono flex items-center justify-between gap-2 ${done ? 'bg-emerald-950/40 border-mars-green/60 text-mars-green' : 'bg-slate-950/70 border-slate-800 text-slate-200'}"><span class="truncate">${this.escapeHTML(ch.icon)} ${this.escapeHTML(ch.shortLabel || ch.title)}</span><strong class="shrink-0 tabular-nums">${cPts}/2</strong></div>`;
                    }).join('')}
                </div>` : ''}
                <p class="text-[11px] text-slate-300">${this.escapeHTML(nextHint)}</p>
            </div>

            ${showInactiveWarn ? `
            <div class="bg-amber-950/40 border border-mars-yellow/60 rounded px-3 py-2 text-[11px] font-mono text-mars-yellow">
                Suma al menos 1 acción verificada para poder cobrar prima o ascender.
            </div>` : ''}

            <!-- Tu división en filas-tarjeta compactas -->
            <div class="space-y-2">
                <div class="flex flex-wrap items-center justify-between gap-1 text-[10px] font-mono uppercase text-slate-400 px-1">
                    <span>Tu división (${this.escapeHTML(myDivLabel)})</span>
                    <span>${this.escapeHTML((typeof gamification !== 'undefined' && gamification.getDuelPrizesLabelForGroupSize) ? gamification.getDuelPrizesLabelForGroupSize((myGroup?.memberIds || []).filter(m => String(m) !== 'AEE_INDEX_VIRTUAL').length, Number(selectedWin.groupSize || 8)) : '1.º +60 · 2.º +40 · 3.º +25 · 4.º +15 €v')}</span>
                </div>
                ${myGroup ? buildGroupRowsHtml(myGroup) : `<div class="text-xs text-slate-400 font-mono p-4 text-center border border-slate-800 rounded">Grupo pendiente de asignación.</div>`}
            </div>

            <details class="bg-black/40 border border-slate-800 rounded text-xs">
                <summary class="min-h-[44px] px-3 py-2 flex items-center justify-between cursor-pointer text-mars-cyan font-mono font-bold select-none">
                    <span>? ¿Por qué puede bajar ΔIGE?</span>
                    <span class="shrink-0">▾</span>
                </summary>
                <div class="px-3 pb-3 pt-1 border-t border-slate-800 text-[11px] text-slate-300 leading-relaxed space-y-1">
                    <p>• <strong class="text-mars-yellow">Reajuste récords (ámbar):</strong> si otro equipo bate el récord global de altura o eficiencia, el reparto relativo se reajusta unas décimas aunque no hayáis cometido ningún error.</p>
                    <p>• <strong class="text-mars-magenta">Sanción AEE (rojo):</strong> se activa si hubo una sanción AEE nueva durante esta ventana.</p>
                </div>
            </details>

            <!-- Franja inferior separada: Medallas robables (nombres humanos, sin códigos técnicos) -->
            <div class="border-t border-slate-800 pt-3 space-y-2">
                <span class="text-[10px] font-mono uppercase text-mars-pink-soft font-bold block">En juego en la promoción (robables)</span>
                <div class="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    <div class="bg-black/45 border border-slate-800 rounded p-2.5 flex items-center justify-between gap-2">
                        <div class="min-w-0">
                            <div class="text-xs font-bold text-white truncate">👑 Corona de los Duelos</div>
                            <div class="text-[10px] font-mono text-slate-400">Más victorias acumuladas</div>
                        </div>
                        <span class="text-[11px] font-mono ${crownHolder ? 'text-mars-yellow' : 'text-slate-400'} text-right shrink-0">${crownHolder ? this.escapeHTML(crownHolder) : 'Vacante'}</span>
                    </div>
                    <div class="bg-black/45 border border-slate-800 rounded p-2.5 flex items-center justify-between gap-2">
                        <div class="min-w-0">
                            <div class="text-xs font-bold text-white truncate">🏆 Trono de División 1</div>
                            <div class="text-[10px] font-mono text-slate-400">Campeón vigente de élite</div>
                        </div>
                        <span class="text-[11px] font-mono ${throneHolder ? 'text-mars-yellow' : 'text-slate-400'} text-right shrink-0">${throneHolder ? this.escapeHTML(throneHolder) : 'Vacante'}</span>
                    </div>
                </div>
            </div>

            ${otherGroups.length > 0 ? `
            <details class="bg-black/40 border border-slate-800 rounded text-xs">
                <summary class="min-h-[44px] px-3 py-2 flex items-center justify-between cursor-pointer text-slate-200 hover:text-mars-cyan font-mono font-bold select-none">
                    <span>Ver los otros ${otherGroups.length} grupos (${otherStartupsCount} startups)</span>
                    <span class="shrink-0">▾</span>
                </summary>
                <div class="px-3 pb-3 pt-2 border-t border-slate-800 grid grid-cols-1 md:grid-cols-2 gap-3">
                    ${otherGroups.map(og => `
                    <div class="space-y-1.5">
                        <div class="text-[11px] font-orbitron font-bold text-mars-cyan uppercase">${this.escapeHTML((typeof gamification !== 'undefined' && gamification.getDuelDivisionLabel) ? gamification.getDuelDivisionLabel(og.division) : `División ${og.division}`)}</div>
                        ${buildGroupRowsHtml(og)}
                    </div>`).join('')}
                </div>
            </details>` : ''}
        </div>`;
    },

    viewContracts(el) {
        if (!el || !state.user) return;
        const co = state.data.companies[state.user.coId];
        if (!co) return auth.logout();

        const leagueOn = typeof gamification !== 'undefined' && gamification.isFeatureEnabled('league', state.data?.config, co, state.user.coId);
        const duelsOn = typeof gamification !== 'undefined' && gamification.isFeatureEnabled('duels', state.data?.config, co, state.user.coId);
        const cardsOn = typeof gamification !== 'undefined' && gamification.isFeatureEnabled('cards', state.data?.config, co, state.user.coId);
        const medalsOn = typeof gamification !== 'undefined' && gamification.isFeatureEnabled('medals', state.data?.config, co, state.user.coId);
        if (!['contracts', 'sponsors', 'league'].includes(this.contractsSubTab)) this.contractsSubTab = 'contracts';
        if (this.contractsSubTab === 'league' && !leagueOn && !duelsOn) this.contractsSubTab = 'contracts';
        const activeSubTab = this.contractsSubTab;
        const activeLeagueSubTab = (!leagueOn && duelsOn) ? 'duels' : ((leagueOn && !duelsOn) ? 'ranking' : (this.leagueSubTab === 'duels' ? 'duels' : 'ranking'));
        const leagueScope = this.leagueScopeFilter === 'class' ? 'class' : 'promo';

        const isCEO = this.getEffectiveRole(co) === 'CEO' || state.user.admin;
        const allPhases = ['I', 'II', 'III', 'IV'];
        const unlockedPhases = allPhases.filter(ph => this.isContractPhaseUnlocked(ph, co));
        const hasAnyUnlocked = unlockedPhases.length > 0;

        const openCtrPhasesView = (typeof state.getOpenContractWindowPhases === 'function')
            ? state.getOpenContractWindowPhases(co, { ignoreBudgetGate: false })
            : [];
        const unsignedOpenPhasesView = openCtrPhasesView.filter(ph => !(co.contracts && co.contracts[ph] && co.contracts[ph].contractId));
        const showContractAlertBadge = Boolean(isCEO && !state.user?.admin && unsignedOpenPhasesView.length > 0);
        const hasUrgentUnsignedView = unsignedOpenPhasesView.some(ph => typeof state.isContractWindowUrgent === 'function' && state.isContractWindowUrgent(ph, co));

        let currentPhaseTab = this.contractsPhaseTab;
        if (!currentPhaseTab || !unlockedPhases.includes(currentPhaseTab)) {
            const firstUnsigned = unsignedOpenPhasesView.find(ph => unlockedPhases.includes(ph));
            currentPhaseTab = firstUnsigned || (hasAnyUnlocked ? unlockedPhases[unlockedPhases.length - 1] : 'I');
        }
        this.contractsPhaseTab = currentPhaseTab;

        const win = (typeof state.getContractWindow === 'function')
            ? state.getContractWindow(currentPhaseTab)
            : (typeof CONTRACTS_PHASE_WINDOWS !== 'undefined' ? CONTRACTS_PHASE_WINDOWS[currentPhaseTab] : null);
        const winPhase1 = (typeof state.getContractWindow === 'function')
            ? state.getContractWindow('I')
            : (typeof CONTRACTS_PHASE_WINDOWS !== 'undefined' ? CONTRACTS_PHASE_WINDOWS['I'] : null);
        const isOpen = hasAnyUnlocked ? state.isContractSelectionWindowOpen(currentPhaseTab, co) : false;
        const signedForTab = co.contracts?.[currentPhaseTab];
        const catalogForPhase = hasAnyUnlocked ? (typeof CONTRACTS_CATALOG_DEF !== 'undefined' ? CONTRACTS_CATALOG_DEF : []).filter(c => c.phase === currentPhaseTab) : [];

        // Estadísticas globales de contratos
        const allSignedContracts = Object.values(co.contracts || {}).filter(c => c && c.contractId);
        const signedContractsCount = allSignedContracts.length;
        const completedContractsCount = allSignedContracts.filter(c => c.status === 'CUMPLIDO').length;
        const failedContractsCount = allSignedContracts.filter(c => c.status === 'NO_CUMPLIDO').length;
        const inProgressContractsCount = allSignedContracts.filter(c => !c.status || (c.status !== 'CUMPLIDO' && c.status !== 'NO_CUMPLIDO')).length;

        let netImpact = 0;
        allSignedContracts.forEach(c => {
            if (c.status === 'CUMPLIDO') netImpact += (Number(c.reward) || 0);
            else if (c.status === 'NO_CUMPLIDO') netImpact -= (Number(c.penalty) || 0);
        });

        const contractsPerformanceBarHtml = `
        <div class="grid grid-cols-2 sm:grid-cols-4 gap-2">
            <div class="terminal-border p-2 sm:p-3 bg-black/60 border border-slate-800 rounded">
                <span class="text-[10px] font-mono uppercase text-slate-400 block font-bold leading-tight">Contratos Firmados</span>
                <span class="text-sm sm:text-lg font-orbitron font-bold text-white mt-0.5 block">${signedContractsCount} / 4</span>
                <span class="text-[10px] text-slate-400 font-mono leading-tight block">1 reto máx./fase</span>
            </div>
            <div class="terminal-border p-2 sm:p-3 bg-black/60 border border-slate-800 rounded">
                <span class="text-[10px] font-mono uppercase text-slate-400 block font-bold leading-tight">Contratos Cumplidos</span>
                <span class="text-sm sm:text-lg font-orbitron font-bold tabular-nums ${completedContractsCount > 0 ? 'text-mars-green' : 'text-slate-300'} mt-0.5 block">🏆 ${signedContractsCount > 0 ? `${completedContractsCount} / ${signedContractsCount}` : '0 firmados'}</span>
                <span class="text-[10px] text-slate-400 font-mono tabular-nums leading-tight block">${signedContractsCount > 0 ? Math.round((completedContractsCount / signedContractsCount) * 100) : 0}% de éxito</span>
            </div>
            <div class="terminal-border p-2 sm:p-3 bg-black/60 border border-slate-800 rounded">
                <span class="text-[10px] font-mono uppercase text-slate-400 block font-bold leading-tight">En Auditoría / Curso</span>
                <span class="text-sm sm:text-lg font-orbitron font-bold tabular-nums text-mars-pink-soft mt-0.5 block">⏳ ${inProgressContractsCount}</span>
                <span class="text-[10px] text-slate-400 font-mono leading-tight block">Pendientes de resolver</span>
            </div>
            <div class="terminal-border p-2 sm:p-3 bg-black/60 border border-slate-800 rounded">
                <span class="text-[10px] font-mono uppercase text-slate-400 block font-bold leading-tight">Impacto Neto Caja</span>
                <span style="color: ${netImpact >= 0 ? 'var(--mars-inline-ok-fg, #00ff66)' : 'var(--mars-inline-err-fg, #ff0055)'} !important;" class="text-sm sm:text-lg font-orbitron font-bold tabular-nums mt-0.5 block">${netImpact >= 0 ? '+' : ''}${netImpact.toFixed(0)} €v</span>
                <span class="text-[10px] text-slate-400 font-mono leading-tight block">Balance en cuenta</span>
            </div>
        </div>`;

        // Bloque de Patrocinio Oficial tras Fase I
        const sponsorAwarded = co.sponsorAwarded;
        const sponsorData = co.sponsorData || {};
        const sponsorAmount = state.getCompanySponsorAmount ? state.getCompanySponsorAmount(co) : (sponsorData.amount || 0);

        const tierStyles = {
            'ORO': 'style="color: var(--mars-tier-oro-fg, #FFD700) !important; border-color: var(--mars-tier-oro-bd, #FFD700) !important; background-color: var(--mars-tier-oro-bg, rgba(255, 215, 0, 0.15)) !important;"',
            'PLATA': 'style="color: var(--mars-tier-plata-fg, #E2E8F0) !important; border-color: var(--mars-tier-plata-bd, #E2E8F0) !important; background-color: var(--mars-tier-plata-bg, rgba(226, 232, 240, 0.15)) !important;"',
            'BRONCE': 'style="color: var(--mars-tier-bronce-fg, #CD7F32) !important; border-color: var(--mars-tier-bronce-bd, #CD7F32) !important; background-color: var(--mars-tier-bronce-bg, rgba(205, 127, 50, 0.15)) !important;"',
            'COBRE': 'style="color: var(--mars-tier-cobre-fg, #E04F33) !important; border-color: var(--mars-tier-cobre-bd, #E04F33) !important; background-color: var(--mars-tier-cobre-bg, rgba(224, 79, 51, 0.15)) !important;"',
            'COLABORADOR': 'style="color: var(--mars-tier-colab-fg, #00F0FF) !important; border-color: var(--mars-tier-colab-bd, #00F0FF) !important; background-color: var(--mars-tier-colab-bg, rgba(0, 240, 255, 0.15)) !important;"'
        };
        const sponsorStyle = sponsorAwarded ? (tierStyles[sponsorAwarded] || 'class="text-slate-300 border-slate-700 bg-slate-900"') : '';

        const sponsorStatusBanner = sponsorAwarded ? `
            <div class="terminal-border p-4 sm:p-5 mb-4 border-t-4 border-t-amber-400 bg-mars-card">
                <div class="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
                    <div class="flex items-center gap-3.5">
                        ${sponsorData.logo ? `<img src="${this.escapeHTML(sponsorData.logo)}" alt="Logo Patrocinador" width="48" height="48" loading="lazy" decoding="async" class="w-12 h-12 object-contain bg-black border border-slate-700 p-1 rounded-sm">` : `<span class="text-3xl">🥇</span>`}
                        <div>
                            <div class="flex items-center gap-2 flex-wrap">
                                <span class="text-[10px] font-mono uppercase tracking-wider text-amber-400 font-bold">Patrocinador Oficial Confirmado (Fase I)</span>
                                <span class="text-xs font-black uppercase border px-2 py-0.5 rounded-sm" ${sponsorStyle}>[NIVEL ${this.escapeHTML(sponsorAwarded)}]</span>
                            </div>
                            <h3 class="text-base sm:text-lg font-orbitron font-black text-white uppercase mt-0.5">${this.escapeHTML(sponsorData.name || 'Fondo Semilla Aeroespacial')}</h3>
                            <p class="text-xs text-slate-300">Capital concedido tras el micro-pitch en lengua inglesa para dotación de constitución.</p>
                        </div>
                    </div>
                    <div class="text-right sm:text-right w-full sm:w-auto border-t sm:border-t-0 border-slate-800 pt-2 sm:pt-0">
                        <span class="text-[10px] text-slate-400 font-mono uppercase block">Abono Registrado en Caja</span>
                        <span class="text-xl sm:text-2xl font-orbitron font-black text-mars-green tabular-nums">+${Number(sponsorAmount).toFixed(0)} €v</span>
                    </div>
                </div>
            </div>
        ` : `
            <div class="terminal-border px-3 py-2 mb-3 bg-slate-900/60 border border-slate-800 flex items-center justify-between gap-2 flex-wrap">
                <div class="flex items-center gap-2 min-w-0">
                    <span class="text-base shrink-0">🤝</span>
                    <span class="text-xs text-slate-200 font-mono truncate"><strong>Micro-Pitch Inglés:</strong> +100 a +500 €v</span>
                </div>
                <span class="text-[10px] font-mono text-amber-300 bg-amber-950/50 border border-amber-500/40 px-2 py-0.5 font-bold uppercase rounded shrink-0">⏳ En Evaluación</span>
            </div>
        `;

        const sponsorTiersDef = [
            { id: 'ORO', name: 'Nivel ORO', amount: 500, emoji: '🥇', colorHex: '#FFD700', perk: 'Dotación de patrocinio Nivel Oro' },
            { id: 'PLATA', name: 'Nivel PLATA', amount: 400, emoji: '🥈', colorHex: '#E2E8F0', perk: 'Dotación de patrocinio Nivel Plata' },
            { id: 'BRONCE', name: 'Nivel BRONCE', amount: 250, emoji: '🥉', colorHex: '#CD7F32', perk: 'Dotación de patrocinio Nivel Bronce' },
            { id: 'COBRE', name: 'Nivel COBRE', amount: 150, emoji: '🔶', colorHex: '#E04F33', perk: 'Dotación de patrocinio Nivel Cobre' },
            { id: 'COLABORADOR', name: 'Nivel COLABORADOR', amount: 100, emoji: '🤝', colorHex: '#00F0FF', perk: 'Dotación de patrocinio Nivel Colaborador' }
        ];

        const sponsorTiersGridHtml = `
            <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-2.5 mb-3">
                ${sponsorTiersDef.map(t => {
                    const isMyTier = sponsorAwarded === t.id;
                    const bgMap = {
                        'ORO': 'rgba(255, 215, 0, 0.14)',
                        'PLATA': 'rgba(226, 232, 240, 0.14)',
                        'BRONCE': 'rgba(205, 127, 50, 0.16)',
                        'COBRE': 'rgba(224, 79, 51, 0.16)',
                        'COLABORADOR': 'rgba(0, 240, 255, 0.14)'
                    };
                    const tierFgVarMap = {
                        ORO: 'var(--mars-tier-oro-fg, #FFD700)',
                        PLATA: 'var(--mars-tier-plata-fg, #E2E8F0)',
                        BRONCE: 'var(--mars-tier-bronce-fg, #CD7F32)',
                        COBRE: 'var(--mars-tier-cobre-fg, #E04F33)',
                        COLABORADOR: 'var(--mars-tier-colab-fg, #00F0FF)'
                    };
                    const tierFgCss = tierFgVarMap[t.id] || t.colorHex;
                    const cardStyle = isMyTier
                        ? `background: ${bgMap[t.id] || 'rgba(255, 215, 0, 0.2)'}; border: 2px solid ${t.colorHex}; --mars-glow-size: 25px; --mars-glow-color: ${t.colorHex}77;`
                        : `background: ${bgMap[t.id] || 'rgba(15, 23, 42, 0.7)'}; border: 1.5px solid ${t.colorHex}; --mars-glow-size: 10px; --mars-glow-color: ${t.colorHex}33;`;
                    return `
                    <div style="${cardStyle}" class="mars-tier-glow p-3 rounded flex flex-col justify-between transition-all">
                        <div>
                            <div class="flex items-center justify-between gap-1 mb-1.5">
                                <span class="text-xl">${t.emoji}</span>
                                ${isMyTier ? `
                                    <span style="background-color: ${t.colorHex}; color: ${['#CD7F32', '#E04F33', '#cd7f32', '#e04f33'].includes(String(t.colorHex || '')) ? '#ffffff' : '#000000'}; font-weight: 900;" class="text-[10px] uppercase px-1.5 py-0.5 font-mono rounded">CONCEDIDO</span>
                                ` : `
                                    <span class="text-[10px] font-mono uppercase text-slate-400">${sponsorAwarded ? 'Otro nivel' : 'En Juego'}</span>
                                `}
                            </div>
                            <h4 style="color: ${tierFgCss};" class="font-orbitron font-bold text-xs uppercase">${this.escapeHTML(t.name)}</h4>
                            <p class="text-[10px] text-slate-300 mt-1 leading-snug">${this.escapeHTML(t.perk)}</p>
                        </div>
                        <div class="mt-3 pt-2 border-t border-slate-800/80 text-right">
                            <span style="color: ${isMyTier ? 'var(--mars-inline-ok-fg, #00ff66)' : tierFgCss};" class="text-sm sm:text-base font-orbitron font-black tabular-nums">+${t.amount} €v</span>
                        </div>
                    </div>`;
                }).join('')}
            </div>`;

        const sponsorBenefitsHtml = `
            <div class="p-2.5 bg-cyan-950/20 border-l-2 border-cyan-400 text-[11px] text-slate-300 space-y-1">
                <strong class="text-cyan-300 uppercase font-mono block text-[10px]">Beneficios del Patrocinador:</strong>
                <p>1. <strong>Inyección en tesorería:</strong> Los fondos (€v) se abonan en la cuenta bancaria de la empresa.</p>
                <p>2. <strong>Reducción de Costes:</strong> El patrocinio reduce la factura de costes operativos de la empresa.</p>
            </div>`;

        const sponsorHtml = `
            <div class="mb-6 space-y-3">
                ${sponsorStatusBanner}
                ${sponsorAwarded ? `
                <details class="terminal-border bg-black/60 border border-slate-800 rounded">
                    <summary class="min-h-[44px] px-4 py-3 flex items-center justify-between gap-2 cursor-pointer select-none text-xs font-orbitron font-bold text-slate-200 hover:text-white">
                        <span>Ver los 5 niveles de patrocinio</span>
                        <span class="text-mars-cyan shrink-0">▾</span>
                    </summary>
                    <div class="p-4 pt-2 border-t border-slate-800/80">
                        ${sponsorTiersGridHtml}
                        ${sponsorBenefitsHtml}
                    </div>
                </details>` : `
                <div class="terminal-border p-4 bg-black/60 border border-slate-800">
                    <div class="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-2 mb-3 border-b border-slate-800/80 pb-2">
                        <div>
                            <span class="text-[10px] font-mono uppercase text-amber-400 font-bold">Inversores y Capital Semilla · Fase I</span>
                            <h3 class="text-xs sm:text-sm font-orbitron font-bold text-white uppercase mt-0.5">Escala Oficial de Premios de Patrocinio</h3>
                        </div>
                        <span class="text-[11px] font-mono text-slate-400">Micro-Pitch de Inglés</span>
                    </div>
                    ${sponsorTiersGridHtml}
                    ${sponsorBenefitsHtml}
                </div>`}
            </div>
        `;

        const wrapper = document.createElement('div');
        const subTabsHtml = `
        <div class="grid grid-cols-2 sm:flex sm:flex-wrap gap-1.5 sm:gap-2 border-b border-mars-border pb-3">
            <button type="button" onclick="ui.setContractsSubTab('contracts')" class="relative min-h-[44px] ${showContractAlertBadge ? 'pl-2 sm:pl-4 pr-7' : 'px-2 sm:px-4'} py-2 text-[10px] sm:text-xs font-orbitron font-bold uppercase rounded transition-colors flex items-center justify-center text-center leading-tight ${activeSubTab === 'contracts' ? 'bg-mars-cyan text-black' : 'bg-slate-900 border border-slate-700 text-slate-200 hover:border-mars-cyan'}">
                <span class="inline-flex items-center gap-1.5">${typeof marsIcon === 'function' ? marsIcon('file-signature', 'w-4 h-4') : ''}<span>Contratos</span></span>
                ${showContractAlertBadge ? `<span class="absolute top-1.5 right-1 inline-flex items-center justify-center bg-red-500 text-white text-[10px] font-black min-w-[20px] h-5 px-1.5 rounded-full leading-none shadow-sm ${hasUrgentUnsignedView ? 'animate-pulse' : ''}">${unsignedOpenPhasesView.length}</span>` : ''}
            </button>
            <button type="button" onclick="ui.setContractsSubTab('sponsors')" class="min-h-[44px] px-2 sm:px-4 py-2 text-[10px] sm:text-xs font-orbitron font-bold uppercase rounded transition-colors flex items-center justify-center text-center leading-tight ${activeSubTab === 'sponsors' ? 'bg-amber-400 text-black' : 'bg-slate-900 border border-slate-700 text-slate-200 hover:border-amber-400'}">
                <span class="inline-flex items-center gap-1.5">${typeof marsIcon === 'function' ? marsIcon('award', 'w-4 h-4') : ''}<span class="sm:hidden">Sponsors</span><span class="hidden sm:inline">Sponsors &amp; Dividendos</span></span>
            </button>
        </div>`;

        const divP2 = co.dividendHistory?.phase2 || null;
        const globalDivP2 = state.data?.dividendHistory?.phase2 || null;
        const formatDivAmt = (val) => {
            const num = Number(val || 0);
            return Number.isInteger(num) ? num.toFixed(0) : num.toFixed(2).replace('.', ',');
        };
        const activeDivScale = Array.isArray(globalDivP2?.scale) && globalDivP2.scale.length >= 6
            ? (globalDivP2.scale.length >= 7 ? globalDivP2.scale : [...globalDivP2.scale, 0])
            : [100, 90, 80, 60, 40, 20, 10];
        const divBadgeHtml = divP2
            ? `<span class="px-2.5 py-1 text-xs font-mono font-bold rounded bg-emerald-950/60 border border-emerald-400 text-emerald-300">+${formatDivAmt(divP2.amount)} €v (#${divP2.rank || '?'} General · ${this.escapeHTML(divP2.tierLabel || '')})</span>`
            : (globalDivP2?.distributedAt
                ? `<span class="px-2.5 py-1 text-xs font-mono font-bold rounded bg-slate-900 border border-slate-600 text-slate-300">Fase II cerrada · 0 €v (sin dividendo)</span>`
                : `<span class="px-2.5 py-1 text-xs font-mono font-bold rounded bg-slate-900 border border-slate-700 text-slate-300">Pendiente de cierre de Fase II</span>`);
        const dividendsSectionHtml = `
        <div class="terminal-border p-4 bg-mars-card border-t-4 border-t-emerald-400 space-y-2">
            <div class="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-2">
                <div>
                    <span class="text-[10px] font-mono uppercase text-emerald-400 font-bold">Liga Aeroespacial // Reparto de Cierre</span>
                    <h3 class="text-sm font-orbitron font-bold text-white uppercase flex items-center gap-1">${typeof marsIcon === 'function' ? marsIcon('coins', 'w-4 h-4 shrink-0') : ''}<span>Dividendos de Clasificación (Tope 100 €v)</span></h3>
                </div>
                ${divBadgeHtml}
            </div>
            <p class="text-xs text-slate-300">Al cierre de la Fase II, las empresas reciben dividendos según su puesto en la <strong>Clasificación General</strong> (los empates se reparten a medias).</p>
            <details class="bg-black/40 border border-slate-800 rounded text-xs">
                <summary class="min-h-[44px] px-3 py-2 flex items-center justify-between cursor-pointer text-emerald-300 font-bold select-none">
                    <span>Ver reparto por puestos</span>
                    <span>▾</span>
                </summary>
                <div class="px-3 pb-3 pt-1 border-t border-slate-800/80 grid grid-cols-2 sm:grid-cols-4 gap-1.5 font-mono text-[11px] text-slate-200">
                    <span>1.º: <strong class="text-mars-green">+${activeDivScale[0]} €v</strong></span>
                    <span>2.º: <strong class="text-mars-green">+${activeDivScale[1]} €v</strong></span>
                    <span>3.º: <strong class="text-mars-green">+${activeDivScale[2]} €v</strong></span>
                    <span>Top 25% (Cuarto alto): <strong class="text-mars-cyan">+${activeDivScale[3]} €v</strong></span>
                    <span>Mitad alta: <strong>+${activeDivScale[4]} €v</strong></span>
                    <span>Mitad baja: <strong>+${activeDivScale[5]} €v</strong></span>
                    <span>Resto: <strong>+${activeDivScale[6]} €v</strong></span>
                </div>
            </details>
        </div>`;

        let leagueTabHtml = '';
        if ((leagueOn || duelsOn) && activeSubTab === 'league') {
            const viewerIsTest = typeof gamification !== 'undefined' && gamification.isTestCompany(co, state.user.coId);
            const leagueSubSwitchHtml = (leagueOn && duelsOn) ? `
            <div class="flex flex-nowrap overflow-x-auto sm:flex-wrap sm:overflow-visible gap-2 pb-1">
                <button type="button" onclick="ui.setLeagueSubTab('ranking')" class="min-h-[44px] px-4 py-2 text-xs font-orbitron font-bold uppercase rounded shrink-0 whitespace-nowrap transition-colors inline-flex items-center gap-1 ${activeLeagueSubTab === 'ranking' ? 'bg-mars-cyan text-black' : 'bg-slate-900 border border-slate-700 text-slate-200 hover:border-mars-cyan'}">${typeof marsIcon === 'function' ? marsIcon('trophy', 'w-4 h-4') : ''}<span>Liga IGE</span></button>
                <button type="button" onclick="ui.setLeagueSubTab('duels')" class="min-h-[44px] px-4 py-2 text-xs font-orbitron font-bold uppercase rounded shrink-0 whitespace-nowrap transition-colors inline-flex items-center gap-1 ${activeLeagueSubTab === 'duels' ? 'bg-mars-cyan text-black' : 'bg-slate-900 border border-slate-700 text-slate-200 hover:border-mars-cyan'}">${typeof marsIcon === 'function' ? marsIcon('swords', 'w-4 h-4') : ''}<span>Duelos</span></button>
            </div>` : '';

            if (activeLeagueSubTab === 'duels') {
                leagueTabHtml = `${leagueSubSwitchHtml}${this.renderStudentDuelsSection(co, viewerIsTest)}`;
            } else {
            const myClass = String(co.classGroup || 'A').toUpperCase();
            const entries = Object.entries(state.data.companies || {})
                .filter(([cid, item]) => {
                    if (!item) return false;
                    const itemIsTest = typeof gamification !== 'undefined' && gamification.isTestCompany(item, cid);
                    if (viewerIsTest) return itemIsTest;
                    if (itemIsTest) return false;
                    if (leagueScope === 'class') return String(item.classGroup || 'A').toUpperCase() === myClass;
                    return true;
                })
                .map(([cid, item]) => {
                    const cm = item.cardMetrics || {};
                    const ige = Number(cm.igePublic ?? cm.ige ?? 0);
                    const bestE = Number(cm.bestE || 0);
                    const maxH = Number(cm.maxHeightMm || 0);
                    const tier = Number(cm.tierPublic ?? cm.tier ?? 1);
                    const mCount = Number(cm.medalsCount ?? item.medalsCount ?? 0);
                    const mTotal = Number(cm.activeMedalsTotal ?? 0);
                    const itemMedalsOn = (typeof gamification !== 'undefined' && gamification.isFeatureEnabled)
                        ? gamification.isFeatureEnabled('medals', state.data?.config, item, cid)
                        : mTotal > 0;
                    return { cid, item, ige, bestE, maxH, tier, mCount, mTotal, itemMedalsOn, igePrivate: cm.ige };
                })
                .sort((a, b) => (b.ige - a.ige) || (b.bestE - a.bestE) || (b.maxH - a.maxH) || String(a.item.name || a.cid).localeCompare(String(b.item.name || b.cid), 'es'));

            leagueTabHtml = `${leagueSubSwitchHtml}
            <div class="terminal-border bg-mars-card p-4 sm:p-5 border-t-4 border-t-emerald-400 space-y-4">
                <div class="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3">
                    <div>
                        <span class="text-[10px] font-mono uppercase text-emerald-400 font-bold">Parrilla Oficial // IGE 0–100</span>
                        <h3 class="text-base sm:text-lg font-orbitron font-black text-white uppercase flex items-center gap-1">${typeof marsIcon === 'function' ? marsIcon('trophy', 'w-5 h-5 shrink-0') : ''}<span>Clasificación Liga Aeroespacial</span></h3>
                        <p class="text-xs text-slate-300">${cardsOn ? 'Pulsa sobre cualquier startup para abrir el Anverso de su Carta Oficial.' : 'Clasificación agregada por Índice Global de Empresa (IGE).'}</p>
                    </div>
                    <div class="flex flex-wrap items-center gap-2">
                        <button type="button" onclick="ui.setLeagueScopeFilter('promo')" class="min-h-[44px] px-3.5 py-2 text-xs font-mono font-bold uppercase rounded ${leagueScope === 'promo' ? 'bg-mars-cyan text-black' : 'bg-slate-900 border border-slate-700 text-slate-300'}">Promoción</button>
                        <button type="button" onclick="ui.setLeagueScopeFilter('class')" class="min-h-[44px] px-3.5 py-2 text-xs font-mono font-bold uppercase rounded ${leagueScope === 'class' ? 'bg-mars-cyan text-black' : 'bg-slate-900 border border-slate-700 text-slate-300'}">Mi Clase (${this.escapeHTML(myClass)})</button>
                        ${(cardsOn || medalsOn) ? `<button type="button" onclick="ui.openCompanyCardModal('${this.escapeJsArg(state.user.coId)}', true)" class="min-h-[44px] px-3.5 py-2 bg-slate-900 border border-mars-cyan text-mars-cyan hover:bg-mars-cyan hover:text-black text-xs font-orbitron font-bold uppercase rounded transition-colors inline-flex items-center gap-1">${typeof marsIcon === 'function' ? marsIcon('award', 'w-4 h-4') : ''}<span>Mi Carta</span></button>` : ''}
                        ${co.cardMetrics ? `<button type="button" onclick="ui.openStudentIgeBreakdownModal('${this.escapeJsArg(state.user.coId)}')" class="min-h-[44px] px-3.5 py-2 bg-slate-900 border border-emerald-500/70 text-emerald-300 hover:bg-emerald-400 hover:text-black text-xs font-orbitron font-bold uppercase rounded transition-colors inline-flex items-center gap-1">${typeof marsIcon === 'function' ? marsIcon('bar-chart', 'w-4 h-4') : ''}<span>Mi IGE</span></button>` : ''}
                    </div>
                </div>
                <div class="overflow-x-auto max-h-[60dvh] overflow-y-auto border border-slate-800 rounded">
                    <table class="w-full text-left border-separate border-spacing-0 text-xs">
                        <thead class="sticky top-0 bg-slate-950 text-slate-300 font-mono uppercase text-[10px] z-10">
                            <tr>
                                <th class="p-2 md:p-3 whitespace-nowrap sticky top-0 bg-slate-950 border-b border-slate-700 z-10">#</th>
                                <th class="p-2 md:p-3 sticky top-0 bg-slate-950 border-b border-slate-700 z-10">Startup</th>
                                <th class="hidden md:table-cell p-3 sticky top-0 bg-slate-950 border-b border-slate-700 z-10">Clase</th>
                                <th class="hidden md:table-cell p-3 text-center sticky top-0 bg-slate-950 border-b border-slate-700 z-10">Nivel</th>
                                <th class="p-2 md:p-3 text-right whitespace-nowrap sticky top-0 bg-slate-950 border-b border-slate-700 z-10" title="IGE Público de la clasificación">IGE Púb.</th>
                                <th class="hidden md:table-cell p-3 text-right sticky top-0 bg-slate-950 border-b border-slate-700 z-10">Mejor E</th>
                                <th class="hidden md:table-cell p-3 text-right sticky top-0 bg-slate-950 border-b border-slate-700 z-10">Altura</th>
                                <th class="p-2 md:p-3 text-right whitespace-nowrap sticky top-0 bg-slate-950 border-b border-slate-700 z-10">Medallas</th>
                            </tr>
                        </thead>
                        <tbody class="divide-y divide-slate-800/80">
                            ${entries.length === 0 ? `<tr><td colspan="8" class="p-6 text-center text-slate-400 font-mono">Sin empresas registradas en este filtro.</td></tr>` : entries.map((row, idx) => {
                                const isOwn = row.cid === state.user.coId;
                                const tierMeta = (typeof gamification !== 'undefined' && gamification.getTierMeta) ? gamification.getTierMeta(row.tier) : { label: 'ACERO', badgeClass: 'bg-slate-800 border-slate-500 text-slate-200' };
                                const hLabel = row.maxH > 0 ? (row.maxH / 1000).toFixed(2) + ' m' : '--';
                                return `
                                <tr ${cardsOn ? `role="button" tabindex="0" aria-label="Ver carta de ${this.escapeAttr(row.item.name || row.cid)}" onclick="ui.openCompanyCardModal('${this.escapeJsArg(row.cid)}', ${isOwn})"` : ''} class="${cardsOn ? 'cursor-pointer hover:bg-slate-800/60' : ''} ${isOwn ? 'bg-cyan-950/30' : 'bg-black/40'} transition-colors">
                                    <td class="p-2 md:p-3 font-orbitron font-black whitespace-nowrap ${idx < 3 ? 'text-amber-400' : 'text-slate-300'}">#${idx + 1}</td>
                                    <td class="p-2 md:p-3 font-bold text-white min-w-0">
                                        <div class="flex items-center gap-2 min-w-0">
                                            ${this.renderCompanyAvatarHtml(row.item, 'w-7 h-7 sm:w-8 sm:h-8')}
                                            <div class="min-w-0 flex-1">
                                                <div class="truncate" style="max-width: min(36vw, 260px);">${this.escapeHTML(row.item.name || row.cid)}${isOwn ? ' <span class="text-[10px] text-mars-cyan font-mono">(Tú)</span>' : ''}</div>
                                                <div class="md:hidden text-[10px] font-mono font-normal text-slate-400 mt-0.5">Cls ${this.escapeHTML(row.item.classGroup || 'A')} · ${this.escapeHTML(tierMeta.label)}${row.bestE > 0 ? ` · E ${row.bestE.toFixed(2)}` : ''}${hLabel !== '--' ? ` · ${hLabel}` : ''}</div>
                                            </div>
                                        </div>
                                    </td>
                                    <td class="hidden md:table-cell p-3 font-mono text-slate-300">${this.escapeHTML(row.item.classGroup || 'A')}</td>
                                    <td class="hidden md:table-cell p-3 text-center"><span class="px-2 py-0.5 text-[10px] font-mono font-bold uppercase border rounded ${tierMeta.badgeClass}">${this.escapeHTML(tierMeta.label)}</span></td>
                                    <td class="p-2 md:p-3 text-right font-orbitron font-black text-white whitespace-nowrap">${row.ige.toFixed(1)}${(isOwn && row.igePrivate !== undefined && Number(row.igePrivate).toFixed(1) !== row.ige.toFixed(1)) ? `<span class="block text-[10px] font-mono font-normal text-mars-cyan">Carta: ${Number(row.igePrivate).toFixed(1)}</span>` : ''}</td>
                                    <td class="hidden md:table-cell p-3 text-right font-mono text-mars-cyan">${row.bestE > 0 ? row.bestE.toFixed(2) : '--'}</td>
                                    <td class="hidden md:table-cell p-3 text-right font-mono text-amber-300">${hLabel}</td>
                                    <td class="p-2 md:p-3 text-right font-mono text-amber-300 whitespace-nowrap">${(row.itemMedalsOn && row.mTotal > 0) ? `<span class="inline-flex items-center gap-1">${typeof marsIcon === 'function' ? marsIcon('medal', 'w-4 h-4 shrink-0') : ''}<span>${row.mCount}/${row.mTotal}</span></span>` : `<span class="sm:hidden inline-flex items-center gap-1">${typeof marsIcon === 'function' ? marsIcon('medal', 'w-4 h-4 shrink-0') : ''}<span>Próx.</span></span><span class="hidden sm:inline-flex items-center gap-1">${typeof marsIcon === 'function' ? marsIcon('medal', 'w-4 h-4 shrink-0') : ''}<span>Próximamente</span></span>`}</td>
                                </tr>`;
                            }).join('')}
                        </tbody>
                    </table>
                </div>
                <details class="bg-black/50 border border-slate-800 rounded p-2.5 text-xs">
                    <summary class="min-h-[44px] flex items-center justify-between cursor-pointer text-mars-cyan font-mono font-bold select-none">
                        <span class="inline-flex items-center gap-1">${typeof marsIcon === 'function' ? marsIcon('trending-up', 'w-4 h-4 shrink-0') : ''}<span>¿Cómo subir nuestro IGE y el nivel de nuestra Carta?</span></span>
                        <span class="shrink-0">▾</span>
                    </summary>
                    <div class="mt-2 pt-2 border-t border-slate-800 text-slate-300 font-sans space-y-1.5 leading-relaxed">
                        <p>• El <strong>IGE (0–100)</strong> combina 5 bloques: <strong>Técnico/Vuelos (25%)</strong>, <strong>Económico (20%)</strong>, <strong>Académico (20%)</strong>, <strong>Gobernanza y Cultura (20%)</strong> y <strong>Marca y Órbita. (15%)</strong>, menos posibles sanciones.</p>
                        <p>• Tu <strong>Carta</strong> evoluciona por 4 niveles —<strong>Acero</strong>, <strong>Cian (IGE ≥ 55 y barras ≥ 50)</strong>, <strong>Oro (IGE ≥ 72 y barras ≥ 65)</strong> y <strong>Élite (IGE ≥ 86 y barras ≥ 78)</strong>— según tu IGE y la barra más baja de los 5 departamentos (CEO, TEC, FIN, OPS, MKT): ¡las medallas ocultas suman +3 pts a la barra de su rol!</p>
                    </div>
                </details>
            </div>`;
            }
        }

        wrapper.innerHTML = activeSubTab === 'league'
            ? `<div class="space-y-4">${leagueTabHtml}</div>`
            : `
        <div class="space-y-5">
            <!-- Cabecera del Módulo -->
            <div class="terminal-border bg-mars-card p-5 sm:p-6 border-t-4 border-t-mars-cyan">
                <div class="flex flex-col md:flex-row justify-between items-start md:items-center gap-3">
                    <div>
                        <div class="flex items-center gap-2 mb-1">
                            <span class="px-2 py-0.5 text-[10px] font-orbitron font-bold uppercase bg-cyan-950/60 border border-cyan-400 text-cyan-300">Estrategia de Equipo</span>
                            <span class="text-xs text-slate-400 font-mono">[STARTUP: ${this.escapeHTML(co.name)}]</span>
                        </div>
                        <h2 class="text-xl sm:text-2xl font-orbitron font-black text-white uppercase tracking-tight flex items-center gap-2">
                            ${typeof marsIcon === 'function' ? marsIcon('rocket', 'w-5 h-5 shrink-0') : ''}<span>MI STARTUP · Contratos y Sponsors</span>
                        </h2>
                        <p class="text-xs text-slate-300 uppercase mt-0.5">
                            Retos comerciales y patrocinios de Micro-Pitch.
                        </p>
                    </div>
                    <div class="flex flex-wrap items-center gap-2 w-full md:w-auto justify-end">
                        ${(cardsOn || medalsOn) ? `<button type="button" onclick="ui.openCompanyCardModal('${this.escapeJsArg(state.user.coId)}', true)" class="min-h-[44px] px-3.5 py-2 bg-slate-900 border border-mars-cyan text-mars-cyan hover:bg-mars-cyan hover:text-black text-xs font-orbitron font-bold uppercase rounded transition-colors inline-flex items-center gap-1">${typeof marsIcon === 'function' ? marsIcon('award', 'w-4 h-4 shrink-0') : ''}<span>Mi Carta</span></button>` : ''}
                        <span class="text-xs font-mono text-slate-400 bg-black/60 border border-slate-700 px-3 py-2 inline-flex items-center gap-1">
                            ${isCEO ? (state.user?.role === 'AUXILIAR' ? `${typeof marsIcon === 'function' ? marsIcon('handshake', 'w-4 h-4 shrink-0') : ''}<span>Auxiliar · Firma CEO</span>` : `${typeof marsIcon === 'function' ? marsIcon('award', 'w-4 h-4 shrink-0') : ''}<span>Firma: CEO</span>`) : `${typeof marsIcon === 'function' ? marsIcon('handshake', 'w-4 h-4 shrink-0') : ''}<span>Equipo · Firma CEO</span>`}
                        </span>
                    </div>
                </div>
            </div>

            ${subTabsHtml}

            ${activeSubTab === 'sponsors' ? `
                <div id="contracts-sponsor-section" class="space-y-4">
                    ${sponsorHtml}
                    ${dividendsSectionHtml}
                </div>
            ` : `
            <!-- Rendimiento y Estadísticas de Contratos -->
            <details class="border border-slate-800 bg-slate-950/80 rounded mb-3">
                <summary class="min-h-[44px] px-3 py-2 flex items-center justify-between gap-2 cursor-pointer select-none text-xs font-mono text-slate-200 hover:text-mars-cyan">
                    <span class="inline-flex items-center gap-1">${typeof marsIcon === 'function' ? marsIcon('bar-chart', 'w-4 h-4 shrink-0') : ''}<span>Tu resumen de contratos · Impacto neto: <strong class="${netImpact >= 0 ? 'text-mars-green' : 'text-red-300'}">${netImpact >= 0 ? '+' : ''}${netImpact.toFixed(0)} €v</strong></span></span>
                    <span class="text-mars-cyan shrink-0">Ver ▾</span>
                </summary>
                <div class="p-3 pt-1 border-t border-slate-800/80">
                    ${contractsPerformanceBarHtml}
                </div>
            </details>

            ${sponsorAwarded ? `
            <div class="terminal-border px-3.5 py-2.5 bg-slate-950/90 border border-amber-400/50 flex flex-wrap items-center justify-between gap-2 rounded">
                <div class="flex items-center gap-2 text-xs">
                    <span class="px-2 py-0.5 text-[10px] font-orbitron font-black uppercase rounded border" ${sponsorStyle}>🏆 Patrocinio ${this.escapeHTML(sponsorAwarded)}</span>
                    <span class="text-mars-green font-mono font-bold">+${sponsorAmount} €v concedidos</span>
                </div>
                <button type="button" onclick="ui.setContractsSubTab('sponsors')" class="min-h-[44px] px-3 py-1.5 bg-slate-900 border border-amber-400/50 text-amber-300 hover:bg-amber-400 hover:text-black text-xs font-bold uppercase rounded transition-colors">
                    Ver Sponsors →
                </button>
            </div>` : ''}

            ${!hasAnyUnlocked ? (() => {
                const f1StartStr = winPhase1?.selectionStart
                    ? new Date(winPhase1.selectionStart).toLocaleString('es-ES', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' })
                    : '21/11/2026';
                return `
                <!-- Catálogo Clasificado / Anti-spoilers -->
                <div class="terminal-border p-6 sm:p-8 bg-slate-950 border-2 border-amber-500/50 text-center space-y-4">
                    <div class="inline-flex p-3 bg-amber-500/10 border border-amber-500/40 rounded-full text-3xl">
                        🔒
                    </div>
                    <div>
                        <h3 class="text-base sm:text-lg font-orbitron font-black text-amber-300 uppercase">
                            Licitaciones Comerciales Clasificadas
                        </h3>
                        <p class="text-xs sm:text-sm text-slate-300 max-w-xl mx-auto mt-2 leading-relaxed">
                            El catálogo oficial de licitaciones corporativas y contratos estratégicos de la Fase I estará disponible para el CEO a partir del <strong>${this.escapeHTML(f1StartStr)}</strong>.
                        </p>
                        <p class="text-[11px] text-slate-500 font-mono mt-1">
                            Las licitaciones de fases posteriores (Fases II, III y IV) se abrirán según la fecha y hora configuradas por Coordinación.
                        </p>
                    </div>
                    <div class="pt-2">
                        <span class="inline-block px-3.5 py-1.5 bg-amber-950/60 border border-amber-400 text-amber-300 font-mono text-xs font-bold uppercase tracking-wider">
                            📅 Apertura Fase I: ${this.escapeHTML(f1StartStr)}
                        </span>
                    </div>
                </div>`;
            })() : `
                <!-- Navegación por Fases Desbloqueadas -->
                <div class="flex flex-nowrap overflow-x-auto sm:flex-wrap sm:overflow-visible gap-2 border-b border-mars-border pb-2">
                    ${unlockedPhases.map(ph => {
                        const isTab = ph === currentPhaseTab;
                        const cSigned = co.contracts?.[ph];
                        let badge = '';
                        if (cSigned) {
                            const isTabCompleted = cSigned.status === 'CUMPLIDO';
                            const isTabFailed = cSigned.status === 'NO_CUMPLIDO';
                            const badgeStyle = isTab
                                ? (isTabCompleted
                                    ? 'background-color: var(--mars-inline-tab-bg, #05070f) !important; border: 1px solid var(--mars-inline-tab-bd, #05070f) !important; color: var(--mars-inline-tab-ok-fg, #4ade80) !important;'
                                    : (isTabFailed
                                        ? 'background-color: var(--mars-inline-tab-bg, #05070f) !important; border: 1px solid var(--mars-inline-tab-bd, #05070f) !important; color: var(--mars-inline-tab-err-fg, #ff66a8) !important;'
                                        : 'background-color: var(--mars-inline-tab-bg, #05070f) !important; border: 1px solid var(--mars-inline-tab-bd, #05070f) !important; color: var(--mars-inline-tab-cyan-fg, #00f0ff) !important;'))
                                : (isTabCompleted
                                    ? 'background-color: var(--mars-inline-ok-bg, rgba(0, 255, 102, 0.2)) !important; border: 1px solid var(--mars-inline-ok-bd, #00ff66) !important; color: var(--mars-inline-ok-fg, #00ff66) !important;'
                                    : (isTabFailed
                                        ? 'background-color: var(--mars-inline-err-bg, rgba(255, 0, 85, 0.2)) !important; border: 1px solid var(--mars-inline-err-bd, #ff0055) !important; color: var(--mars-inline-err-fg, #ff0055) !important;'
                                        : 'background-color: var(--mars-inline-cyan-bg, rgba(0, 240, 255, 0.16)) !important; border: 1px solid var(--mars-inline-cyan-bd, #00f0ff) !important; color: var(--mars-inline-cyan-fg, #67e8f9) !important;'));
                            const icon = isTabCompleted ? '✓' : (isTabFailed ? '✗' : (typeof marsIcon === 'function' ? marsIcon('clock', 'w-4 h-4 shrink-0') : ''));
                            badge = `<span style="${badgeStyle}" class="ml-1.5 text-[10px] px-1.5 py-0.5 rounded font-mono font-bold inline-flex items-center gap-1">${icon}<span class="hidden sm:inline">${this.escapeHTML(cSigned.company)}</span></span>`;
                        } else if (showContractAlertBadge && unsignedOpenPhasesView.includes(ph)) {
                            badge = `<span class="ml-1.5 inline-flex items-center justify-center bg-red-500 text-white text-[10px] font-black min-w-[20px] h-5 px-1.5 rounded-full leading-none shrink-0">1</span>`;
                        }
                        return `
                        <button type="button" onclick="ui.setContractsPhaseTab('${ph}')" class="relative min-h-[44px] px-4 py-2 text-xs font-bold uppercase transition-all flex items-center shrink-0 whitespace-nowrap ${isTab ? 'bg-mars-cyan text-black' : 'bg-slate-900 text-slate-200 hover:text-white border border-slate-800'}">
                            <span>Fase ${ph}</span>
                            ${badge}
                        </button>`;
                    }).join('')}
                </div>

                <!-- Estado único de la Ventana Temporal de Selección -->
                ${(() => {
                    const nowTs = Date.now();
                    const winStart = win && win.selectionStart ? new Date(win.selectionStart).getTime() : NaN;
                    const winEnd = win && win.selectionEnd ? new Date(win.selectionEnd).getTime() : NaN;
                    const isWithinDates = !isNaN(winStart) && !isNaN(winEnd) && (nowTs >= winStart && nowTs <= winEnd);
                    const isBudgetDelivered = this.isBudgetInitialDelivered(co);
                    const cwoView = (co.contractWindowOverrides && typeof co.contractWindowOverrides === 'object' && !Array.isArray(co.contractWindowOverrides)) ? co.contractWindowOverrides : null;
                    const ov = cwoView && cwoView[currentPhaseTab];
                    const ovUntil = ov ? (typeof state._parseSafeTs === 'function' ? state._parseSafeTs(ov.until) : Number(ov.until)) : 0;
                    const hasActiveOverride = Boolean(ov && ovUntil > nowTs);
                    const hasGlobalBypass = Boolean(win && win.bypassBudget);
                    const hasAnyBypass = Boolean((isWithinDates && hasGlobalBypass) || (hasActiveOverride && ov?.bypassBudget));
                    const winEndLabel = !isNaN(winEnd)
                        ? new Date(winEnd).toLocaleString('es-ES', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' })
                        : '27/11/2026 a las 23:59';

                    if (currentPhaseTab === 'I' && isWithinDates && !isBudgetDelivered && !co.unlockAllContracts && !hasAnyBypass) {
                        const isBudgetWaitingCeo = co.deliverables?.budgetInitial?.status === 'SUBMITTED_TO_CEO';
                        return `
                        <div class="terminal-border p-4 bg-amber-950/20 border border-amber-500/60 flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3">
                            <div>
                                <div class="flex items-center gap-2">
                                    <span class="inline-block w-2.5 h-2.5 rounded-full bg-amber-400"></span>
                                    <h4 class="font-orbitron font-bold text-xs sm:text-sm uppercase text-amber-300">
                                        ${isBudgetWaitingCeo ? '⏳ Presupuesto Inicial enviado · Turno del CEO' : 'Requisito Previo Obligatorio: Presupuesto Inicial Pendiente'}
                                    </h4>
                                </div>
                                <p class="text-xs text-slate-300 mt-0.5">
                                    ${isBudgetWaitingCeo
                                        ? 'Finanzas ya subió el Presupuesto Inicial. El <strong>CEO</strong> debe visarlo y elevarlo para desbloquear la firma de contratos.'
                                        : `Para poder suscribir un contrato comercial en esta Fase I, el departamento de Finanzas debe entregar previamente el <strong>Presupuesto Inicial de Economía</strong>. Ventana abierta hasta el <strong>${this.escapeHTML(winEndLabel)}</strong>.`}
                                </p>
                                <div class="mt-2">
                                    <button type="button" onclick="ui.modalReportInactivity()" class="min-h-[44px] px-3 py-1.5 text-xs font-mono text-red-300 border border-red-500/40 bg-red-950/30 hover:bg-red-900/50 hover:text-white rounded-sm transition-colors">¿Bloqueo prolongado? Buzón Confidencial de Equipo →</button>
                                </div>
                            </div>
                            <button type="button" onclick="ui.roleDeliverablesPhase='I'; ui.roleDeliverablesScope='ALL'; ui.navigate('role_deliverables', { section: 'deliverables' });" class="min-h-[44px] px-4 py-2 bg-amber-400 hover:bg-amber-300 text-black font-bold uppercase text-xs rounded font-orbitron shrink-0 transition-all flex items-center gap-1.5 shadow-lg shadow-amber-400/20">
                                ${typeof marsIcon === 'function' ? marsIcon('clipboard-list', 'w-4 h-4 shrink-0') : ''}<span>Ir a Entregables →</span>
                            </button>
                        </div>`;
                    }

                    const overrideLabel = hasActiveOverride ? new Date(ovUntil).toLocaleString('es-ES', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' }) : '';
                    const isBlockedByMissingBudget = Boolean(hasActiveOverride && !isOpen && currentPhaseTab === 'I' && !isBudgetDelivered && !hasAnyBypass);
                    const winCountdownTarget = hasActiveOverride ? ovUntil : (!isNaN(winEnd) ? winEnd : 0);
                    let winCountdownChip = '';
                    if (isOpen && winCountdownTarget > nowTs) {
                        const remH = Math.ceil((winCountdownTarget - nowTs) / 3600000);
                        const remD = Math.ceil((winCountdownTarget - nowTs) / 86400000);
                        winCountdownChip = remH <= 48
                            ? `<span class="px-2 py-0.5 text-[10px] font-mono font-bold bg-red-950/70 border border-mars-magenta/60 text-red-300 rounded shrink-0 inline-flex items-center gap-1">${typeof marsIcon === 'function' ? marsIcon('alert-triangle', 'w-4 h-4 shrink-0') : ''}<span>Cierra en ${Math.max(1, remH)} h</span></span>`
                            : `<span class="px-2 py-0.5 text-[10px] font-mono font-bold bg-emerald-950/60 border border-emerald-500/50 text-emerald-200 rounded shrink-0 inline-flex items-center gap-1">${typeof marsIcon === 'function' ? marsIcon('clock', 'w-4 h-4 shrink-0') : ''}<span>Cierra en ${remD} días</span></span>`;
                    }

                    const showUnsignedGuide = Boolean(!state.user?.admin && !signedForTab && unsignedOpenPhasesView.includes(currentPhaseTab) && !isBlockedByMissingBudget && isOpen);
                    if (showUnsignedGuide) {
                        const guideEndLabel = winCountdownTarget > 0
                            ? new Date(winCountdownTarget).toLocaleString('es-ES', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' })
                            : 'el cierre de ventana';
                        const isCeoRoleGuide = this.getEffectiveRole(co) === 'CEO';
                        const guideText = isCeoRoleGuide
                            ? `Ventana abierta (Fase ${this.escapeHTML(currentPhaseTab)}) · Elegid y firmad 1 contrato antes del ${this.escapeHTML(guideEndLabel)}.`
                            : `Contrato Fase ${this.escapeHTML(currentPhaseTab)} pendiente de firma · Avisa al CEO para firmarlo antes del ${this.escapeHTML(guideEndLabel)}.`;
                        return `
                        <div role="status" class="bg-red-950/60 border border-red-500/70 text-red-100 rounded-lg px-3.5 py-3 text-xs font-sans flex flex-wrap items-center justify-between gap-2">
                            <div class="flex items-center gap-2 min-w-0">
                                <span class="shrink-0 font-bold inline-flex items-center">${typeof marsIcon === 'function' ? marsIcon('unlock', 'w-4 h-4 shrink-0') : ''}</span>
                                <span>${guideText}</span>
                            </div>
                            <div class="flex items-center gap-2 shrink-0">
                                ${winCountdownChip}
                                ${co.unlockAllContracts ? `<span class="px-2 py-0.5 text-[10px] font-mono font-bold uppercase bg-amber-400 text-black rounded inline-flex items-center gap-1">${typeof marsIcon === 'function' ? marsIcon('flask', 'w-4 h-4 shrink-0') : ''}<span>Sandbox</span></span>` : ''}
                            </div>
                        </div>`;
                    }

                    return `
                    <div class="terminal-border p-3.5 bg-slate-950 border ${isOpen ? 'border-emerald-500/50 bg-emerald-950/10' : 'border-amber-500/40 bg-amber-950/10'} flex flex-col sm:flex-row justify-between items-start sm:items-center gap-2">
                        <div>
                            <div class="flex items-center gap-2 flex-wrap">
                                <span class="inline-block w-2.5 h-2.5 rounded-full ${isOpen ? 'bg-emerald-400' : 'bg-amber-400'}"></span>
                                <h4 class="font-orbitron font-bold text-xs sm:text-sm uppercase flex items-center gap-1 ${isOpen ? 'text-emerald-300' : 'text-amber-300'}">
                                    ${isBlockedByMissingBudget
                                        ? `${typeof marsIcon === 'function' ? marsIcon('lock', 'w-4 h-4 shrink-0') : ''}<span>Prórroga hasta ${this.escapeHTML(overrideLabel)} · Requiere Presupuesto Inicial</span>`
                                        : (isWithinDates && isOpen
                                            ? `${typeof marsIcon === 'function' ? marsIcon('unlock', 'w-4 h-4 shrink-0') : ''}<span>Ventana de selección abierta</span>`
                                            : (hasActiveOverride
                                                ? `${typeof marsIcon === 'function' ? marsIcon('unlock', 'w-4 h-4 shrink-0') : ''}<span>Prórroga individual (hasta ${this.escapeHTML(overrideLabel)})</span>`
                                                : (isOpen ? 'Ventana de selección abierta' : 'Ventana cerrada')))}
                                </h4>
                                ${winCountdownChip}
                            </div>
                            <p class="text-xs text-slate-300 mt-0.5">
                                ${isBlockedByMissingBudget
                                    ? 'Coordinación reabrió el plazo, pero en Fase I sigue siendo obligatorio entregar primero el Presupuesto Inicial de Economía.'
                                    : `${this.escapeHTML(win?.windowLabel || 'Configurado por Coordinación')}. 1 contrato por fase.`}
                            </p>
                        </div>
                        ${co.unlockAllContracts ? `
                            <span class="px-2.5 py-1 text-[10px] font-mono font-bold uppercase bg-amber-400 text-black border border-amber-300 rounded shrink-0 inline-flex items-center gap-1">
                                ${typeof marsIcon === 'function' ? marsIcon('flask', 'w-4 h-4 shrink-0') : ''}<span>Sandbox Pruebas</span>
                            </span>
                        ` : ''}
                    </div>`;
                })()}

                <!-- Chips de Referencia Táctica para comparar licitaciones -->
                ${(() => {
                    const freeContractBal = state.getFreeVirtualBalance ? state.getFreeVirtualBalance(co) : Number(co.balance || 0);
                    const bomContractCost = typeof state.calculateBomCost === 'function' ? state.calculateBomCost(co) : 0;
                    const bestContractE = co.cardMetrics?.bestE !== undefined
                        ? Number(co.cardMetrics.bestE) || 0
                        : (co.flightTests || []).filter(f => f && f.verified).reduce((mx, f) => Math.max(mx, Number(f.efficiency) || 0), 0);
                    return `
                    <div class="grid grid-cols-3 gap-2 text-center font-mono text-xs">
                        <div class="bg-black/60 border border-mars-green/40 p-2 rounded">
                            <span class="text-[10px] text-slate-400 uppercase block">Saldo Libre Real</span>
                            <strong class="text-mars-green">${freeContractBal.toFixed(2)} €v</strong>
                        </div>
                        <div class="bg-black/60 border border-mars-cyan/40 p-2 rounded">
                            <span class="text-[10px] text-slate-400 uppercase block">Coste de piezas</span>
                            <strong class="text-mars-cyan">${bomContractCost.toFixed(2)} €v</strong>
                        </div>
                        <div class="bg-black/60 border border-mars-yellow/40 p-2 rounded">
                            <span class="text-[10px] text-slate-400 uppercase block">Mejor Eficiencia</span>
                            <strong class="text-mars-yellow">${bestContractE > 0 ? bestContractE.toFixed(2) : '--'}</strong>
                        </div>
                    </div>`;
                })()}

                <!-- Contrato Actualmente Suscrito en esta Fase (si existe) -->
                ${signedForTab ? (() => {
                    const isSuccess = signedForTab.status === 'CUMPLIDO';
                    const isFailed = signedForTab.status === 'NO_CUMPLIDO';

                    let boxStyle = 'background-color: var(--mars-inline-cyan-tint, rgba(0, 240, 255, 0.07)); border: 2px solid var(--mars-inline-cyan-bd, #00f0ff); --mars-glow-size: 20px; --mars-glow-color: rgba(0, 240, 255, 0.2);';
                    let headerBorderStyle = 'border-bottom: 1px solid var(--mars-inline-cyan-bd, rgba(0, 240, 255, 0.4));';
                    let labelColorStyle = 'color: var(--mars-inline-cyan-fg, #67e8f9);';
                    let innerBoxStyle = 'background-color: var(--mars-inline-inner-bg, rgba(0, 0, 0, 0.7)); border: 1px solid var(--mars-inline-cyan-bd, rgba(0, 240, 255, 0.3));';

                    if (isSuccess) {
                        boxStyle = 'background-color: var(--mars-inline-ok-tint, rgba(0, 255, 102, 0.08)); border: 2px solid var(--mars-inline-ok-bd, #00ff66); --mars-glow-size: 25px; --mars-glow-color: rgba(0, 255, 102, 0.35);';
                        headerBorderStyle = 'border-bottom: 1px solid var(--mars-inline-ok-bd, rgba(0, 255, 102, 0.4));';
                        labelColorStyle = 'color: var(--mars-inline-ok-fg, #00ff66); --mars-glow-color: rgba(0, 255, 102, 0.4);';
                        innerBoxStyle = 'background-color: var(--mars-inline-inner-bg, rgba(0, 0, 0, 0.7)); border: 1px solid var(--mars-inline-ok-bd, rgba(0, 255, 102, 0.3));';
                    } else if (isFailed) {
                        boxStyle = 'background-color: var(--mars-inline-err-tint, rgba(255, 0, 85, 0.08)); border: 2px solid var(--mars-inline-err-bd, #ff0055); --mars-glow-size: 25px; --mars-glow-color: rgba(255, 0, 85, 0.35);';
                        headerBorderStyle = 'border-bottom: 1px solid var(--mars-inline-err-bd, rgba(255, 0, 85, 0.4));';
                        labelColorStyle = 'color: var(--mars-inline-err-fg, #ff0055); --mars-glow-color: rgba(255, 0, 85, 0.4);';
                        innerBoxStyle = 'background-color: var(--mars-inline-inner-bg, rgba(0, 0, 0, 0.7)); border: 1px solid var(--mars-inline-err-bd, rgba(255, 0, 85, 0.3));';
                    }

                    const catItemSigned = (typeof CONTRACTS_CATALOG_DEF !== 'undefined' ? CONTRACTS_CATALOG_DEF : []).find(x => x && x.id === signedForTab.contractId);
                    const signedDeptLabel = catItemSigned?.dept || signedForTab.dept || '';
                    const liveProg = (!isSuccess && !isFailed && typeof gamification !== 'undefined' && typeof gamification.evaluateContractProgress === 'function')
                        ? gamification.evaluateContractProgress(co, co.id || state.user?.coId, currentPhaseTab, state.data)
                        : null;
                    return `
                    <div style="${boxStyle}" class="terminal-border mars-contract-glow p-5 rounded">
                        <div style="${headerBorderStyle}" class="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-2 mb-3 pb-2">
                            <div>
                                <div class="flex flex-wrap items-center gap-2">
                                    <span style="${labelColorStyle}" class="mars-contract-text-glow text-[10px] font-orbitron font-bold uppercase tracking-widest inline-flex items-center gap-1">
                                        ${isSuccess ? `${typeof marsIcon === 'function' ? marsIcon('trophy', 'w-4 h-4 shrink-0') : ''}<span>CONTRATO OFICIAL COMPLETADO CON ÉXITO</span>` : (isFailed ? `${typeof marsIcon === 'function' ? marsIcon('alert-triangle', 'w-4 h-4 shrink-0') : ''}<span>CONTRATO OFICIAL RESUELTO CON PENALIZACIÓN</span>` : 'Contrato Oficial Activo')}
                                    </span>
                                    ${signedDeptLabel ? `<span class="px-2 py-0.5 text-[10px] font-mono font-bold uppercase bg-black/60 border border-slate-600 text-mars-cyan rounded">Lidera: ${this.escapeHTML(signedDeptLabel)}</span>` : ''}
                                </div>
                                <h3 class="text-base sm:text-lg font-orbitron font-black text-white uppercase mt-0.5">
                                    ${this.escapeHTML(signedForTab.company)} — ${this.escapeHTML(signedForTab.title)}
                                </h3>
                            </div>
                            <div class="flex items-center gap-2">
                                ${isSuccess ? `
                                    <span style="background-color: var(--mars-inline-ok-solid-bg, #00ff66); color: var(--mars-inline-ok-solid-fg, #000000); font-weight: 900; --mars-glow-size: 15px; --mars-glow-color: rgba(0,255,102,0.6);" class="mars-contract-glow px-3.5 py-1.5 text-xs uppercase font-orbitron rounded inline-flex items-center gap-1">
                                        ${typeof marsIcon === 'function' ? marsIcon('check-circle', 'w-4 h-4 shrink-0') : ''}<span>Cumplido (+${signedForTab.reward} €v Asignados)</span>
                                    </span>
                                ` : (isFailed ? `
                                    <span style="background-color: var(--mars-inline-err-solid-bg, #ff0055); color: #ffffff; font-weight: 900; --mars-glow-size: 15px; --mars-glow-color: rgba(255,0,85,0.6);" class="mars-contract-glow px-3.5 py-1.5 text-xs uppercase font-orbitron rounded inline-flex items-center gap-1">
                                        ${typeof marsIcon === 'function' ? marsIcon('x-circle', 'w-4 h-4 shrink-0') : ''}<span>No Cumplido (-${signedForTab.penalty} €v Penalizados)</span>
                                    </span>
                                ` : `
                                    <span style="background-color: var(--mars-inline-cyan-bg, rgba(0, 240, 255, 0.2)); border: 1px solid var(--mars-inline-cyan-bd, #00f0ff); color: var(--mars-inline-cyan-soft-fg, #cffafe); font-weight: bold;" class="px-3 py-1 text-xs uppercase font-mono rounded inline-flex items-center gap-1">
                                        ${typeof marsIcon === 'function' ? marsIcon('clock', 'w-4 h-4 shrink-0') : ''}<span>En Curso • ${liveProg?.mode === 'AUTO' ? 'Seguimiento Automático' : 'Revisión Docente'}</span>
                                    </span>
                                `)}
                            </div>
                        </div>
                        ${liveProg && liveProg.progressText ? `
                        <div class="mb-3 px-3 py-2 bg-black/50 border ${liveProg.needsSubsanacion ? 'border-red-500/80 bg-red-950/35' : 'border-mars-pink/40'} rounded text-xs font-mono flex flex-wrap items-center justify-between gap-2">
                            <span class="${liveProg.needsSubsanacion ? 'text-red-200' : 'text-mars-pink-soft'} inline-flex items-center gap-1">${typeof marsIcon === 'function' ? marsIcon('bar-chart', 'w-4 h-4 shrink-0') : ''}<span><strong>Progreso actual:</strong> ${this.escapeHTML(liveProg.progressText)}</span></span>
                            <div class="flex flex-wrap items-center gap-2">
                                ${liveProg.needsSubsanacion ? `<button type="button" onclick="${!state.user?.admin && this.getEffectiveRole(co) === 'CEO' ? `ui.navigate('dashboard', { anchorId: 'ceo-executive-tray' })` : `ui.navigate('role_deliverables', { section: 'deliverables', phase: '${this.escapeJsArg(currentPhaseTab)}' })`}" class="min-h-[44px] px-3 py-1 bg-red-600 hover:bg-red-500 text-white font-bold text-[11px] uppercase rounded inline-flex items-center gap-1">${typeof marsIcon === 'function' ? marsIcon('wrench', 'w-4 h-4 shrink-0') : ''}<span>Corregir ahora →</span></button>` : ''}
                                <span class="text-[10px] uppercase px-2 py-0.5 rounded inline-flex items-center gap-1 ${liveProg.needsSubsanacion ? 'bg-red-950/70 border border-red-400 text-red-200 font-bold' : 'bg-mars-pink/15 border border-mars-pink/40 text-mars-pink-soft'}">${liveProg.needsSubsanacion ? `${typeof marsDot === 'function' ? marsDot('red') : ''}<span>Subsanación solicitada</span>` : (liveProg.met ? '✓ Objetivo alcanzado' : 'En seguimiento')}</span>
                            </div>
                        </div>` : ''}
                        <div class="grid grid-cols-1 md:grid-cols-3 gap-4 text-xs">
                            <div class="md:col-span-2">
                                <span class="text-slate-400 font-bold uppercase block mb-0.5">Requisitos Operativos Exigidos:</span>
                                <p class="text-white leading-relaxed font-sans">${this.escapeHTML(typeof gamification !== 'undefined' && gamification.getContractRequirementsText ? gamification.getContractRequirementsText(catItemSigned || signedForTab, catItemSigned?.requirements || signedForTab.requirements) : (catItemSigned?.requirements || signedForTab.requirements))}</p>
                                <span class="text-slate-400 font-bold uppercase block mt-2 mb-0.5">Método de Verificación Docente:</span>
                                <p style="${isSuccess ? 'color: var(--mars-inline-ok-soft-fg, #5eead4) !important;' : (isFailed ? 'color: var(--mars-inline-err-soft-fg, #fca5a5) !important;' : 'color: var(--mars-inline-cyan-fg, #67e8f9) !important;')}" class="font-sans font-semibold">${this.escapeHTML(catItemSigned?.verification || signedForTab.verification)}</p>
                            </div>
                            <div style="${innerBoxStyle}" class="p-3 rounded flex flex-col justify-between">
                                <div>
                                    <span class="text-slate-400 font-bold uppercase block text-[10px]">Impacto en Tesorería:</span>
                                    <div class="flex justify-between items-center mt-1 font-mono font-bold">
                                        <span style="color: var(--mars-inline-ok-fg, #00ff66) !important;">+${signedForTab.reward} €v (Éxito)</span>
                                        <span style="color: var(--mars-inline-err-fg, #ff0055) !important;">-${signedForTab.penalty} €v (Fallo)</span>
                                    </div>
                                </div>
                                <div class="mt-3 pt-2 border-t border-slate-800 text-[10px] font-mono text-slate-400">
                                    <span>Firmado: ${this.escapeHTML(signedForTab.signedDate || '--')}</span><br>
                                    <span>Por: Dirección General (${this.escapeHTML(signedForTab.signedBy || 'CEO')})</span>
                                </div>
                            </div>
                        </div>
                    </div>`;
                })() : ''}

                <!-- Catálogo de Licitaciones de la Fase (Oculto automáticamente si ya hay contrato suscrito) -->
                ${!signedForTab ? `
                <div>
                    <div class="flex justify-between items-center mb-3">
                        <h3 class="font-orbitron font-bold text-white text-sm uppercase tracking-wider">
                            📑 Licitaciones Corporativas Disponibles • Fase ${currentPhaseTab} (${catalogForPhase.length} Opciones)
                        </h3>
                        <span class="text-xs text-slate-400 font-mono">Selección vinculante exclusiva: 1 por startup</span>
                    </div>
                    <div class="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                        ${catalogForPhase.map(c => {
                            const freeContractBal = state.getFreeVirtualBalance ? state.getFreeVirtualBalance(co) : Number(co.balance || 0);
                            const isThisSigned = signedForTab && signedForTab.contractId === c.id;
                            const hasOtherSigned = signedForTab && signedForTab.contractId !== c.id;
                            const autoContractIds = ['F1-C01', 'F1-C03', 'F1-C04', 'F1-C05', 'F1-C06', 'F2-C01', 'F2-C02', 'F2-C03', 'F2-C05', 'F3-C02', 'F3-C03', 'F3-C05', 'F4-C01', 'F4-C02', 'F4-C05'];
                            const isAutoEvalCtr = autoContractIds.includes(String(c.id || '').toUpperCase());
                            const myEffRoleCtr = this.getEffectiveRole(co);
                            const normDeptCtr = (d) => {
                                const up = String(d || '').toUpperCase();
                                if (up.includes('TECNIC') || up.includes('TÉCNIC') || up.includes('I+D')) return 'TECNICO';
                                if (up.includes('FINANZ')) return 'FINANZAS';
                                if (up.includes('MARKET')) return 'MARKETING';
                                if (up.includes('OPERACION') || up.includes('IA')) return 'OPERACIONES_IA';
                                if (up.includes('CEO') || up.includes('DIRECCI')) return 'CEO';
                                return up;
                            };
                            const isMyDeptLead = Boolean(!state.user?.admin && normDeptCtr(c.dept) === normDeptCtr(myEffRoleCtr));

                            let cardBorder = isMyDeptLead ? 'border-mars-cyan/70' : 'border-slate-800';
                            if (isThisSigned) cardBorder = 'border-2 border-mars-pink/60 bg-mars-pink/15';
                            else if (hasOtherSigned) cardBorder = 'border-slate-800/60 opacity-60 bg-black/40';

                            return `
                            <div class="terminal-border p-4 bg-mars-card ${cardBorder} flex flex-col justify-between transition-all hover:border-slate-700">
                                <div>
                                    ${isMyDeptLead ? `<div class="mb-2 px-2 py-1 bg-cyan-950/60 border border-mars-cyan/60 text-mars-cyan text-[10px] font-sans font-bold uppercase rounded">⭐ Tu departamento lidera este reto</div>` : ''}
                                    <div class="flex justify-between items-start gap-2 mb-2">
                                        <div class="min-w-0">
                                            <span class="text-[10px] font-mono font-bold text-mars-cyan uppercase tracking-wider block">${this.escapeHTML(c.dept)}</span>
                                            <h4 class="font-orbitron font-bold text-white text-sm uppercase mt-0.5 break-words">${this.escapeHTML(c.company)}</h4>
                                        </div>
                                        <div class="flex flex-col items-end gap-1 shrink-0">
                                            <span class="px-2 py-0.5 text-[10px] font-mono font-bold uppercase rounded border ${Number(c.penalty || 0) >= 140 ? 'bg-red-950/70 border-mars-magenta/60 text-red-300' : (Number(c.penalty || 0) >= 90 ? 'bg-amber-950/60 border-amber-500/50 text-amber-300' : 'bg-emerald-950/50 border-emerald-500/40 text-emerald-300')}">${Number(c.penalty || 0) >= 140 ? '🔥 Riesgo Alto' : (Number(c.penalty || 0) >= 90 ? '⚡ Riesgo Medio' : '🛡️ Riesgo Moderado')}</span>
                                            <span class="px-2 py-0.5 text-[10px] font-sans font-bold rounded border ${isAutoEvalCtr ? 'bg-cyan-950/60 border-cyan-500/50 text-cyan-200' : 'bg-mars-pink/15 border-mars-pink/60 text-mars-pink-soft'}">${isAutoEvalCtr ? '🤖 Evaluación automática' : '👁️ Valoración del jurado'}</span>
                                            ${isThisSigned ? `
                                                <span class="px-2 py-0.5 text-[10px] bg-mars-pink text-black font-black uppercase font-orbitron">Suscrito</span>
                                            ` : ''}
                                        </div>
                                    </div>
                                    <h5 class="text-xs font-bold text-slate-200 uppercase mb-2 leading-snug">${this.escapeHTML(c.title)}</h5>
                                    <p class="text-xs text-slate-300 leading-relaxed font-sans mb-3">
                                        ${this.escapeHTML(typeof gamification !== 'undefined' && gamification.getContractRequirementsText ? gamification.getContractRequirementsText(c, c.requirements) : c.requirements)}
                                    </p>
                                    ${(freeContractBal - Number(c.penalty || 0) <= 0) ? `
                                        <div class="mb-2 px-2.5 py-1 bg-red-950/60 border border-mars-magenta/60 text-red-300 text-[11px] font-mono font-bold rounded">
                                            ⚠️ Riesgo Números Rojos si incumples (${(freeContractBal - Number(c.penalty || 0)).toFixed(2)} €v)
                                        </div>` : ''}
                                    <details class="mb-3 text-xs text-slate-300">
                                        <summary class="min-h-[44px] inline-flex items-center gap-1 cursor-pointer text-mars-cyan font-semibold select-none">ℹ️ Cómo se comprueba ▾</summary>
                                        <p class="pb-1 text-slate-300 leading-snug">${this.escapeHTML(c.verification)}</p>
                                    </details>
                                </div>
                                <div>
                                    <div class="flex justify-between items-center py-2 px-3 bg-black border border-slate-800 ${isCEO ? 'mb-3' : ''} text-xs font-mono font-bold">
                                        <span class="text-emerald-400">Si cumples: +${c.reward} €v</span>
                                        <span class="text-red-300">Si fallas: -${c.penalty} €v</span>
                                    </div>
                                    ${(isThisSigned || hasOtherSigned || isCEO) ? `<div>
                                        ${isThisSigned ? `
                                            <button type="button" disabled class="w-full min-h-[44px] bg-mars-pink/15 border border-mars-pink/60 text-mars-pink-soft text-xs font-bold uppercase font-mono cursor-default">
                                                ✓ Contrato en Vigor
                                            </button>
                                        ` : (hasOtherSigned ? `
                                            <button type="button" disabled class="w-full min-h-[44px] bg-slate-900 text-slate-600 border border-slate-800 text-xs font-bold uppercase font-mono cursor-not-allowed">
                                                🔒 No Disponible
                                            </button>
                                        ` : (isOpen ? `
                                            <button type="button" onclick="ui.modalConfirmSignContract('${this.escapeJsArg(c.id)}')" class="w-full min-h-[44px] bg-mars-cyan hover:bg-white text-black font-black text-xs uppercase tracking-wider transition-all shadow-[0_0_10px_rgba(0,240,255,0.25)]">
                                                ✍️ Firmar contrato
                                            </button>
                                        ` : (() => {
                                            const cwoBtn = (co.contractWindowOverrides && typeof co.contractWindowOverrides === 'object' && !Array.isArray(co.contractWindowOverrides)) ? co.contractWindowOverrides : null;
                                            const ovBtn = cwoBtn && cwoBtn[currentPhaseTab];
                                            const ovBtnUntil = ovBtn ? (typeof state._parseSafeTs === 'function' ? state._parseSafeTs(ovBtn.until) : Number(ovBtn.until)) : 0;
                                            const hasBypassBtn = Boolean((win && win.bypassBudget) || (ovBtn && ovBtnUntil > Date.now() && ovBtn.bypassBudget));
                                            const needsBudgetMsg = (currentPhaseTab === 'I' && !this.isBudgetInitialDelivered(co) && !co.unlockAllContracts && !hasBypassBtn);
                                            return `
                                            <button type="button" disabled class="w-full min-h-[44px] bg-slate-900 border border-slate-800 text-amber-400/80 text-xs font-bold uppercase font-mono cursor-not-allowed">
                                                ${needsBudgetMsg ? '⏳ Requiere Presupuesto inicial (Finanzas)' : '🔒 Ventana Cerrada'}
                                            </button>`;
                                        })()))}
                                    </div>` : ''}
                                </div>
                            </div>`;
                        }).join('')}
                    </div>
                </div>
                ` : `
                <div class="terminal-border p-4 bg-slate-900/40 border border-slate-800 text-center rounded flex flex-col sm:flex-row items-center justify-center gap-2">
                    <span class="text-xs font-mono text-slate-400 uppercase">
                        🔒 Licitación única formalizada para la Fase ${currentPhaseTab}. El catálogo de ofertas queda cerrado para mantener el compromiso corporativo.
                    </span>
                </div>
                `}
            `}
            `}
        </div>`;

        el.appendChild(wrapper);
    },

    modalConfirmSignContract(contractId) {
        const contract = (typeof CONTRACTS_CATALOG_DEF !== 'undefined' ? CONTRACTS_CATALOG_DEF : []).find(c => c.id === contractId);
        if (!contract) return;
        const co = state.data?.companies?.[state.user?.coId];
        const freeNow = co ? ((typeof state.getFreeVirtualBalance === 'function') ? state.getFreeVirtualBalance(co) : Number(co.balance || 0)) : 0;
        const balSuccess = freeNow + Number(contract.reward || 0);
        const balFail = freeNow - Number(contract.penalty || 0);

        const body = `
        <div class="space-y-4">
            <div class="p-3 bg-cyan-950/30 border border-cyan-500/40 text-xs">
                <span class="text-[10px] font-mono text-cyan-300 uppercase font-bold">[${this.escapeHTML(contract.id)}] Fase ${this.escapeHTML(contract.phase)}</span>
                <h4 class="font-orbitron font-bold text-white text-sm uppercase mt-0.5">${this.escapeHTML(contract.company)} — ${this.escapeHTML(contract.title)}</h4>
            </div>

            <div class="text-xs text-slate-300 space-y-2">
                <p><strong>Compromiso irreversible:</strong> Al firmar este reto comercial, la startup se compromete a cumplir estos requisitos en la Fase ${this.escapeHTML(contract.phase)}:</p>
                <div class="p-3 bg-black border border-slate-800 font-sans text-white text-xs leading-relaxed">
                    "${this.escapeHTML(typeof gamification !== 'undefined' && gamification.getContractRequirementsText ? gamification.getContractRequirementsText(contract, contract.requirements) : contract.requirements)}"
                </div>
                <p class="text-slate-400 italic">Verificación por Claustro: ${this.escapeHTML(contract.verification)}</p>
            </div>

            <div class="grid grid-cols-2 gap-3 text-center font-mono text-xs">
                <div class="p-2.5 bg-emerald-950/40 border border-emerald-500/40 text-emerald-300">
                    <span class="block text-[10px] text-slate-400 uppercase font-sans">Recompensa al Cumplir</span>
                    <strong class="text-base text-emerald-400">+${contract.reward} €v</strong>
                    <span class="block text-[11px] text-emerald-200 mt-0.5">Saldo tras éxito: ${balSuccess.toFixed(2)} €v</span>
                </div>
                <div class="p-2.5 bg-red-950/40 border border-mars-magenta/40 text-red-300">
                    <span class="block text-[10px] text-slate-400 uppercase font-sans">Penalización al Incumplir</span>
                    <strong class="text-base text-red-300">-${contract.penalty} €v</strong>
                    <span class="block text-[11px] ${balFail <= 0 ? 'text-red-300 font-bold' : 'text-slate-300'} mt-0.5">Saldo tras fallo: ${balFail.toFixed(2)} €v</span>
                </div>
            </div>

            <div class="p-3 bg-amber-950/30 border border-amber-500/50 text-xs text-amber-200">
                ⚠️ <strong>Compromiso irreversible:</strong> La firma de este contrato comercial es <strong>única y definitiva</strong> durante toda la fase.
            </div>
        </div>`;

        const actions = `<button type="button" onclick="ui.executeSignContract('${this.escapeJsArg(contract.id)}')" class="w-full sm:w-auto min-h-[44px] bg-mars-cyan text-black hover:bg-white font-black text-xs px-5 py-2.5 uppercase tracking-wider transition-all shadow-[0_0_10px_rgba(0,240,255,0.3)] inline-flex items-center justify-center gap-1">${typeof marsIcon === 'function' ? marsIcon('file-signature', 'w-4 h-4') : ''}<span>Confirmar y Firmar</span></button>`;
        this.showModal(`FIRMA VINCULANTE DE CONTRATO COMERCIAL`, body, actions);
    },

    async executeSignContract(contractId) {
        if (!state.user || !state.user.coId) return;
        const lockKey = 'sign-contract-' + state.user.coId;
        if (this.acquireActionLock && !this.acquireActionLock(lockKey, 15000)) return;
        try {
            const res = await state.signCommercialContract(state.user.coId, contractId);
            if (res && res.ok) {
                this.closeModal();
                this.notify("✅ Contrato firmado y activado para esta fase.", "success");
                this.render();
            } else {
                this.notify("❌ " + (res?.error || "Error al suscribir contrato"), "error");
            }
        } finally {
            if (typeof this.releaseActionLock === 'function') this.releaseActionLock(lockKey);
        }
    },

    getStudentHomeTools(co, effectiveRole) {
        const isAux = (state.user?.role === 'AUXILIAR');
        const auxDept = co?.auxRoleDept || '';
        const roleKey = (effectiveRole === 'OPERACIONES') ? 'OPERACIONES_IA' : String(effectiveRole || 'CEO').toUpperCase();
        const phaseInfo = (typeof this.getCurrentPhaseInfo === 'function') ? this.getCurrentPhaseInfo() : { key: 'I' };
        const defs = typeof DELIVERABLES_DEF !== 'undefined' ? DELIVERABLES_DEF : [];
        const phaseDocs = defs.filter(d => (this.getDeliverablePhase ? this.getDeliverablePhase(d.key) : d.phase) === phaseInfo.key);
        const phaseDone = phaseDocs.filter(d => {
            const st = String(co?.deliverables?.[d.key]?.status || '').toUpperCase();
            return ['DELIVERED_TO_TEACHER', 'DOCENTE_REVIEW_DELIVERABLE', 'REVIEWED', 'ACCEPTED', 'GRADED', 'APPROVED'].includes(st);
        }).length;

        const toolsByRole = {
            CEO: () => {
                const ceoPendingHome = (typeof this.getCeoPendingSummary === 'function') ? this.getCeoPendingSummary(co) : null;
                const pendingVisados = ceoPendingHome
                    ? ceoPendingHome.badgeCount
                    : (defs.filter(d => co?.deliverables?.[d.key]?.status === 'SUBMITTED_TO_CEO').length
                        + (co?.marketingCampaigns || []).reduce((acc, c) => acc + (c?.executedActions || []).filter(a => a && a.status === 'PENDIENTE_CEO').length, 0)
                        + (co?.brandApproval?.status === 'PENDIENTE_CEO' ? 1 : 0));
                const licenseStHome = String(co?.launchLicense?.status || '').toUpperCase();
                const hasLicense = (licenseStHome === 'APROBADA' || co?.deliverables?.aesa_license?.status === 'APROBADO');
                const licenseBadgeHome = hasLicense
                    ? '✓ Activo'
                    : (licenseStHome === 'PENDIENTE_DOCENTE' ? 'En revisión' : (licenseStHome === 'DENEGADA' ? 'Corregir' : '50 €v'));
                const licenseActionHome = hasLicense
                    ? `ui.exportAesaLicensePDF ? ui.exportAesaLicensePDF('${this.escapeJsArg(co?.id || '')}') : ui.navigate('resolutions', { subTab: 'gestiones', anchorId: 'aesa-license-tramite-panel' })`
                    : "ui.modalLaunchLicense()";
                const openCtrPhases = (typeof state.getOpenContractWindowPhases === 'function')
                    ? state.getOpenContractWindowPhases(co, { ignoreBudgetGate: true })
                    : ((typeof state.isContractSelectionWindowOpen === 'function' && state.isContractSelectionWindowOpen(phaseInfo.key, co)) ? [phaseInfo.key] : []);
                const signableCtrPhases = (typeof state.getOpenContractWindowPhases === 'function')
                    ? state.getOpenContractWindowPhases(co, { ignoreBudgetGate: false }).filter(ph => !(co?.contracts && co.contracts[ph] && co.contracts[ph].contractId))
                    : openCtrPhases.filter(ph => !(co?.contracts && co.contracts[ph] && co.contracts[ph].contractId));
                const isCtrOpen = openCtrPhases.length > 0;
                const unsignedCtrPhases = openCtrPhases.filter(ph => !(co?.contracts && co.contracts[ph] && co.contracts[ph].contractId));
                const isCtrUrgent = signableCtrPhases.some(ph => typeof state.isContractWindowUrgent === 'function' && state.isContractWindowUrgent(ph, co));
                const signedPhasesFallback = Object.keys(co?.contracts || {}).filter(ph => co.contracts[ph] && co.contracts[ph].contractId);
                const targetCtrPhase = unsignedCtrPhases.includes(phaseInfo.key)
                    ? phaseInfo.key
                    : (unsignedCtrPhases[0] || (openCtrPhases.includes(phaseInfo.key) ? phaseInfo.key : (co?.contracts?.[phaseInfo.key]?.contractId ? phaseInfo.key : (openCtrPhases[0] || signedPhasesFallback[signedPhasesFallback.length - 1] || phaseInfo.key))));
                const signedCtr = co?.contracts?.[targetCtrPhase];
                const hasSignedCtr = Boolean(signedCtr && signedCtr.contractId);
                const needsBudgetI = (targetCtrPhase === 'I' && !hasSignedCtr && typeof state.isBudgetInitialDelivered === 'function' && !state.isBudgetInitialDelivered(co) && !(state.getContractWindow && state.getContractWindow('I')?.bypassBudget));
                const ctrHomeBadge = hasSignedCtr
                    ? (signedCtr.status === 'CUMPLIDO' ? '✓ Cumplido' : (signedCtr.status === 'NO_CUMPLIDO' ? 'No cumplido' : 'En curso'))
                    : (needsBudgetI ? 'Falta Presupuesto' : (isCtrOpen ? `Abierta · F-${targetCtrPhase}` : `Fase ${targetCtrPhase}`));
                const ctrMoneyParts = [];
                if (hasSignedCtr && signedCtr.reward != null && signedCtr.reward !== '' && Number.isFinite(Number(signedCtr.reward))) ctrMoneyParts.push(`+${Number(signedCtr.reward)}`);
                if (hasSignedCtr && signedCtr.penalty != null && signedCtr.penalty !== '' && Number.isFinite(Number(signedCtr.penalty))) ctrMoneyParts.push(`-${Number(signedCtr.penalty)}`);
                const ctrMoneyStr = ctrMoneyParts.length > 0 ? ` (${ctrMoneyParts.join('/')} €v)` : '';
                const ctrHomeDesc = hasSignedCtr
                    ? `${signedCtr.company || 'Contrato'} — ${signedCtr.title || ('Fase ' + targetCtrPhase)}${ctrMoneyStr}`
                    : 'Elige y sigue el reto de fase';
                const phaseKeyCeo = String(phaseInfo.key || 'I').toUpperCase();
                const duelsOnCeo = Boolean(co && typeof gamification !== 'undefined' && gamification.isFeatureEnabled && gamification.isFeatureEnabled('duels', state.data?.config, co, co.id));
                const leagueOnCeo = Boolean(co && typeof gamification !== 'undefined' && gamification.isFeatureEnabled && gamification.isFeatureEnabled('league', state.data?.config, co, co.id));
                const fcCeo = state.data?.finalContest || {};
                const finSetCeo = (typeof this.getContestFinalistIdSet === 'function') ? this.getContestFinalistIdSet(fcCeo) : new Set();
                const isFinCeo = Boolean(co?.id && finSetCeo.has(String(co.id)));
                const isInsOpenCeo = (typeof state.isContestInsurancePurchaseOpen === 'function') ? state.isContestInsurancePurchaseOpen(fcCeo) : Boolean(fcCeo?.insuranceConfig?.open);
                const hasInsCeo = Boolean(co?.contestInsurance);

                let dynamicSlot2 = { id: 'aesa', iconKey: 'rocket', icon: '🛫', title: 'Permiso de Vuelo (AESA)', desc: hasLicense ? 'Descargar licencia oficial en PDF' : 'Licencia de lanzamiento', badge: licenseBadgeHome, action: licenseActionHome };
                if (phaseKeyCeo === 'V') {
                    const insBadgeCeo = hasInsCeo ? '✓ Cubiertos' : (isFinCeo ? (isInsOpenCeo ? '🟢 Abierta' : 'Cerrada') : 'Solo Finalistas');
                    const insActionCeo = (isFinCeo && (isInsOpenCeo || hasInsCeo))
                        ? "ui.navigate('dashboard', { anchorId: 'contest-insurance-card' })"
                        : "ui.showContestInsuranceInfoModal('notice', false)";
                    dynamicSlot2 = {
                        id: 'insurance',
                        iconKey: 'shield-check',
                        icon: '🛡️',
                        title: 'Seguro de 2.º Lanzamiento',
                        desc: hasInsCeo ? 'Póliza activa para Ronda 2' : (isFinCeo && isInsOpenCeo ? 'Ventana abierta antes de lanzar' : 'Cobertura opcional Gala Final'),
                        badge: insBadgeCeo,
                        action: insActionCeo
                    };
                } else if ((phaseKeyCeo === 'III' || phaseKeyCeo === 'IV') && hasLicense) {
                    if (duelsOnCeo) {
                        const isTestCoDuel = Boolean(co?.isTestCompany || String(co?.classGroup || '').toUpperCase() === 'TEST' || String(co?.id || '').startsWith('TEST-'));
                        const duelScopeKey = (typeof gamification !== 'undefined' && typeof gamification.getDuelScopeKeyForCompany === 'function')
                            ? gamification.getDuelScopeKeyForCompany(co, co?.id)
                            : (isTestCoDuel ? 'test' : 'promo');
                        const duelWindows = Array.isArray(state.data?.duels?.scopes?.[duelScopeKey]?.windows)
                            ? state.data.duels.scopes[duelScopeKey].windows.filter(w => w && typeof w === 'object')
                            : [];
                        const hasOpenDuelWin = duelWindows.some(w => {
                            const effSt = (typeof gamification !== 'undefined' && typeof gamification.getDuelWindowEffectiveStatus === 'function')
                                ? gamification.getDuelWindowEffectiveStatus(w)
                                : String(w.effectiveStatus || w.status || '').toUpperCase();
                            return effSt === 'OPEN';
                        });
                        const duelsBadgeHome = hasOpenDuelWin ? 'En curso' : (duelWindows.length > 0 ? 'Cerrado' : 'Próximamente');
                        dynamicSlot2 = {
                            id: 'duels',
                            iconKey: 'swords',
                            icon: '⚔️',
                            title: `Duelos Fase ${phaseKeyCeo}`,
                            desc: 'Clasificación y retos de tu división',
                            badge: duelsBadgeHome,
                            action: "ui.openStudentLeagueView('duels')"
                        };
                    } else if (leagueOnCeo) {
                        dynamicSlot2 = {
                            id: 'league',
                            iconKey: 'trophy',
                            icon: '🏆',
                            title: 'Liga Aeroespacial',
                            desc: 'Clasificación global (IGE)',
                            badge: 'Ranking',
                            action: "ui.openStudentLeagueView('ranking')"
                        };
                    }
                }

                const items = [
                    { id: 'tray', iconKey: 'inbox', icon: '📥', title: 'Bandeja de Visados', desc: 'Revisa y eleva entregas del equipo', badge: pendingVisados > 0 ? `${pendingVisados} pend.` : 'Al día', action: "ui.navigate('dashboard', { anchorId: 'ceo-executive-tray' })" },
                    dynamicSlot2
                ];
                if (isCtrOpen || hasSignedCtr) {
                    items.push({ id: 'contracts', iconKey: 'file-signature', icon: '🤝', title: hasSignedCtr ? `Contrato F-${targetCtrPhase}` : 'Contratos Comerciales', desc: ctrHomeDesc, badge: ctrHomeBadge, alertCount: signableCtrPhases.length, alertUrgent: isCtrUrgent, action: `ui.contractsPhaseTab='${this.escapeJsArg(targetCtrPhase)}'; ui.navigate('contracts', { subTab: 'contracts' })` });
                } else if (!isAux) {
                    items.push({ id: 'aux', iconKey: 'users', icon: '👥', title: 'Gestionar Auxiliar', desc: auxDept ? `Vinculado a ${auxDept.replace('_', ' ')}` : 'Asignar departamento al 6.º socio', badge: auxDept ? 'Activo' : 'Opcional', action: "ui.modalCreateAuxRole()" });
                }
                return items;
            },
            TECNICO: () => {
                const cartN = (co?.cart || []).length;
                const bomKeys = Array.isArray(co?.bom) ? co.bom : [];
                let bomN = 0;
                (co?.orders || []).filter(o => o && (o.status === 'EJECUTADO' || o.status === 'PARCIAL_EJECUTADO' || ((o.status === 'APROBADO_FINANZAS' || o.status === 'APROBADO_DOCENTE') && o.partialExecuted))).forEach(o => {
                    (o.items || []).forEach((item, idx) => {
                        if (!item) return;
                        if (o.status !== 'EJECUTADO' && item.executed !== true) return;
                        const isB2BItem = ['VENDIDO', 'EN_VENTA', 'EN_ADUANA', 'PENDIENTE_FINANZAS', 'RECHAZADO_FINANZAS'].includes(item.b2bStatus);
                        if (!isB2BItem && bomKeys.includes(`${o.id}-${idx}`)) bomN++;
                    });
                });
                const flightsN = (co?.flightTests || []).filter(f => f && f.verified).length;
                const otherB2bN = (state.data?.b2bMarket || []).filter(o => o && (!o.status || o.status === 'EN_VENTA') && o.sellerCoId !== co?.id).length;
                const marketBadge = cartN > 0
                    ? `${cartN} carrito`
                    : (otherB2bN > 0 ? `♻️ ${otherB2bN} en 2.ª mano` : 'Paso 1');
                return [
                    { id: 'market', iconKey: 'shopping-cart', icon: '🛒', title: '1. Tienda (Catálogo · 2.ª mano · I+D)', desc: 'Catálogo oficial, 2.ª mano y especiales', badge: marketBadge, action: "ui.engineeringSubTab='market'; ui.navigate('engineering')" },
                    { id: 'workshop', iconKey: 'wrench', icon: '🔧', title: '2. Taller y Hoja', desc: 'Montaje del cohete y Hoja de Taller', badge: `${bomN} en cohete`, action: "ui.workshopTab='pieces'; ui.navigate('engineering', { subTab: 'tech_workshop', workshopTab: 'pieces' })" },
                    { id: 'tech', iconKey: 'flask', icon: '🧪', title: '3. Banco de Vuelos', desc: 'Ensayos de altura y eficiencia E', badge: flightsN > 0 ? `${flightsN} vuelos` : (['II', 'III', 'IV', 'V'].includes(phaseInfo.key) ? 'Sin vuelos' : 'Fase II'), action: "ui.engineeringSubTab='tech'; ui.navigate('engineering')" }
                ];
            },
            FINANZAS: () => {
                const pendingB2BSales = (state.data?.b2bMarket || []).filter(o => o && o.sellerCoId === co?.id && o.status === 'PENDIENTE_FINANZAS').length;
                const pendFin = (co?.orders || []).filter(o => o && o.status === 'PENDIENTE_FINANZAS').length
                    + (co?.marketingCampaigns || []).filter(c => c && c.status === 'PENDIENTE_FINANZAS').length
                    + pendingB2BSales;
                const ecoPend = defs.filter(d => d.role === 'FINANZAS' && (this.getDeliverablePhase ? this.getDeliverablePhase(d.key) : d.phase) === phaseInfo.key && !this.isDeliverableLocked(d.key, co) && !['DELIVERED_TO_TEACHER', 'REVIEWED', 'ACCEPTED', 'GRADED', 'APPROVED'].includes(String(co?.deliverables?.[d.key]?.status || '').toUpperCase())).length;
                return [
                    { id: 'approvals', iconKey: 'check-circle', icon: '✅', title: 'Bandeja de Aprobación', desc: 'Autoriza o deniega compras del equipo', badge: pendFin > 0 ? `${pendFin} pend.` : 'Al día', action: "ui.navigate('finance', { subTab: 'approve', anchorId: 'finance-pending-inbox' })" },
                    { id: 'ledger', iconKey: 'bar-chart', icon: '📊', title: 'Movimientos (€v)', desc: 'Control de saldo y exportaciones Sheets', badge: `${Number(co?.balance || 0).toFixed(0)} €v`, action: "ui.navigate('finance', { subTab: 'ledger', anchorId: 'finance-ledger-panel' })" },
                    { id: 'eco', iconKey: 'file-text', icon: '📑', title: 'Presupuestos Economía', desc: 'Entregables de Economía sin fórmulas', badge: ecoPend > 0 ? `${ecoPend} pend.` : 'Al día', action: "ui.roleDeliverablesScope='MY_ROLE'; ui.navigate('role_deliverables', { section: 'deliverables' })" }
                ];
            },
            MARKETING: () => {
                const brandSt = co?.brandApproval?.status || '';
                const brandBadge = (co?.slogan || co?.logo) ? 'Oficial' : (brandSt === 'PENDIENTE_CEO' || brandSt === 'PENDIENTE' ? 'En trámite' : 'Pendiente');
                const activeCamps = (co?.marketingCampaigns || []).filter(c => c && c.status === 'ACTIVO').length;
                return [
                    { id: 'brand', iconKey: 'tag', icon: '🏷️', title: 'Identidad (Logo y Eslogan)', desc: 'Cambios de eslogan o logo en Fases I–IV', badge: brandBadge, action: "ui.mktSubTab='brand'; ui.navigate('brand')" },
                    { id: 'campaigns', iconKey: 'megaphone', icon: '📢', title: 'Campañas y Anuncios', desc: 'Packs de difusión y acciones de Lengua', badge: `${activeCamps} activas`, action: "ui.navigate('campaigns', { anchorId: 'mkt-campaigns-section' })" }
                ];
            },
            OPERACIONES_IA: () => {
                const approvedOrders = (co?.orders || []).filter(o => o && o.type !== 'MARKETING' && (o.status === 'APROBADO_FINANZAS' || o.status === 'APROBADO_DOCENTE')).length;
                const pendingAi = (co?.aiPrompts || []).filter(p => p && p.status === 'PENDIENTE_VALIDACION').length;
                return [
                    { id: 'cart', iconKey: 'package', icon: '📦', title: 'Taller y Recepción', desc: 'Registra compras reales y Hoja de Taller', badge: approvedOrders > 0 ? `${approvedOrders} por recibir` : 'Al día', action: approvedOrders > 0 ? "ui.navigate('cart', { anchorId: 'ops-orders-tracking-panel' })" : "ui.opsSubTab='cart'; ui.navigate('cart')" },
                    { id: 'ailog', iconKey: 'bot', icon: '🤖', title: 'Bitácora IA', desc: 'Revisa fichas de uso de IA del equipo', badge: pendingAi > 0 ? `${pendingAi} nuevas` : 'Al día', action: "ui.navigate('ailog')" }
                ];
            }
        };

        const appendStockToolIfActive = (list) => {
            if (typeof this.isStudentStockShortcutActive === 'function' && this.isStudentStockShortcutActive(co, co?.id || state.user?.coId)) {
                const ovMe = (this._stockOverviewCache && this._stockOverviewCache.me) ? this._stockOverviewCache.me : null;
                const sum = co?.myStockMarketSummary || {};
                const nw = Number(ovMe ? ovMe.netWorthUsd : (sum.netWorthUsd ?? 1000));
                const ret = Number(ovMe ? ovMe.returnPct : (sum.returnPct ?? 0));
                const nextShort = String(ovMe ? (this._stockOverviewCache?.session?.nextCutoff?.shortLabelEs || '') : (sum.nextCutoffShortLabel || 'L/X/V 08:00'));
                const nwTxt = Number.isFinite(nw) ? nw.toLocaleString('es-ES', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + ' $' : '1.000,00 $';
                const retSign = ret > 0 ? '+' : '';
                const arrow = ret > 0 ? '▲ ' : (ret < 0 ? '▼ ' : '');
                const retTxt = Number.isFinite(ret) ? `${arrow}${retSign}${ret.toLocaleString('es-ES', { minimumFractionDigits: 1, maximumFractionDigits: 1 })} %` : '0,0 %';
                const descTxt = nextShort ? `${nwTxt} · ${retTxt} · Cierra ${nextShort}` : `${nwTxt} · ${retTxt}`;
                list.push({ id: 'stock_shortcut', iconKey: 'trending-up', icon: '📈', title: 'Bolsa (Modo Avanzado)', desc: descTxt, badge: 'Personal ($)', action: "ui.navigate('stock')" });
            }
            return list;
        };

        if (isAux && !auxDept) {
            return appendStockToolIfActive([
                { id: 'dash', iconKey: 'handshake', icon: '🤝', title: 'Panel Auxiliar', desc: 'Estado de tu rol y pulso del equipo', badge: `${phaseDone}/${phaseDocs.length}`, action: "ui.navigate('dashboard')" },
                { id: 'deliv', iconKey: 'upload', icon: '📤', title: 'Entregables', desc: 'Revisa entregas y permisos Drive', badge: 'Equipo', action: "ui.navigate('role_deliverables')" },
                { id: 'vote', iconKey: 'scale', icon: '⚖️', title: 'Asamblea y Voto', desc: 'Tu voto independiente de 6.º socio', badge: 'Propio', action: "ui.navigate('resolutions', { subTab: 'decisiones', anchorId: 'resolutions-motions-panel' })" },
                { id: 'orb', iconKey: 'newspaper', icon: '📰', title: 'Órbita.', desc: 'Periódico digital de MARS-KET', badge: 'Lectura', action: "ui.navigate('news')" }
            ]);
        }

        const baseTools = (toolsByRole[roleKey] || toolsByRole.CEO)();
        if (isAux && auxDept) {
            const marked = baseTools.slice();
            marked.push({ id: 'vote', iconKey: 'scale', icon: '⚖️', title: 'Mi Voto en Asamblea', desc: 'Voto propio de 6.º socio', badge: 'Propio', action: "ui.navigate('resolutions', { subTab: 'decisiones', anchorId: 'resolutions-motions-panel' })" });
            return appendStockToolIfActive(marked);
        }
        return appendStockToolIfActive(baseTools);
    },

    openTeamPulseReadOnlyModal(coId) {
        const targetId = coId || state.user?.coId;
        const co = targetId ? state.data?.companies?.[targetId] : null;
        if (!co || typeof this.getCeoDeptPulseData !== 'function') return;
        const pulse = this.getCeoDeptPulseData(co);
        const ceoItems = [];
        if (typeof this.getCeoPendingSummary === 'function') {
            const sum = this.getCeoPendingSummary(co);
            (sum.teacherReturnedDefs || []).forEach(d => ceoItems.push({ label: `Subsanación docente por reenviar: ${d.shortName || d.name || d.key}` }));
            (sum.returnedPress || []).forEach(x => {
                const ph = x?.phase || x?.ph || '';
                const meta = (typeof this.getLenPublicationMeta === 'function') ? this.getLenPublicationMeta(ph) : null;
                const piece = meta?.shortName || 'Publicación';
                ceoItems.push({ label: `${piece} — subsanación pendiente${ph ? ` (Fase ${ph})` : ''}` });
            });
            (sum.submittedCeoDefs || []).forEach(d => ceoItems.push({ label: `Entregable esperando visado CEO: ${d.shortName || d.name || d.key}` }));
            if (sum.pendingSlogan) ceoItems.push({ label: 'Propuesta de marca / eslogan esperando visado CEO' });
            if ((sum.pendingMktActions || []).length > 0) ceoItems.push({ label: `${sum.pendingMktActions.length} acción(es) de Marketing esperando visado CEO` });
            if ((sum.pendingSpecialItems || []).length > 0) ceoItems.push({ label: `${sum.pendingSpecialItems.length} solicitud(es) I+D esperando visado CEO` });
        }
        const openCtrPhases = (typeof state !== 'undefined' && typeof state.getOpenContractWindowPhases === 'function')
            ? state.getOpenContractWindowPhases(co, { ignoreBudgetGate: false }).filter(ph => !(co.contracts && co.contracts[ph] && co.contracts[ph].contractId))
            : [];
        openCtrPhases.forEach(ph => ceoItems.push({ label: `Ventana de Contrato Fase ${ph} abierta sin firmar` }));
        const rows = [
            { code: 'CEO', name: 'Dirección General (CEO)', data: { count: ceoItems.length, items: ceoItems } },
            { code: 'TÉC', name: 'Ingeniería (I+D)', data: pulse.TEC },
            { code: 'FIN', name: 'Finanzas', data: pulse.FIN },
            { code: 'MKT', name: 'Marketing', data: pulse.MKT },
            { code: 'OPS', name: 'Operaciones e IA', data: pulse.OPS }
        ];
        const html = `
        <div class="space-y-3 text-xs font-sans">
            <p class="text-slate-300">Estado en tiempo real de cada departamento de <strong>${this.escapeHTML(co.name || targetId)}</strong> (solo lectura, sin nombres personales):</p>
            <div class="space-y-2">
                ${rows.map(r => {
                    const cnt = Number(r.data?.count || 0);
                    const items = Array.isArray(r.data?.items) ? r.data.items.slice(0, 3) : [];
                    return `
                    <div class="bg-slate-950 border ${cnt > 0 ? 'border-amber-500/50' : 'border-slate-800'} rounded-lg p-3 space-y-1">
                        <div class="flex items-center justify-between gap-2">
                            <span class="font-bold text-white">${this.escapeHTML(r.name)}</span>
                            <span class="px-2 py-0.5 rounded font-mono text-[11px] ${cnt > 0 ? 'bg-amber-950/60 text-amber-300 border border-amber-500/40' : 'bg-emerald-950/50 text-emerald-300 border border-emerald-500/40'}">${cnt > 0 ? `⏳ ${cnt} pendiente(s)` : '✓ Al día'}</span>
                        </div>
                        ${items.length > 0 ? `<ul class="list-disc list-inside text-[11px] text-slate-300 space-y-0.5">${items.map(it => `<li>${this.escapeHTML(it.label || it.text || String(it))}</li>`).join('')}${cnt > 3 ? `<li class="text-amber-300 font-semibold list-none pt-0.5">… y ${cnt - 3} pendiente(s) más</li>` : ''}</ul>` : ''}
                    </div>`;
                }).join('')}
                ${co.auxRoleDept ? `<div class="bg-cyan-950/30 border border-mars-cyan/40 rounded-lg p-2.5 text-[11px] text-cyan-200">🤝 <strong>Socio Auxiliar:</strong> apoyando actualmente a <strong>${this.escapeHTML(co.auxRoleDept.replace('_', ' '))}</strong>.</div>` : ''}
            </div>
        </div>`;
        const pulseActions = (!state.user?.admin && !state.user?.isVip)
            ? `<button type="button" onclick="ui.closeModal(); ui.modalReportInactivity();" class="min-h-[44px] px-4 py-2 bg-red-950/60 border border-red-500/60 text-red-200 hover:bg-red-800 hover:text-white text-xs font-bold uppercase rounded transition-colors">⚠️ ¿Bloqueo prolongado? Avisar al profesorado</button>`
            : '';
        this.showModal('📡 Estado del Equipo', html, pulseActions);
    },

    viewStudentHome(el) {
        if (!el || !state.user || !state.user.coId) return;
        const co = state.data?.companies?.[state.user.coId];
        if (!co) return auth.logout();

        const effectiveRole = this.getEffectiveRole(co);
        const isAux = state.user.role === 'AUXILIAR';
        const roleLabelMap = {
            CEO: 'CEO · Dirección',
            TECNICO: 'Técnico · I+D',
            FINANZAS: 'Finanzas · ECO',
            MARKETING: 'Marketing · Marca',
            OPERACIONES_IA: 'Operaciones e IA',
            OPERACIONES: 'Operaciones e IA'
        };
        const roleLabel = isAux
            ? (co.auxRoleDept ? `Auxiliar ➔ ${co.auxRoleDept.replace('_', ' ')}` : 'Socio Auxiliar')
            : (roleLabelMap[effectiveRole] || effectiveRole);

        const hasGami = typeof gamification !== 'undefined' && typeof gamification.isFeatureEnabled === 'function';
        const leagueOn = hasGami && gamification.isFeatureEnabled('league', state.data?.config, co, co.id);
        const cardsOn = hasGami && gamification.isFeatureEnabled('cards', state.data?.config, co, co.id);
        const medalsOn = hasGami && gamification.isFeatureEnabled('medals', state.data?.config, co, co.id);

        const cm = co.cardMetrics || {};
        const igeVal = Number(cm.ige ?? cm.igePublic ?? 0);
        const tierMeta = (typeof gamification !== 'undefined' && gamification.getTierMeta) ? gamification.getTierMeta(cm.tier ?? cm.tierPublic ?? 1) : { label: 'ACERO' };
        const mCount = Number(cm.medalsCount ?? co.medalsCount ?? 0);
        const mTotal = Number(cm.activeMedalsTotal ?? 0);

        let classRank = null;
        const myClass = String(co.classGroup || 'A').toUpperCase();
        if (leagueOn) {
            const viewerIsTest = typeof gamification !== 'undefined' && gamification.isTestCompany && gamification.isTestCompany(co, co.id);
            const sorted = Object.entries(state.data?.companies || {})
                .filter(([cid, item]) => {
                    if (!item) return false;
                    const itemIsTest = typeof gamification !== 'undefined' && gamification.isTestCompany && gamification.isTestCompany(item, cid);
                    if (viewerIsTest) return itemIsTest;
                    if (itemIsTest) return false;
                    return String(item.classGroup || 'A').toUpperCase() === myClass;
                })
                .map(([cid, item]) => ({
                    cid,
                    ige: Number(item.cardMetrics?.igePublic ?? item.cardMetrics?.ige ?? 0),
                    bestE: Number(item.cardMetrics?.bestE || 0),
                    maxH: Number(item.cardMetrics?.maxHeightMm || 0),
                    name: String(item.name || cid)
                }))
                .sort((a, b) => (b.ige - a.ige) || (b.bestE - a.bestE) || (b.maxH - a.maxH) || a.name.localeCompare(b.name, 'es'));
            const idx = sorted.findIndex(x => x.cid === co.id);
            if (idx >= 0) classRank = idx + 1;
        }

        const phaseInfo = (typeof this.getCurrentPhaseInfo === 'function') ? this.getCurrentPhaseInfo() : { key: 'I' };
        const defs = typeof DELIVERABLES_DEF !== 'undefined' ? DELIVERABLES_DEF : [];
        const phaseDocs = defs.filter(d => (this.getDeliverablePhase ? this.getDeliverablePhase(d.key) : d.phase) === phaseInfo.key);
        const phaseDone = phaseDocs.filter(d => ['DELIVERED_TO_TEACHER', 'DOCENTE_REVIEW_DELIVERABLE', 'REVIEWED', 'ACCEPTED', 'GRADED', 'APPROVED'].includes(String(co.deliverables?.[d.key]?.status || '').toUpperCase())).length;

        const subjs = ['FYQ', 'LYE', 'LEN', 'ECO', 'MAT', 'ING'];
        const gradedVals = subjs
            .map(s => co.grades?.[s]?.final)
            .filter(v => v !== undefined && v !== null && String(v).trim() !== '' && Number.isFinite(Number(v)))
            .map(v => Number(v));
        const avgStr = gradedVals.length > 0 ? (gradedVals.reduce((a, b) => a + b, 0) / gradedVals.length).toFixed(1).replace('.', ',') : null;
        const ordersCountHome = (co.orders || []).filter(o => o && o.type !== 'MARKETING').length;

        const committedHome = typeof state.getCommittedB2CBalance === 'function' ? state.getCommittedB2CBalance(co) : 0;
        const freeBalHome = typeof state.getFreeVirtualBalance === 'function' ? state.getFreeVirtualBalance(co) : Number(co.balance || 0);
        const freeRoundedHome = Math.round(freeBalHome);
        const freeValHome = freeRoundedHome === 0 ? 0 : freeRoundedHome;
        const stat1 = cardsOn
            ? { val: igeVal.toFixed(0), label: 'Puntuación IGE', cls: 'text-mars-cyan' }
            : { val: `${freeValHome} €v`, label: committedHome > 0 ? 'Saldo libre' : 'Saldo', cls: freeBalHome <= 0 ? 'text-mars-magenta' : 'text-mars-green' };
        const stat2 = (medalsOn && mTotal > 0)
            ? { val: `${mCount}/${mTotal}`, label: 'Medallas', cls: 'text-mars-yellow' }
            : (cardsOn ? { val: 'Próx.', label: 'Medallas', cls: 'text-slate-300' } : { val: `${phaseDone}/${phaseDocs.length}`, label: `Hitos F-${phaseInfo.key}`, cls: 'text-mars-yellow' });
        const stat3 = avgStr
            ? { val: avgStr, label: 'Media', cls: 'text-mars-green' }
            : ((!cardsOn && !medalsOn)
                ? { val: `${ordersCountHome}`, label: 'Pedidos', cls: 'text-mars-cyan' }
                : { val: `${phaseDone}/${phaseDocs.length}`, label: `Fase ${phaseInfo.key}`, cls: 'text-mars-green' });

        const step = this.getStudentNextStep(co);
        const tools = this.getStudentHomeTools(co, effectiveRole);
        const canOpenCard = cardsOn || medalsOn;
        const headerSubtitle = [
            cardsOn ? `Carta ${tierMeta.label}` : `Clase ${myClass}`,
            (leagueOn && classRank) ? `#${classRank} Clase ${myClass}` : ''
        ].filter(Boolean).join(' · ');

        const hIco = (k, c = 'w-4 h-4') => (typeof marsIcon === 'function' ? marsIcon(k, c) : '');
        const wrapper = document.createElement('div');
        wrapper.className = 'space-y-4 sm:space-y-5 animate-in';
        wrapper.innerHTML = `
            <div class="grid grid-cols-1 lg:grid-cols-12 gap-3.5 sm:gap-4">
                <!-- TARJETA VIVA DE STARTUP -->
                <section class="order-2 lg:order-2 lg:col-span-5 terminal-border bg-mars-card rounded-xl p-4 sm:p-5 flex flex-col justify-between gap-3.5">
                    <div class="flex items-center gap-3 min-w-0">
                        ${this.renderCompanyLogoHtml(co, 'w-14 h-14 sm:w-16 sm:h-16')}
                        <div class="min-w-0 flex-1">
                            <div class="text-[11px] font-bold text-mars-pink-soft uppercase tracking-wider truncate">${this.escapeHTML(headerSubtitle)}</div>
                            <h2 class="text-base sm:text-lg font-orbitron font-black text-white uppercase truncate">${this.escapeHTML(co.name || co.id)}</h2>
                            <div class="text-xs text-slate-300 font-sans truncate">Puesto: <strong class="text-mars-cyan">${this.escapeHTML(roleLabel)}</strong></div>
                        </div>
                    </div>

                    <div class="grid grid-cols-3 gap-2 text-center">
                        <div class="bg-slate-950/90 border border-slate-800 rounded-lg py-2 px-1"${cardsOn ? ' title="Índice Global de Empresa (0–100)"' : ''}>
                            <div class="font-mono font-bold text-sm sm:text-base tabular-nums ${stat1.cls}">${this.escapeHTML(stat1.val)}</div>
                            <div class="text-[11px] text-slate-400 font-sans">${this.escapeHTML(stat1.label)}</div>
                        </div>
                        <div class="bg-slate-950/90 border border-slate-800 rounded-lg py-2 px-1">
                            <div class="font-mono font-bold text-sm sm:text-base tabular-nums ${stat2.cls}">${this.escapeHTML(stat2.val)}</div>
                            <div class="text-[11px] text-slate-400 font-sans">${this.escapeHTML(stat2.label)}</div>
                        </div>
                        <div class="bg-slate-950/90 border border-slate-800 rounded-lg py-2 px-1">
                            <div class="font-mono font-bold text-sm sm:text-base tabular-nums ${stat3.cls}">${this.escapeHTML(stat3.val)}</div>
                            <div class="text-[11px] text-slate-400 font-sans">${this.escapeHTML(stat3.label)}</div>
                        </div>
                    </div>

                    ${canOpenCard ? `
                    <button type="button" onclick="ui.openCompanyCardModal('${this.escapeJsArg(co.id)}', true)" class="min-h-[44px] w-full rounded-lg bg-slate-900 border border-slate-700 hover:border-mars-cyan text-slate-100 hover:text-mars-cyan text-xs font-bold uppercase tracking-wide transition-colors inline-flex items-center justify-center gap-1.5">
                        ${hIco('award', 'w-4 h-4')}<span>Ver Carta y Medallas</span>
                    </button>` : `
                    <button type="button" onclick="ui.navigate('role_deliverables')" class="min-h-[44px] w-full rounded-lg bg-slate-900 border border-slate-700 hover:border-mars-cyan text-slate-100 hover:text-mars-cyan text-xs font-bold uppercase tracking-wide transition-colors inline-flex items-center justify-center gap-1.5">
                        ${hIco('upload', 'w-4 h-4')}<span>Ver Progreso de Entregas</span>
                    </button>`}
                </section>

                <!-- PANEL TU TURNO HOY -->
                <section class="order-1 lg:order-1 lg:col-span-7 bg-mars-card border ${step.isWaitingTurn ? 'border-slate-700' : 'border-mars-cyan/45 glow-cyan'} rounded-xl p-4 sm:p-5 flex flex-col justify-between gap-3.5">
                    <div class="space-y-2">
                        <div class="flex flex-wrap items-center justify-between gap-2 text-xs">
                            <span class="inline-flex items-center gap-1.5 font-bold ${step.isWaitingTurn ? 'text-slate-300' : 'text-mars-cyan'} uppercase tracking-wider">${hIco(step.isWaitingTurn ? 'clock' : 'zap', 'w-4 h-4')}<span>${step.isWaitingTurn ? 'Estado del equipo' : 'Tu Turno Hoy'} · ${this.escapeHTML(step.missionLabel || 'Misión Activa')}</span></span>
                            ${step.dlBadge ? `<span class="inline-flex items-center gap-1 px-2 py-0.5 rounded font-mono font-bold text-[11px] ${step.dlBadge.class}">${typeof this._formatCompassEmojiSvg === 'function' ? this._formatCompassEmojiSvg(this.escapeHTML(step.dlBadge.text), 'w-3.5 h-3.5 shrink-0') : this.escapeHTML(step.dlBadge.text)}</span>` : `<span class="text-[11px] font-mono text-slate-400">Fase ${this.escapeHTML(phaseInfo.key)}</span>`}
                        </div>
                        <h3 class="text-base sm:text-xl font-bold text-white leading-snug font-sans flex items-center gap-2">${typeof this._formatCompassEmojiSvg === 'function' ? this._formatCompassEmojiSvg(step.missionValue, 'w-5 h-5 shrink-0') : step.missionValue}</h3>
                        ${step.tip ? `<p class="text-xs text-slate-300 font-sans leading-relaxed inline-flex items-start gap-1.5">${hIco('lightbulb', 'w-4 h-4 text-amber-300 mt-0.5')}<span>${this.escapeHTML(step.tip)}</span></p>` : ''}
                    </div>

                    <div class="flex flex-col sm:flex-row gap-2">
                        ${(() => {
                            const homeOpts = [];
                            if (step.marketTab) homeOpts.push(`marketTab: '${this.escapeJsArg(step.marketTab)}'`);
                            if (step.workshopTab) homeOpts.push(`workshopTab: '${this.escapeJsArg(step.workshopTab)}'`);
                            if (step.subTab) homeOpts.push(`subTab: '${this.escapeJsArg(step.subTab)}'`);
                            else if (step.directActionView === 'contracts') homeOpts.push(`subTab: 'contracts'`);
                            if (step.leagueSubTab) homeOpts.push(`leagueSubTab: '${this.escapeJsArg(step.leagueSubTab)}'`);
                            if (step.directActionView === 'role_deliverables') homeOpts.push(`section: 'deliverables'`);
                            if (step.directActionView === 'role_deliverables' && step.phase) homeOpts.push(`phase: '${this.escapeJsArg(step.phase)}'`);
                            if (step.anchorId) homeOpts.push(`anchorId: '${this.escapeJsArg(step.anchorId)}'`);
                            const homeOptsArg = homeOpts.length > 0 ? `, { ${homeOpts.join(', ')} }` : '';
                            return `<button type="button" onclick="ui.roleDeliverablesScope='${this.escapeJsArg(step.directScope || 'MY_ROLE')}'; ui.navigate('${this.escapeJsArg(step.directActionView || 'role_deliverables')}'${homeOptsArg});" class="min-h-[44px] flex-1 inline-flex items-center justify-center gap-1 px-4 py-2.5 rounded-lg ${step.isWaitingTurn ? 'bg-slate-800 border border-slate-600 text-slate-100 hover:border-mars-cyan hover:text-mars-cyan' : 'bg-mars-cyan text-black hover:bg-white'} font-black text-xs uppercase tracking-wide transition-colors">`;
                        })()}
                            ${typeof this._formatCompassEmojiSvg === 'function' ? this._formatCompassEmojiSvg(step.directActionLabel || 'Ir a la tarea →', 'w-4 h-4 shrink-0') : (step.directActionLabel || 'Ir a la tarea ➔')}
                        </button>
                        <button type="button" onclick="ui.openTeamPulseReadOnlyModal('${this.escapeJsArg(co.id)}')" class="min-h-[44px] px-4 py-2.5 rounded-lg bg-slate-900 border border-slate-700 hover:border-mars-cyan text-slate-200 hover:text-white text-xs font-bold transition-colors shrink-0 inline-flex items-center justify-center gap-1.5">
                            ${hIco('radio', 'w-4 h-4')}<span>Estado del equipo</span>
                        </button>
                    </div>
                </section>
            </div>

            ${(() => {
                const rawPeerPh = String(state.data?.config?.peerEvalPhase || 'OFF').trim().toUpperCase();
                const validPeerPh = ['I', 'II', 'III', 'IV'].includes(rawPeerPh) ? rawPeerPh : 'OFF';
                const submittedPeerPhases = Array.isArray(co.myPeerEvalSubmittedPhases) ? co.myPeerEvalSubmittedPhases : [];
                const canShowPeerBanner = Boolean(validPeerPh !== 'OFF' && !state.user?.admin && !state.user?.isVip && state.user?.role && !submittedPeerPhases.includes(validPeerPh) && step.anchorId !== 'peer-eval-card');
                if (!canShowPeerBanner) return '';
                return `
                <section aria-label="Coevaluación de equipo abierta" class="bg-cyan-950/35 border border-mars-cyan/60 rounded-xl p-3.5 sm:p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div class="min-w-0 space-y-0.5">
                        <div class="inline-flex items-center gap-1 text-xs font-orbitron font-bold text-mars-cyan uppercase tracking-wide">${hIco('traffic-light', 'w-4 h-4')}<span>Coevaluación de Fase ${this.escapeHTML(validPeerPh)} abierta · confidencial</span></div>
                        <p class="text-xs text-slate-200 font-sans">Valora en 25 s con semáforo el trabajo de tu equipo y el tuyo propio. Solo el profesorado ve las respuestas.</p>
                    </div>
                    <button type="button" onclick="ui.navigate('resolutions', { subTab: 'normas', anchorId: 'peer-eval-card' })" class="min-h-[44px] shrink-0 px-4 py-2 rounded-lg bg-mars-cyan text-black hover:bg-white font-black text-xs uppercase tracking-wide transition-colors whitespace-nowrap">
                        Completar ahora ➔
                    </button>
                </section>`;
            })()}

            ${(() => {
                if (typeof this.renderContestDashboardBanner !== 'function') return '';
                const fcHome = typeof this.getContestState === 'function' ? this.getContestState() : null;
                const coCidHome = co?.id || state.user?.coId || '';
                const finSetHome = (fcHome && typeof this.getContestFinalistIdSet === 'function') ? this.getContestFinalistIdSet(fcHome) : new Set();
                if (!coCidHome || !finSetHome.has(coCidHome) && !(fcHome && fcHome.published)) return '';
                return this.renderContestDashboardBanner(co, { compactHome: true });
            })()}

            <!-- HERRAMIENTAS DEL PUESTO -->
            ${(() => {
                return `
            <section class="space-y-2.5">
                <div class="flex flex-wrap items-center justify-between gap-2">
                    <h3 class="text-xs font-bold text-slate-300 uppercase tracking-wider">Tus herramientas de ${this.escapeHTML(roleLabel)}</h3>
                    <div class="flex flex-wrap items-center gap-2">
                        ${isAux ? `<span class="text-[11px] font-sans text-mars-cyan">${co.auxRoleDept ? `Apoyando a ${this.escapeHTML(co.auxRoleDept.replace('_', ' '))} · mismos permisos + voto propio` : 'Apoyo general + voto propio'}</span>` : ''}
                    </div>
                </div>`;
            })()}
                <div class="${tools.length <= 2 ? 'grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-2' : (tools.length === 3 ? 'grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3' : (tools.length === 4 ? 'grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4' : 'grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5'))} gap-2.5">
                    ${tools.map((t, idx) => `
                    <button type="button" onclick="${t.action}" class="min-h-[64px] ${(tools.length % 2 === 1 && idx === tools.length - 1) ? 'sm:col-span-2 lg:col-span-1 ' : ''}bg-mars-card border border-slate-800 hover:border-mars-cyan rounded-xl p-3.5 text-left transition-all flex flex-col justify-between gap-1.5 group">
                        <div class="flex items-center justify-between gap-2 w-full">
                            ${(t.iconKey && typeof marsIcon === 'function') ? `<span class="text-cyan-300 group-hover:text-mars-cyan transition-colors">${marsIcon(t.iconKey, 'w-5 h-5')}</span>` : `<span class="text-lg leading-none">${t.icon || ''}</span>`}
                            <span class="inline-flex items-center gap-1.5">
                                ${t.badge ? `<span class="text-[10px] font-mono px-2 py-0.5 rounded bg-slate-900 border border-slate-700 text-slate-300 group-hover:border-mars-cyan/60">${this.escapeHTML(t.badge)}</span>` : ''}
                                ${t.alertCount > 0 ? `<span class="inline-flex items-center justify-center bg-red-500 text-white text-[10px] font-black min-w-[20px] h-5 px-1.5 rounded-full leading-none shrink-0">${t.alertCount}</span>` : ''}
                            </span>
                        </div>
                        <div>
                            <div class="text-xs sm:text-sm font-bold text-white group-hover:text-mars-cyan transition-colors">${this.escapeHTML(t.title)}</div>
                            <div class="text-[11px] text-slate-400 font-sans leading-snug mt-0.5">${this.escapeHTML(t.desc)}</div>
                        </div>
                    </button>`).join('')}
                </div>
            </section>
        `;
        el.appendChild(wrapper);
    }
});
