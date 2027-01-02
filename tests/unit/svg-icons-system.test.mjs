// tests/unit/svg-icons-system.test.mjs
// Verificación del catálogo SVG central (js/icons.js) y migración de HUD y Login (v2.1.86).

import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { createMarsketContext, ROOT_DIR } from '../helpers/marsket-vm.mjs';

test('MARSKET_ICONS y marsIcon están disponibles y devuelven SVG limpio y seguro', () => {
    const ctx = createMarsketContext();
    assert.equal(typeof ctx.marsIcon, 'function', 'marsIcon debe estar definida en el contexto global');
    assert.equal(typeof ctx.MARSKET_ICONS, 'object', 'MARSKET_ICONS debe existir');

    const keys = Object.keys(ctx.MARSKET_ICONS);
    assert.ok(keys.length >= 45, `Se esperan al menos 45 iconos, hay ${keys.length}`);

    for (const key of keys) {
        const svg = ctx.marsIcon(key, 'w-4 h-4');
        assert.ok(svg.startsWith('<svg '), `El icono "${key}" debe empezar por <svg`);
        assert.ok(svg.includes('viewBox="0 0 24 24"'), `El icono "${key}" debe tener viewBox 24x24`);
        assert.ok(svg.includes('stroke="currentColor"'), `El icono "${key}" debe usar stroke="currentColor"`);
        assert.ok(svg.includes('aria-hidden="true"'), `El icono "${key}" debe incluir aria-hidden="true"`);
        assert.ok(svg.endsWith('</svg>'), `El icono "${key}" debe cerrar con </svg>`);
    }

    // Seguridad: claves inexistentes o de prototipo
    assert.equal(ctx.marsIcon('no-existe'), '');
    assert.equal(ctx.marsIcon('toString'), '');
    assert.equal(ctx.marsIcon('__proto__'), '');
    assert.equal(ctx.marsIcon('constructor'), '');
    assert.equal(ctx.marsIcon(null), '');

    // Seguridad: sanitización de cls (no rompe comillas ni inyecta atributos HTML)
    const sanitized = ctx.marsIcon('moon', 'w-5 h-5" onclick="alert(1)');
    assert.ok(!sanitized.includes('onclick='), 'No debe inyectar atributos HTML vía cls');
    assert.ok(!sanitized.includes('""'), 'No debe haber comillas dobles rotas en class');
    const classMatch = sanitized.match(/class="([^"]*)"/);
    assert.ok(classMatch && !classMatch[1].includes('='), 'El atributo class debe quedar estrictamente contenido');
});

test('js/icons.js solo usa clases Tailwind compiladas y está registrado en infraestructura', () => {
    const tailwindCss = fs.readFileSync(path.join(ROOT_DIR, 'css/tailwind.css'), 'utf8');
    const iconsJs = fs.readFileSync(path.join(ROOT_DIR, 'js/icons.js'), 'utf8');

    // Comprobar clases base emitidas por marsIcon con límite exacto de selector
    for (const cls of ['inline-block', 'shrink-0', 'w-4', 'h-4']) {
        const re = new RegExp(`\\.${cls}(?=[{,:\\s])`);
        assert.ok(re.test(tailwindCss), `La clase Tailwind .${cls} debe existir en css/tailwind.css`);
    }

    // Comprobar que no se usan clases ausentes conocidas en css/tailwind.css
    for (const forbidden of ['w-3.5', 'h-3.5', 'align-text-bottom', 'stroke-current']) {
        assert.equal(iconsJs.includes(forbidden), false, `js/icons.js no debe usar la clase no compilada ${forbidden}`);
    }

    // Presencia en los 4 archivos de infraestructura
    for (const rel of ['index.html', 'sw.js', 'tools/deploy-cdmon.mjs', 'tools/audit-integrity.mjs']) {
        const content = fs.readFileSync(path.join(ROOT_DIR, rel), 'utf8');
        assert.ok(content.includes('js/icons.js'), `${rel} debe referenciar js/icons.js`);
    }

    // Orden en index.html: js/icons.js antes de js/config.js
    const html = fs.readFileSync(path.join(ROOT_DIR, 'index.html'), 'utf8');
    assert.ok(
        html.indexOf('js/icons.js') < html.indexOf('js/config.js'),
        'index.html debe cargar js/icons.js antes de js/config.js'
    );
});

test('updateCalmButtonUI, updateZoomButtonUI y syncStudentGearPopover renderizan SVG sin emojis en sus botones', () => {
    const ctx = createMarsketContext();
    const elements = new Map();
    const makeEl = (id) => {
        const el = {
            id,
            innerHTML: '',
            innerText: '',
            title: '',
            className: '',
            classList: {
                _set: new Set(),
                add(...c) { c.forEach((x) => this._set.add(x)); },
                remove(...c) { c.forEach((x) => this._set.delete(x)); },
                toggle(x, force) {
                    if (force === true) { this._set.add(x); return true; }
                    if (force === false) { this._set.delete(x); return false; }
                    if (this._set.has(x)) { this._set.delete(x); return false; }
                    this._set.add(x); return true;
                },
                contains(x) { return this._set.has(x); }
            },
            setAttribute() {},
            removeAttribute() {}
        };
        elements.set(id, el);
        return el;
    };

    const origGet = ctx.document.getElementById;
    ctx.document.getElementById = (id) => elements.get(id) || makeEl(id);

    ctx.state.user = { admin: false, coId: 'co1', role: 'CEO', isVip: false, isStockGuest: false };
    ctx.state.isCloudOnline = true;
    ctx.state.isSyncing = false;
    ctx.state._hasUnsyncedChanges = false;
    ctx.state.data = { companies: { co1: { name: 'Alpha' } } };

    ctx.ui.updateCalmButtonUI('calm');
    const calmBtn = elements.get('hud-btn-calm');
    const loginCalmBtn = elements.get('login-btn-calm');
    assert.ok(calmBtn.innerHTML.includes('<svg '), 'hud-btn-calm debe renderizar SVG');
    assert.ok(loginCalmBtn.innerHTML.includes('<svg '), 'login-btn-calm debe renderizar SVG');
    assert.equal(calmBtn.innerHTML.includes('🌙'), false, 'hud-btn-calm no debe contener emoji');
    assert.equal(loginCalmBtn.innerHTML.includes('🌙'), false, 'login-btn-calm no debe contener emoji');

    ctx.ui.updateZoomButtonUI('large');
    const loginZoomBtn = elements.get('login-btn-zoom');
    assert.ok(loginZoomBtn.innerHTML.includes('<svg '), 'login-btn-zoom debe renderizar SVG');
    assert.ok(loginZoomBtn.innerHTML.includes('110%'), 'login-btn-zoom debe mostrar 110%');
    assert.equal(loginZoomBtn.innerHTML.includes('🔠'), false, 'login-btn-zoom no debe contener emoji');

    ctx.ui.syncStudentGearPopover();
    const gearPop = elements.get('hud-student-gear-popover');
    assert.ok(gearPop.innerHTML.includes('<svg '), 'syncStudentGearPopover debe renderizar iconos SVG');
    const emojiRe = /[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/u;
    assert.equal(emojiRe.test(gearPop.innerHTML), false, 'syncStudentGearPopover no debe contener emojis');

    // Regresión Goldfish #4: en modo docente (admin), updateCalmButtonUI y updateZoomButtonUI
    // deben mantener ocultos los botones heredados del HUD compacto (viven dentro del engranaje)
    ctx.state.user = { admin: true, role: 'COORD_FYQ', isVip: false, isStockGuest: false };
    ctx.ui.updateCalmButtonUI('calm');
    ctx.ui.updateZoomButtonUI('xlarge');
    assert.ok(elements.get('hud-btn-calm').className.includes('hidden'), 'admin debe mantener hud-btn-calm en hidden');
    assert.ok(elements.get('hud-btn-zoom').className.includes('hidden'), 'admin debe mantener hud-btn-zoom en hidden');

    // En VIP o invitado de Bolsa sí se muestran
    ctx.state.user = { admin: false, role: 'VIP', isVip: true, isStockGuest: false };
    ctx.ui.updateCalmButtonUI('standard');
    ctx.ui.updateZoomButtonUI('constructor'); // clave de prototipo -> fallback seguro 100%
    assert.ok(!elements.get('hud-btn-calm').className.includes('hidden'), 'VIP debe mostrar hud-btn-calm');
    assert.ok(!elements.get('hud-btn-zoom').className.includes('hidden'), 'VIP debe mostrar hud-btn-zoom');
    assert.equal(elements.get('hud-zoom-label').innerText, '100%', 'zoom inválido/prototipo debe caer en 100%');

    ctx.document.getElementById = origGet;
});

test('marsRoleIcon cubre los 6 roles y auth.buildNav usa SVG en alumnado e invitados (v2.1.87)', () => {
    const ctx = createMarsketContext();
    assert.equal(typeof ctx.marsRoleIcon, 'function', 'marsRoleIcon debe existir');
    for (const r of ['CEO', 'FINANZAS', 'TECNICO', 'OPERACIONES', 'OPERACIONES_IA', 'MARKETING', 'AUXILIAR']) {
        const svg = ctx.marsRoleIcon(r, 'w-4 h-4');
        assert.ok(svg.startsWith('<svg ') && svg.includes('aria-hidden="true"'), `Rol ${r} debe devolver SVG válido`);
    }
    assert.equal(ctx.marsRoleIcon('__proto__'), '');
    assert.equal(ctx.marsRoleIcon('DESCONOCIDO'), '');

    const navEl = { innerHTML: '', children: [] };
    const popEl = { innerHTML: '', classList: { add() {}, remove() {}, toggle() {} } };
    const origGet = ctx.document.getElementById;
    ctx.document.getElementById = (id) => {
        if (id === 'nav-container') return navEl;
        if (id === 'student-nav-more-popover') return popEl;
        return origGet(id);
    };

    const emojiRe = /[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/u;

    ctx.state.user = { admin: false, coId: 'co1', role: 'CEO', isVip: false, isStockGuest: false };
    ctx.state.data = { companies: { co1: { name: 'Alpha', classGroup: 'A' } }, config: {} };
    ctx.auth.buildNav(false);
    assert.ok(navEl.innerHTML.includes('<svg '), 'buildNav alumno debe renderizar SVG');
    assert.equal(emojiRe.test(navEl.innerHTML), false, 'buildNav alumno no debe contener emojis');
    assert.ok(popEl.innerHTML.includes('<svg '), 'popover Más de alumno debe renderizar SVG');
    assert.equal(emojiRe.test(popEl.innerHTML), false, 'popover Más de alumno no debe contener emojis');

    ctx.state.user = { admin: false, coId: null, role: 'STOCK_GUEST', isVip: false, isStockGuest: true };
    ctx.auth.buildNav(false);
    assert.ok(navEl.innerHTML.includes('<svg '), 'buildNav invitado Bolsa debe renderizar SVG');
    assert.equal(emojiRe.test(navEl.innerHTML), false, 'buildNav invitado Bolsa no debe contener emojis');

    ctx.document.getElementById = origGet;
});

test('Sub-pestañas de Ingeniería, Finanzas, Bolsa, Gobernanza y navegación docente usan SVG (v2.1.87)', () => {
    const read = (rel) => fs.readFileSync(path.join(ROOT_DIR, rel), 'utf8');
    const docCore = read('js/ui-docente-core.js');
    assert.ok(docCore.includes("docIco('home'") || docCore.includes("iconKey: 'home'"), 'ui-docente-core debe usar iconKey home');
    assert.ok(docCore.includes('activeCoordItemIcon'), 'ui-docente-core debe separar icono SVG de texto escapado');
    assert.equal(docCore.includes('escapeHTML(activeCoordItemIcon)'), false, 'Nunca escapar HTML sobre activeCoordItemIcon');

    const fin = read('js/ui-empresa-finance.js');
    assert.ok(fin.includes("marsIcon('zap'") && fin.includes("marsIcon('bar-chart'"), 'Finanzas sub-tabs deben usar SVG');

    const stock = read('js/ui-stock-market.js');
    assert.ok(stock.includes("marsIcon('trending-up'") && stock.includes("marsIcon('briefcase'") && stock.includes("marsIcon('trophy'"), 'Bolsa sub-tabs deben usar SVG');

    const gov = read('js/ui-empresa-gov-brand.js');
    assert.ok(gov.includes("marsIcon('vote'") && gov.includes("marsIcon('clipboard-list'") && gov.includes("marsIcon('shield-check'"), 'Gobernanza sub-tabs deben usar SVG');
});

test('Bloque 1: file-signature en Contratos (handshake en Auxiliar), updateBadges HUD docente SVG y modales de vuelo', () => {
    const ctx = createMarsketContext();
    for (const k of ['file-signature', 'inbox', 'save', 'ruler', 'map', 'tag', 'file-text', 'check-circle']) {
        assert.ok(Object.prototype.hasOwnProperty.call(ctx.MARSKET_ICONS, k), `Falta icono "${k}" en MARSKET_ICONS`);
    }

    // Auxiliar sigue usando handshake
    const auxSvg = ctx.marsRoleIcon('AUXILIAR', 'w-4 h-4');
    assert.ok(auxSvg.includes(ctx.MARSKET_ICONS.handshake), 'AUXILIAR debe mantener el icono handshake');

    // Contratos usa file-signature en auth.buildNav
    const navEl = { innerHTML: '', children: [] };
    const popEl = { innerHTML: '', classList: { add() {}, remove() {}, toggle() {} } };
    const origGet = ctx.document.getElementById;
    ctx.document.getElementById = (id) => {
        if (id === 'nav-container') return navEl;
        if (id === 'student-nav-more-popover') return popEl;
        return origGet(id);
    };
    ctx.state.user = { admin: false, coId: 'co1', role: 'CEO', isVip: false, isStockGuest: false };
    ctx.state.data = { companies: { co1: { name: 'Alpha', classGroup: 'A' } }, config: {} };
    ctx.auth.buildNav(false);
    assert.ok(navEl.innerHTML.includes(ctx.MARSKET_ICONS['file-signature']), 'La pestaña Contratos debe usar file-signature');

    // HUD docente updateBadges() sin emojis en #hud-btn-suggs
    const suggBtn = { innerHTML: '', className: '', title: '' };
    const tabInbox = { innerText: '', classList: { add() {}, remove() {} } };
    ctx.document.getElementById = (id) => {
        if (id === 'hud-btn-suggs') return suggBtn;
        if (id === 'tab-badge-inbox') return tabInbox;
        return null;
    };
    ctx.state.data.suggestionsToAlex = [{ id: 's1', status: 'PENDIENTE' }];

    ctx.state.user = { admin: true, role: 'COORD_FYQ', isVip: false, isStockGuest: false };
    ctx.ui.updateBadges();
    assert.ok(suggBtn.innerHTML.includes('<svg '), 'COORD Buzón con pendientes debe usar SVG');
    assert.equal(suggBtn.innerHTML.includes('📬'), false, 'COORD Buzón no debe usar emoji 📬');

    ctx.state.data.suggestionsToAlex = [];
    ctx.ui.updateBadges();
    assert.ok(suggBtn.innerHTML.includes('<svg '), 'COORD Buzón vacío debe usar SVG');
    assert.equal(suggBtn.innerHTML.includes('📬'), false, 'COORD Buzón vacío no debe usar emoji 📬');

    ctx.state.user = { admin: true, role: 'FYQ', isVip: false, isStockGuest: false };
    ctx.ui.updateBadges();
    assert.ok(suggBtn.innerHTML.includes('<svg '), 'Docente Sugerir debe usar SVG');
    assert.equal(suggBtn.innerHTML.includes('💡'), false, 'Docente Sugerir no debe usar emoji 💡');

    ctx.document.getElementById = origGet;

    // Modales de vuelo usan items-end y marsIcon
    const tech = fs.readFileSync(path.join(ROOT_DIR, 'js/ui-empresa-tech.js'), 'utf8');
    assert.ok(tech.includes('grid-cols-1 sm:grid-cols-3 gap-2.5 items-end'), 'Modal registro vuelo debe alinear 3 columnas con items-end');
    assert.ok(tech.includes('grid-cols-1 sm:grid-cols-2 gap-3 items-end'), 'Modal edición vuelo debe alinear columnas con items-end');
    assert.ok(tech.includes("fIco('zap'") && tech.includes("fIco('ruler'") && tech.includes("fIco('rocket'") && tech.includes("fIco('save'"), 'Modales de vuelo deben usar iconos SVG vía marsIcon');

    // ui-docente-core usa file-signature en Contratos
    const docCore = fs.readFileSync(path.join(ROOT_DIR, 'js/ui-docente-core.js'), 'utf8');
    assert.ok(docCore.includes("docIco('file-signature')"), 'Menú docente debe usar file-signature para Contratos');
    assert.ok(docCore.includes("iconKey: 'file-signature'"), 'Sidebar Coordinación debe usar file-signature para Contratos');
});

test('Bloque 2: Brújula, Inicio (6 roles), Banner Tu Misión, Resumen Hoy y Carta Oficial usan SVG', () => {
    const ctx = createMarsketContext();
    const { ui, state, MARSKET_ICONS } = ctx;
    const co = { id: 'co1', name: 'Alpha', classGroup: 'A', balance: 500, deliverables: {}, orders: [], flightTests: [], contracts: {} };
    state.data = { companies: { co1: co }, config: { phaseSchedule: { I: { start: '2026-09-01', end: '2027-06-30' } } }, b2bMarket: [] };

    // 1. Brújula sin emojis 🎯 / ⏳ / 💡
    state.user = { admin: false, coId: 'co1', role: 'CEO', isVip: false, isStockGuest: false };
    ui.current = 'home';
    ui.getStudentNextStep = () => ({
        isWaitingTurn: false,
        missionLabel: 'Entregable',
        missionValue: 'Subir presupuesto',
        tip: 'Revisa permisos Drive',
        directActionView: 'role_deliverables',
        directActionLabel: 'Ir ahora →'
    });
    const compassHtml = ui.renderNextStepCompass(co);
    assert.ok(compassHtml.includes('<svg '), 'renderNextStepCompass debe renderizar SVG');
    assert.ok(compassHtml.includes(MARSKET_ICONS.compass), 'renderNextStepCompass debe usar icono compass');
    assert.ok(compassHtml.includes(MARSKET_ICONS.lightbulb), 'renderNextStepCompass debe usar icono lightbulb en tip');
    for (const e of ['🎯', '⏳', '💡']) {
        assert.equal(compassHtml.includes(e), false, `renderNextStepCompass no debe contener emoji ${e}`);
    }

    // 2. getStudentHomeTools devuelve iconKey válido para los 6 roles
    for (const role of ['CEO', 'TECNICO', 'FINANZAS', 'MARKETING', 'OPERACIONES_IA', 'AUXILIAR']) {
        state.user.role = role;
        const tools = ui.getStudentHomeTools(co, role);
        assert.ok(tools.length > 0, `getStudentHomeTools debe devolver herramientas para ${role}`);
        for (const t of tools) {
            assert.ok(t.iconKey && Object.prototype.hasOwnProperty.call(MARSKET_ICONS, t.iconKey), `Rol ${role}, herramienta ${t.id} debe tener iconKey válido en MARSKET_ICONS (actual: ${t.iconKey})`);
        }
    }

    // 3. Banner Tu Misión (fuente) sin emojis de chip de cuenta atrás ni cabecera
    const empCore = fs.readFileSync(path.join(ROOT_DIR, 'js/ui-empresa-core.js'), 'utf8');
    assert.ok(empCore.includes("bIco('clock', 'w-4 h-4')"), 'Banner Tu Misión debe usar SVG clock');
    assert.ok(empCore.includes("bIco('alert-triangle', 'w-4 h-4')"), 'Banner Tu Misión debe usar SVG alert-triangle');
    assert.ok(empCore.includes("bIco('check', 'w-4 h-4')"), 'Banner Tu Misión debe usar SVG check');
    assert.ok(empCore.includes("bIco('map', 'w-4 h-4')"), 'Banner Tu Misión debe usar SVG map');
    for (const e of ['⏱️ Cierre en', '🚨 ¡Último', '⌛ Plazo vencido']) {
        assert.equal(empCore.includes(e), false, `Banner Tu Misión no debe contener ${e}`);
    }

    // 4. renderAdminHome y estados vacíos de dashBlocks sin emojis sustituidos
    const adminHomeHtml = ui.renderAdminHome({ activeStats: {}, customsPendingCount: 0, deliveredCount: 2, activeSuggsCount: 1, pendingHrAll: 0, pendingAuxAll: 0, criticalBalanceCount: 0, pendingSanctionWithdrawals: 0 });
    assert.ok(adminHomeHtml.includes('<svg '), 'renderAdminHome debe renderizar SVG');
    for (const e of ['🏠', '📄', '🛃', '📝', '💬', '💡', '🕊️', '🏢', '💸', '🧩', '⚖️', '💰', '🔑', '🎮']) {
        assert.equal(adminHomeHtml.includes(e), false, `renderAdminHome no debe contener emoji ${e}`);
    }

    // 5. openCompanyCardModal usa SVG en botones de pie
    const uiCore = fs.readFileSync(path.join(ROOT_DIR, 'js/ui-core.js'), 'utf8');
    assert.ok(uiCore.includes("mIco('refresh', 'w-4 h-4')"), 'Carta Oficial debe usar SVG refresh');
    assert.ok(uiCore.includes("mIco('search', 'w-4 h-4')"), 'Carta Oficial debe usar SVG search');
    assert.ok(uiCore.includes("mIco('bar-chart', 'w-4 h-4')"), 'Carta Oficial debe usar SVG bar-chart');
    assert.ok(uiCore.includes("mIco('file-text', 'w-4 h-4')"), 'Carta Oficial debe usar SVG file-text');
    assert.ok(uiCore.includes("sm:whitespace-nowrap leading-tight text-center"), 'Carta Oficial debe evitar desborde en 360px con sm:whitespace-nowrap');

    // 6. Regresiones Goldfish (mt-0.5 en marsIcon, group-hover compilado, 360px renderAdminHome y previewFlightEfficiency)
    const bulbSvg = ctx.marsIcon('lightbulb', 'w-4 h-4 text-amber-300 mt-0.5');
    assert.ok(bulbSvg.includes('mt-0.5') && !bulbSvg.includes('mt-05'), 'marsIcon debe preservar el punto decimal en mt-0.5');
    assert.equal(empCore.includes('group-hover:text-white'), false, 'ui-empresa-core no debe usar group-hover:text-white (no compilada)');
    const docCore = fs.readFileSync(path.join(ROOT_DIR, 'js/ui-docente-core.js'), 'utf8');
    assert.ok(docCore.includes('flex-col sm:flex-row items-center justify-center gap-0.5 sm:gap-1'), 'renderAdminHome grid-cols-3 debe apilar icono/texto en móvil 360px');
    const techJs = fs.readFileSync(path.join(ROOT_DIR, 'js/ui-empresa-tech.js'), 'utf8');
    assert.ok(techJs.includes("pIco('zap', 'w-4 h-4 text-mars-cyan')"), 'previewFlightEfficiency debe mantener icono SVG zap');
    assert.equal(techJs.includes('⚡ Pre-cálculo en vivo:'), false, 'previewFlightEfficiency no debe revertir #ft-live-preview a emoji');
});

test('v2.1.89: Iconos sun y flower en MARSKET_ICONS y Modo Calma usa flower (no moon)', () => {
    const ctx = createMarsketContext();
    assert.ok(Object.prototype.hasOwnProperty.call(ctx.MARSKET_ICONS, 'sun'), 'Falta icono sun en MARSKET_ICONS');
    assert.ok(Object.prototype.hasOwnProperty.call(ctx.MARSKET_ICONS, 'flower'), 'Falta icono flower en MARSKET_ICONS');
    assert.ok(Object.prototype.hasOwnProperty.call(ctx.MARSKET_ICONS, 'moon'), 'Debe mantenerse moon para Modo Noche');

    const calmBtn = { innerHTML: '', className: '', title: '' };
    const loginCalmBtn = { innerHTML: '', className: '', title: '' };
    const origGet = ctx.document.getElementById;
    ctx.document.getElementById = (id) => {
        if (id === 'hud-btn-calm') return calmBtn;
        if (id === 'login-btn-calm') return loginCalmBtn;
        return origGet(id);
    };
    ctx.state.user = { admin: false, isVip: true, isStockGuest: false };
    ctx.ui.updateCalmButtonUI('calm');
    assert.ok(calmBtn.innerHTML.includes(ctx.MARSKET_ICONS.flower), 'hud-btn-calm debe renderizar flower');
    assert.equal(calmBtn.innerHTML.includes(ctx.MARSKET_ICONS.moon), false, 'hud-btn-calm ya no debe renderizar moon');
    assert.ok(loginCalmBtn.innerHTML.includes(ctx.MARSKET_ICONS.flower), 'login-btn-calm debe renderizar flower');
    ctx.document.getElementById = origGet;
});

test('v2.1.91 Sub-bloque A: globe/truck, renderClassRadarBar SVG, Coevaluación sin duplicar y chip HUD', () => {
    const ctx = createMarsketContext();
    assert.ok(Object.prototype.hasOwnProperty.call(ctx.MARSKET_ICONS, 'globe'), 'Falta icono globe en MARSKET_ICONS');
    assert.ok(Object.prototype.hasOwnProperty.call(ctx.MARSKET_ICONS, 'truck'), 'Falta icono truck en MARSKET_ICONS');

    // Barra de filtro por clases docente
    ctx.state.user = { admin: true, role: 'COORD_FYQ', isVip: false, isStockGuest: false };
    ctx.state.data = {
        config: { phaseSchedule: { I: { state: 'OPEN', end: '2027-01-31T23:59' } }, peerEvalPhase: 'I' },
        companies: {
            a1: { id: 'a1', name: 'Alpha', classGroup: 'A', deliverables: {}, orders: [], b2bMarket: [], flights: [] },
            t1: { id: 't1', name: 'Test 1', classGroup: 'TEST', isTestCompany: true, deliverables: {}, orders: [], b2bMarket: [], flights: [] }
        }
    };
    ctx.ui.currentClassFilter = 'ALL';
    const mockStats = {
        ALL: { companyCount: 1, totalPending: 3, deliveredDeliverables: 12, criticalBalanceCount: 0 },
        A: { companyCount: 1, totalPending: 2, deliveredDeliverables: 8, criticalBalanceCount: 0 },
        TEST: { companyCount: 1, totalPending: 1, deliveredDeliverables: 4, criticalBalanceCount: 0 }
    };
    const barHtml = ctx.ui.renderClassRadarBar(mockStats);
    assert.ok(barHtml.includes('<svg '), 'renderClassRadarBar debe renderizar iconos SVG');
    assert.ok(barHtml.includes(ctx.MARSKET_ICONS.globe), 'renderClassRadarBar debe usar SVG globe en TODAS');
    assert.ok(barHtml.includes(ctx.MARSKET_ICONS.flask), 'renderClassRadarBar debe usar SVG flask en PRUEBAS');
    assert.ok(barHtml.includes(ctx.MARSKET_ICONS['alert-triangle']), 'renderClassRadarBar debe usar SVG alert-triangle en trámites pendientes');
    assert.ok(barHtml.includes(ctx.MARSKET_ICONS['file-text']), 'renderClassRadarBar debe usar SVG file-text en entregables');
    for (const em of ['🌐', '🧪', '⚠️', '📄']) {
        assert.equal(barHtml.includes(em), false, `renderClassRadarBar no debe contener el emoji ${em}`);
    }

    // Docente no-COORD no ve TEST
    ctx.state.user = { admin: true, role: 'FYQ', isVip: false, isStockGuest: false };
    const barNoCoord = ctx.ui.renderClassRadarBar(mockStats);
    assert.equal(barNoCoord.includes('PRUEBAS'), false, 'Docente no-COORD no debe ver PRUEBAS');

    // Coevaluación en Inicio alumno: sin banner duplicado y sin "(25 S)"
    ctx.state.user = { admin: false, coId: 'a1', role: 'OPERACIONES_IA', isVip: false, isStockGuest: false };
    const homeContainer = {
        innerHTML: '',
        _children: [],
        appendChild(el) { this._children.push(el); this.innerHTML += el.innerHTML || ''; }
    };
    const origCreate = ctx.document.createElement;
    ctx.document.createElement = () => ({ innerHTML: '', className: '', setAttribute() {} });
    ctx.ui.getStudentNextStep = () => ({
        missionLabel: 'Coevaluación de equipo',
        missionValue: `<span>${ctx.marsIcon('handshake', 'w-4 h-4')}Evalúa el trabajo de tus socios (Fase I)</span>`,
        directActionView: 'resolutions',
        directSubTab: 'normas',
        directAnchorId: 'peer-eval-card',
        anchorId: 'peer-eval-card',
        directActionLabel: '<span>Hacer Coevaluación ➔</span>',
        tip: 'Rápida (25 s) y confidencial.'
    });
    assert.equal(typeof ctx.ui.viewStudentHome, 'function', 'ui.viewStudentHome debe existir');
    ctx.ui.viewStudentHome(homeContainer);
    assert.ok(homeContainer.innerHTML.length > 0, 'viewStudentHome debe renderizar contenido real');
    assert.equal(homeContainer.innerHTML.includes('aria-label="Coevaluación de equipo abierta"'), false, 'No debe duplicar el banner de coevaluación cuando ya está en Tu Turno Hoy');
    assert.equal(homeContainer.innerHTML.includes('(25 S)'), false, 'No debe aparecer (25 S) con S mayúscula');
    ctx.document.createElement = origCreate;

    // Formato de rol en chip HUD
    const uiCore = fs.readFileSync(path.join(ROOT_DIR, 'js/ui-core.js'), 'utf8');
    assert.ok(uiCore.includes("if (key === 'TECNICO') return 'TÉCNICO';"), 'HUD debe mostrar TÉCNICO con tilde');
    assert.ok(uiCore.includes("if (key === 'OPERACIONES_IA') return 'OPERACIONES E IA';"), 'HUD debe mostrar OPERACIONES E IA');
    assert.equal(uiCore.includes("cardBadge.textContent = '🃏'"), false, 'miniLogo no debe usar emoji 🃏');
});

test('v2.1.92 Sub-bloque A: 5 nuevos iconos SVG (81 totales) y migración de ui-core y ui-empresa-core', () => {
    const ctx = createMarsketContext();
    const keys = Object.keys(ctx.MARSKET_ICONS);
    assert.ok(keys.length >= 81, `Se esperan al menos 81 iconos, hay ${keys.length}`);
    for (const k of ['video', 'unlock', 'calendar', 'download', 'target']) {
        assert.ok(Object.prototype.hasOwnProperty.call(ctx.MARSKET_ICONS, k), `Falta icono ${k}`);
        const svg = ctx.marsIcon(k, 'w-4 h-4');
        assert.ok(svg.startsWith('<svg ') && svg.endsWith('</svg>'), `Icono ${k} debe ser SVG válido`);
    }

    const uiCore = fs.readFileSync(path.join(ROOT_DIR, 'js/ui-core.js'), 'utf8');
    const empCore = fs.readFileSync(path.join(ROOT_DIR, 'js/ui-empresa-core.js'), 'utf8');
    ctx.state.data = { config: { deliverableSchedule: { preliminaryReport: { guideDocUrl: 'https://docs.google.com/document/d/1abc123456789/edit' } } } };
    const tplHtml = ctx.ui.renderDocTemplateBtn('preliminaryReport');
    assert.ok(tplHtml.includes(ctx.MARSKET_ICONS['file-text']), 'renderDocTemplateBtn debe usar SVG file-text');
    assert.ok(tplHtml.includes(ctx.MARSKET_ICONS['clipboard-list']), 'renderDocTemplateBtn debe usar SVG clipboard-list');
    assert.equal(tplHtml.includes('📄'), false, 'renderDocTemplateBtn no debe usar emoji 📄');
    assert.equal(tplHtml.includes('📋'), false, 'renderDocTemplateBtn no debe usar emoji 📋');
    for (const forbidden of ['📅 Calendario de Entregas', '💡 Cómo recuperar saldo']) {
        assert.equal(uiCore.includes(forbidden), false, `ui-core.js no debe contener "${forbidden}"`);
    }
    for (const forbidden of ['⚔️ Duelos Generales', '🏆 Clasificación Liga Aeroespacial', '💶 Dividendos de Clasificación', '🧹 Borrar Todos los Avisos']) {
        assert.equal(empCore.includes(forbidden), false, `ui-empresa-core.js no debe contener "${forbidden}"`);
    }
});

test('v2.1.92 Sub-bloque B: icono scissors (82 totales) y migración de ui-empresa-tech, ui-empresa-market y ui-empresa-ops', () => {
    const ctx = createMarsketContext();
    const keys = Object.keys(ctx.MARSKET_ICONS);
    assert.ok(keys.length >= 82, `Se esperan al menos 82 iconos, hay ${keys.length}`);
    assert.ok(Object.prototype.hasOwnProperty.call(ctx.MARSKET_ICONS, 'scissors'), 'Falta icono scissors');
    const scSvg = ctx.marsIcon('scissors', 'w-4 h-4');
    assert.ok(scSvg.startsWith('<svg ') && scSvg.endsWith('</svg>'), 'Icono scissors debe ser SVG válido');

    const techJs = fs.readFileSync(path.join(ROOT_DIR, 'js/ui-empresa-tech.js'), 'utf8');
    const mktJs = fs.readFileSync(path.join(ROOT_DIR, 'js/ui-empresa-market.js'), 'utf8');
    const opsJs = fs.readFileSync(path.join(ROOT_DIR, 'js/ui-empresa-ops.js'), 'utf8');

    for (const forbidden of ['🎥 Ver Vídeo E', '📹 + Vídeo E', '✏️ Editar', '✂️ Separar unidades', '🤝 Vender sobra', '🚀 Enviar a Operaciones', '💾 Guardar Enlace de Vídeo']) {
        assert.equal(techJs.includes(forbidden), false, `ui-empresa-tech.js no debe contener "${forbidden}"`);
    }
    for (const forbidden of ['📤 Enviar a Finanzas', '🚀 Catálogo', '📡 Especiales I+D', '🧪 Piezas Especiales de 2.ª mano', '🛒 Añadir al Carrito', '🤝 Pedir lote directo']) {
        assert.equal(mktJs.includes(forbidden), false, `ui-empresa-market.js no debe contener "${forbidden}"`);
    }
    for (const forbidden of ['📋 Copiar Lista de Recados', '🏠 Todo de casa / reciclado', '📤 Subir Bitácora', '📋 Copiar Índice de Prompts Aprobados', '🚫 Anular</button>']) {
        assert.equal(opsJs.includes(forbidden), false, `ui-empresa-ops.js no debe contener "${forbidden}"`);
    }
});

test('v2.1.92 Sub-bloque C: migración SVG de ui-empresa-finance, ui-empresa-gov-brand y ui-stock-market', () => {
    const finJs = fs.readFileSync(path.join(ROOT_DIR, 'js/ui-empresa-finance.js'), 'utf8');
    const govJs = fs.readFileSync(path.join(ROOT_DIR, 'js/ui-empresa-gov-brand.js'), 'utf8');
    const stkJs = fs.readFileSync(path.join(ROOT_DIR, 'js/ui-stock-market.js'), 'utf8');

    for (const forbidden of ['💰 Ir a Finanzas', '🛒 Reabrir en Carrito', '📤 Enviar pedido a Finanzas', '🏷️ Nuestros anuncios en 2.ª mano', '📊 Copiar para Sheets', '⚙️ Revisar Partidas</button>']) {
        assert.equal(finJs.includes(forbidden), false, `ui-empresa-finance.js no debe contener "${forbidden}"`);
    }
    for (const forbidden of ['⚖️ Trámites y Asamblea', '🗳️ Votaciones del equipo', '📓 Actas de reuniones', '🚀 Permiso de Vuelo (AESA)', '🔒 Buzón confidencial al profesorado', '🚦 Coevaluación de equipo', '📤 Enviar propuesta al CEO']) {
        assert.equal(govJs.includes(forbidden), false, `ui-empresa-gov-brand.js no debe contener "${forbidden}"`);
    }
    for (const forbidden of ['📈 Bolsa Escolar', '🚀 3 reglas en 20 segundos', '💼 Acciones en tu cartera', '📜 Historial reciente', '👩‍🏫 Claustro', '🏆 Top 10', '💾 Guardar parámetros']) {
        assert.equal(stkJs.includes(forbidden), false, `ui-stock-market.js no debe contener "${forbidden}"`);
    }
});

test('v2.1.92 Sub-bloque D: migración SVG de ui-docente-core, ui-docente-eval y ui-docente-contest', () => {
    const docCore = fs.readFileSync(path.join(ROOT_DIR, 'js/ui-docente-core.js'), 'utf8');
    const docEval = fs.readFileSync(path.join(ROOT_DIR, 'js/ui-docente-eval.js'), 'utf8');
    const docContest = fs.readFileSync(path.join(ROOT_DIR, 'js/ui-docente-contest.js'), 'utf8');

    for (const forbidden of ['📝 Evaluar</button>', '🔎 Evidencias / IA', '📰 Publicaciones de Prensa y Lengua', '⚠ Ejecutar Restauración', '📄 AESA PDF']) {
        assert.equal(docCore.includes(forbidden), false, `ui-docente-core.js no debe contener "${forbidden}"`);
    }
    for (const forbidden of ['📊 Exportar Acta CSV', '👉 Corregir siguiente', '📸 Foto</button>', '💾 Guardar nota de esta empresa', '🎯 Visor</button>', '💾 Altura</button>', '🚫 Anular</button>', '🛠️ Herramientas ▾', '🚦 Coevaluación de Equipo · Mapa de Calor']) {
        assert.equal(docEval.includes(forbidden), false, `ui-docente-eval.js no debe contener "${forbidden}"`);
    }
    for (const forbidden of ['🖥️ Pantalla Completa', '🏆 Revelar 1º Gold', '🎖️ Revelar 5 Roles', '🖨️ Abrir Diplomas para Imprimir', '🎟️ Plazas Extra · Wildcards', '🛡️ Seguro de 2.º Lanzamiento']) {
        assert.equal(docContest.includes(forbidden), false, `ui-docente-contest.js no debe contener "${forbidden}"`);
    }
});

test('v2.1.92 Sub-bloque E: migración SVG de ui-docente-management', () => {
    const mgmt = fs.readFileSync(path.join(ROOT_DIR, 'js/ui-docente-management.js'), 'utf8');

    for (const forbidden of [
        '🔓 Abrir Fase\n',
        '🔒 Bloquear Fase\n',
        '🎛️ Fase Oficial Activa del Simulador',
        '📅 Cronograma Oficial de Fases (I – V)',
        '📄 Chuletas Alumnos (5 A4)',
        '💾 Guardar Cronograma',
        '🏆 Clasificación General — Liga Aeroespacial',
        '⚔️ Duelos Generales de Fase III',
        '🏁 Cerrar y Liquidar Ventana</button>',
        '⏳ Cronograma Maestro: Entregables Curriculares y Candados',
        '🔐 Verificador Automático de Permisos Google Drive',
        '💡 Buzón de Consultas, Bugs y Sugerencias',
        '🗑️ Purgar Resueltos / Antiguos',
        '🛠️ Solicitudes de Material Externo / I+D',
        '⚖️ Registro Central de Sanciones',
        '📢 Comunicado de Novedades de Fase',
        '👥 Perfiles Invitados Externos (PROF-XXXX)',
        '➕ Crear invitado PROF'
    ]) {
        assert.equal(mgmt.includes(forbidden), false, `ui-docente-management.js no debe contener "${forbidden}"`);
    }
    // Preservar aserciones existentes y popups print sin tailwind.css
    assert.equal(mgmt.includes('🔐 Verificador Drive'), true, 'Debe preservar pestaña Verificador Drive');
    assert.equal(mgmt.includes('<span>📄 Plantilla y Rúbrica</span>'), true, 'Debe preservar summary Plantilla y Rúbrica');
    assert.equal(mgmt.includes('🎯 Elegir Desafíos'), true, 'Debe preservar botón Elegir Desafíos');
    assert.equal(mgmt.includes('🌐 Todas'), true, 'Debe preservar filtro Todas en Duelos');
});

test('v2.1.95 Sub-bloque A: icono bell (85 totales), _formatCompassEmojiSvg ampliado, alertas y plazos en ui-core/ui-empresa-core', () => {
    const ctx = createMarsketContext();
    assert.ok(Object.keys(ctx.MARSKET_ICONS).length >= 85, 'Debe haber al menos 85 iconos en MARSKET_ICONS');
    assert.equal(typeof ctx.MARSKET_ICONS.bell, 'string');

    // _formatCompassEmojiSvg soporta nuevos emojis y puntos de estado
    assert.match(ctx.ui._formatCompassEmojiSvg('📢 Publica la acción'), new RegExp(ctx.MARSKET_ICONS.megaphone.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')));
    assert.match(ctx.ui._formatCompassEmojiSvg('🔥 ¡ÚLTIMAS 5H!'), new RegExp(ctx.MARSKET_ICONS.zap.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')));
    assert.match(ctx.ui._formatCompassEmojiSvg('🔔 2 avisos'), new RegExp(ctx.MARSKET_ICONS.bell.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')));
    assert.match(ctx.ui._formatCompassEmojiSvg('⚠️ PLAZO EXPIRADO'), new RegExp(ctx.MARSKET_ICONS['alert-triangle'].replace(/[.*+?^${}()|[\]\\]/g, '\\$&')));
    assert.match(ctx.ui._formatCompassEmojiSvg('🟢 Recepción OK'), /bg-mars-green/);
    assert.match(ctx.ui._formatCompassEmojiSvg('🟡 Recepción Parcial'), /bg-mars-yellow/);
    assert.match(ctx.ui._formatCompassEmojiSvg('🔴 Denegada'), /bg-mars-magenta/);

    // B2B fair price badge con marsDot
    const core = fs.readFileSync(path.join(ROOT_DIR, 'js/ui-core.js'), 'utf8');
    const emp = fs.readFileSync(path.join(ROOT_DIR, 'js/ui-empresa-core.js'), 'utf8');
    for (const forbidden of [
        '<span class="text-xl">🚨</span>',
        '📤 Ir a Entregables ➔',
        '🔔 ${myNotifs.length}',
        '🚨 ${overdueMatches}',
        '🚨 NÚMEROS ROJOS',
        '<span class="sm:hidden">📦 Taller</span>',
        '<span class="hidden sm:inline">📦 Taller y Recepción</span>',
        '<span class="sm:hidden">🤖 Bitácora IA</span>',
        '<span class="sm:hidden">🏷️ Identidad</span>',
        '<span class="sm:hidden">📢 Campañas</span>',
        '🔴 PLAZO EXPIRADO',
        '🟢 ACTIVO / EN PLAZO',
        '🟢 Chollo',
        '🟡 Precio similar',
        '🔴 Más caro que nuevo'
    ]) {
        assert.equal(core.includes(forbidden), false, `ui-core.js no debe contener "${forbidden}"`);
    }
    assert.equal(emp.includes('this._formatCompassEmojiSvg(this.escapeHTML(step.dlBadge.text)'), true, 'ui-empresa-core.js debe renderizar step.dlBadge.text vía _formatCompassEmojiSvg');
    // Exclusiones aprobadas: guías y modales de onboarding se preservan intactos
    assert.equal(core.includes('showOnboarding('), true);
    assert.equal(core.includes('showGuide('), true);
});

test('v2.1.95 Sub-bloque B: migración SVG/marsDot en ui-empresa-core y ui-empresa-gov-brand (incl. 3 dlBadge y Coevaluación)', () => {
    const emp = fs.readFileSync(path.join(ROOT_DIR, 'js/ui-empresa-core.js'), 'utf8');
    const gov = fs.readFileSync(path.join(ROOT_DIR, 'js/ui-empresa-gov-brand.js'), 'utf8');

    // Los 3 llamadores heredados de getDeadlineStatus() ahora usan _formatCompassEmojiSvg
    for (const expr of [
        'this._formatCompassEmojiSvg(this.escapeHTML(dlStatus.text)',
        'this._formatCompassEmojiSvg(this.escapeHTML(subDlBadge.text)',
        'this._formatCompassEmojiSvg(this.escapeHTML(prSubBadge.text)'
    ]) {
        assert.equal(emp.includes(expr), true, `ui-empresa-core.js debe usar ${expr}`);
    }

    for (const forbidden of [
        '[ 🏅 Ver Medalla ➔ ]',
        '[ 👁️ Ver Notificación ➔ ]',
        '📊 Escala de valoración global',
        '🔒 FASE ${phase.phaseCode} // BLOQUEADA',
        '⏳ PENDIENTE</span>',
        '⚙️ EN TALLER</span>',
        '🟡 EN REVISIÓN CEO</span>',
        '📥 Por revisar hoy',
        '📋 Todos (${totalTrayPendingItems})',
        '⚡ Solo Urgentes (${urgentCount})',
        '🚨 SUBSANACIÓN DOCENTE',
        '🚨 SUBSANACIÓN PRENSA',
        '<span class="text-xl shrink-0">🚨</span>'
    ]) {
        assert.equal(emp.includes(forbidden), false, `ui-empresa-core.js no debe contener "${forbidden}"`);
    }

    for (const forbidden of [
        '✅ Coevaluación Fase',
        '🟢 Cumple',
        '🟡 Irregular',
        '🔴 No aporta',
        '⬜ Vacante',
        '👤 Tú (Autoevaluación)',
        '📤 Enviar coevaluación Fase',
        '⏳ Paso 3: En revisión por Coordinación Docente',
        '❌ Propuesta Rechazada por Coordinación',
        '🎨 Identidad Corporativa Pendiente de Propuesta',
        '🏷️ Eslogan y Logo',
        '📊 Datos del cohete y costes para tus anuncios',
        '📡 Ver Mis Campañas ➔'
    ]) {
        assert.equal(gov.includes(forbidden), false, `ui-empresa-gov-brand.js no debe contener "${forbidden}"`);
    }

    // Preservado obligatorio
    assert.equal(gov.includes('👉 Te toca votar'), true, 'Debe preservar 👉 Te toca votar');
    assert.equal(gov.includes('marsRoleIcon(role,'), true, 'Coevaluación debe usar marsRoleIcon');
});

test('v2.1.95 Sub-bloque C: migración SVG/marsDot en Tech, Market, Ops, Finance y Bolsa (incl. GF-2194-03/04)', () => {
    const tech = fs.readFileSync(path.join(ROOT_DIR, 'js/ui-empresa-tech.js'), 'utf8');
    const mkt = fs.readFileSync(path.join(ROOT_DIR, 'js/ui-empresa-market.js'), 'utf8');
    const ops = fs.readFileSync(path.join(ROOT_DIR, 'js/ui-empresa-ops.js'), 'utf8');
    const fin = fs.readFileSync(path.join(ROOT_DIR, 'js/ui-empresa-finance.js'), 'utf8');
    const stk = fs.readFileSync(path.join(ROOT_DIR, 'js/ui-stock-market.js'), 'utf8');

    assert.equal(tech.includes('🔴 DENEGADA'), false, 'ui-empresa-tech.js debe migrar 🔴 DENEGADA a marsDot');
    assert.equal(tech.includes('📦 Pedidos (${techPendingCount})'), false);
    assert.equal(tech.includes('📋 Hoja de Taller'), false);

    assert.equal(mkt.includes('♻️ Con 2.ª mano'), false);
    assert.equal(mkt.includes('✨ Todas ('), false);
    assert.equal(mkt.includes('📡 Mis Órdenes'), false);

    assert.equal(ops.includes('rgba(0, 255, 102, 0.15)'), false, 'GF-2194-04: ui-empresa-ops.js no debe usar color inline #00ff66');
    assert.equal(ops.includes('rgba(255, 0, 85, 0.15)'), false, 'GF-2194-04: ui-empresa-ops.js no debe usar color inline #ff0055');
    assert.equal(ops.includes('📦 Recepción de Compras'), false);

    const compassStLabelMatches = fin.match(/this\._formatCompassEmojiSvg\(this\.escapeHTML\(this\.formatOrderStatusLabel\(/g) || [];
    assert.ok(compassStLabelMatches.length >= 3, `viewOrders debe convertir los 3 formatOrderStatusLabel restantes vía _formatCompassEmojiSvg (actual: ${compassStLabelMatches.length})`);
    assert.equal(fin.includes('this._formatCompassEmojiSvg(this.escapeHTML(stLabel)'), true, 'viewOrders también debe convertir stLabel vía _formatCompassEmojiSvg');
    assert.equal(fin.includes('📊 Exportar movimientos para Economía'), false);

    assert.equal(stk.includes('🟢 COMPRA'), false);
    assert.equal(stk.includes('🔴 VENTA'), false);
    assert.equal(stk.includes('📈 Cargando Bolsa Escolar'), false);
});

test('v2.1.95 Sub-bloque D: migración SVG/marsDot en Docente, Evaluación, Concurso y Coordinación (incl. GF-2194-01/02 y ↩️)', () => {
    const ctx = createMarsketContext();
    const backHtml = ctx.ui._formatCompassEmojiSvg('↩️ Devuelto', 'w-3.5 h-3.5 shrink-0');
    assert.match(backHtml, /<svg/, '_formatCompassEmojiSvg debe convertir ↩️ a SVG');
    assert.equal(backHtml.includes('↩'), false, '_formatCompassEmojiSvg no debe dejar ↩ en el texto');

    const docCore = fs.readFileSync(path.join(ROOT_DIR, 'js/ui-docente-core.js'), 'utf8');
    const docEval = fs.readFileSync(path.join(ROOT_DIR, 'js/ui-docente-eval.js'), 'utf8');
    const docContest = fs.readFileSync(path.join(ROOT_DIR, 'js/ui-docente-contest.js'), 'utf8');
    const docMgmt = fs.readFileSync(path.join(ROOT_DIR, 'js/ui-docente-management.js'), 'utf8');

    // ui-docente-core.js
    for (const f of ['⚠️ Enlace Drive no válido', '📄 Abrir documento ↗', '📝 Evaluar en LEN', '✍️ Redactar en Órbita', '✅ Sin acciones publicitarias pendientes', '[ 🚨 INICIALIZAR RESET GENERAL DE FÁBRICA ]']) {
        assert.equal(docCore.includes(f), false, `ui-docente-core.js no debe contener "${f}"`);
    }
    assert.equal(docCore.includes('🖨️ Imprimir / Guardar PDF'), true, 'Popup print AESA debe preservar emoji (sin tailwind.css)');

    // ui-docente-eval.js
    for (const f of ['📋 Resumen de Entregas de una Clase', '📄 Exportar Listado (PDF)', '📥 Descargar Trabajos PDF']) {
        assert.equal(docEval.includes(f), false, `ui-docente-eval.js no debe contener "${f}"`);
    }

    // ui-docente-contest.js + GF-2194-01
    assert.equal(docContest.includes("'bg-amber-700 text-white'"), false, 'GF-2194-01: Revelar 3º no debe usar bg-amber-700');
    assert.equal(docContest.includes("'bg-amber-500 text-black'"), true, 'GF-2194-01: Revelar 3º debe usar bg-amber-500 text-black');
    assert.equal(docContest.includes('🔒 ???'), false);
    assert.equal(docContest.includes("tabBtn('launches', '🚀 Marcador en Directo (E)')"), false);
    assert.equal(docContest.includes("tabBtn('podium', '🏆 Podio y 6 Galardones')"), false);
    // Podio preservado
    assert.equal(docContest.includes('🥉 Revelar 3º'), true);
    assert.equal(docContest.includes('🥈 Revelar 2º'), true);

    // ui-docente-management.js + GF-2194-02
    for (const f of [
        '✅ Aprobar e integrar (',
        '🏪 Estudio Precios € / CSV',
        '👁️ Revisar en Aduana ➔',
        '[ 👁️ Revelar PINs ]',
        '[ 🔒 Ocultar PINs ]',
        '🏆 Clasificación & IGE',
        '🏅 Medallas y Exclusivas',
        '💸 Dividendos Fase II',
        '🏁 Fase V: Concurso Final',
        '🔴 Apagado',
        '🧪 Solo TEST',
        '🟢 Activo (A–F)',
        '⚠️ Empate exacto en corte de división',
        '📅 Cronograma Maestro (24 Entregables)',
        '📢 Comunicado de Fase',
        '⏳ Comprobando conexión con Google Apps Script...',
        '⚫ Apagado',
        '✨ Eslogan / Tagline oficial'
    ]) {
        assert.equal(docMgmt.includes(f), false, `ui-docente-management.js no debe contener "${f}"`);
    }
    assert.equal(docMgmt.includes("marsIcon('check-circle', 'w-4 h-4 shrink-0') : '') : (typeof marsDot === 'function' ? marsDot('green')"), true, 'GF-2194-02: Promoción (A–F) activo debe usar check-circle');

    // Exclusiones preservadas
    assert.equal(docMgmt.includes('🔐 Verificador Drive'), true);
    assert.equal(docMgmt.includes('<span>📄 Plantilla y Rúbrica</span>'), true);
    assert.equal(docMgmt.includes('🎯 Elegir Desafíos'), true);
    assert.equal(docMgmt.includes('🌐 Todas'), true);
});

test('v2.1.96 (prep): título Entregables en un solo span, Próxima apertura si está bloqueada y limpieza emojis Opción B', () => {
    const ctx = createMarsketContext();
    const emp = fs.readFileSync(path.join(ROOT_DIR, 'js/ui-empresa-core.js'), 'utf8');
    const core = fs.readFileSync(path.join(ROOT_DIR, 'js/ui-core.js'), 'utf8');
    const fin = fs.readFileSync(path.join(ROOT_DIR, 'js/ui-empresa-finance.js'), 'utf8');
    const ops = fs.readFileSync(path.join(ROOT_DIR, 'js/ui-empresa-ops.js'), 'utf8');
    const gov = fs.readFileSync(path.join(ROOT_DIR, 'js/ui-empresa-gov-brand.js'), 'utf8');
    const docEval = fs.readFileSync(path.join(ROOT_DIR, 'js/ui-docente-eval.js'), 'utf8');

    // 1. Título flex de Entregables con la fase dentro del mismo <span>
    assert.equal(emp.includes("<span>${isCEO ? 'Supervisión de Entregables' : 'Entregables'} · ${phaseFilter === 'ALL'"), true);

    // 2. renderDeliverableBallAndCountdown: bloqueada por fecha -> Próxima apertura (no Tu turno)
    const fakeUi = {
        getEffectiveRole: () => 'TECNICO',
        isDeliverableLocked: () => true
    };
    const origLocked = ctx.ui.isDeliverableLocked;
    const origRole = ctx.ui.getEffectiveRole;
    ctx.ui.getEffectiveRole = fakeUi.getEffectiveRole;
    ctx.ui.isDeliverableLocked = fakeUi.isDeliverableLocked;
    const lockedBadge = ctx.ui.renderDeliverableBallAndCountdown(
        { key: 'informe_tec_final_mat', role: 'TECNICO' },
        null,
        '2027-02-15T23:59',
        {}
    );
    assert.match(lockedBadge, /Próxima apertura/);
    assert.equal(lockedBadge.includes('Tu turno'), false);
    const returnedBadge = ctx.ui.renderDeliverableBallAndCountdown(
        { key: 'informe_tec_final_mat', role: 'TECNICO' },
        { status: 'RETURNED_BY_TEACHER' },
        '2027-02-15T23:59',
        {}
    );
    assert.match(returnedBadge, /Subsanar/);
    ctx.ui.isDeliverableLocked = origLocked;
    ctx.ui.getEffectiveRole = origRole;

    // 3. Limpieza Opción B en los 6 módulos
    assert.equal(emp.includes('🔒 Se abrirá el '), false);
    assert.equal(emp.includes('⚠️ Corregir'), false);
    assert.equal(emp.includes('🟢 En manos del docente'), false);
    assert.equal(core.includes('<span class="sm:hidden">🔒</span>'), false);
    assert.equal(fin.includes('⏳ Límite de 2 pedidos B2C pendientes en Finanzas'), false);
    assert.equal(fin.includes('📊 Exportar tabla para Economía (opcional)'), false);
    assert.equal(ops.includes('🔒 Turno de Operaciones e IA'), false);
    assert.equal(gov.includes('⏳ Solicitud Pendiente en Coordinación'), false);
    assert.equal(gov.includes('❌ Solicitud Denegada por Coordinación'), false);
    assert.equal(gov.includes('👉 Te toca votar'), true);
    assert.equal(docEval.includes('⏳ Comprobando '), false);
    assert.equal(docEval.includes('🔴 Entregables con permisos bloqueados'), false);
    assert.equal(docEval.includes('🔐 Verificador Drive'), true);
});

test('v2.1.94 Sub-bloque A: 84 iconos (x-circle, info), marsDot, 6 cabeceras flex y vistas clave de ui-core/ui-empresa-core', () => {
    const ctx = createMarsketContext();
    assert.ok(Object.keys(ctx.MARSKET_ICONS).length >= 84, 'Debe haber al menos 84 iconos en MARSKET_ICONS');
    assert.equal(typeof ctx.MARSKET_ICONS['x-circle'], 'string');
    assert.equal(typeof ctx.MARSKET_ICONS.info, 'string');
    assert.equal(typeof ctx.marsDot, 'function');
    assert.match(ctx.marsDot('green'), /bg-mars-green/);
    assert.match(ctx.marsDot('red'), /bg-mars-magenta/);
    assert.match(ctx.marsDot('yellow'), /bg-mars-yellow/);
    assert.match(ctx.marsDot('cyan'), /bg-mars-cyan/);
    assert.match(ctx.marsDot('invalid'), /bg-slate-400/);

    const core = fs.readFileSync(path.join(ROOT_DIR, 'js/ui-core.js'), 'utf8');
    const emp = fs.readFileSync(path.join(ROOT_DIR, 'js/ui-empresa-core.js'), 'utf8');
    const docCore = fs.readFileSync(path.join(ROOT_DIR, 'js/ui-docente-core.js'), 'utf8');

    // Pastilla Brent sin emojis
    assert.equal(core.includes('🛢️ Energía (Brent)'), false);
    assert.equal(core.includes("marsIcon('fuel'"), true);
    assert.equal(core.includes("marsIcon('info'"), true);
    assert.equal(core.includes('_formatCompassEmojiSvg'), true);

    // Ninguna cabecera h1-h4 debe usar inline-flex (evita que se pegue al span superior)
    for (const [name, src] of [['ui-core.js', core], ['ui-empresa-core.js', emp], ['ui-docente-core.js', docCore]]) {
        assert.equal(/<h[1-4][^>]*inline-flex/.test(src), false, `${name} no debe tener <h1-h4> con inline-flex`);
    }

    // Emojis clave de las 5 capturas migrados en ui-empresa-core.js
    for (const forbidden of [
        '📍 FASE ACTUAL //',
        '👥 Equipos:',
        '🚀 Permiso de Vuelo (AESA)',
        '📰 Prensa CEO',
        '🔴 Tu turno ahora',
        '🔵 Tu turno',
        '📊 Tu resumen de contratos',
        '🔓 Ventana de selección abierta',
        '📈 ¿Cómo subir nuestro IGE'
    ]) {
        assert.equal(emp.includes(forbidden), false, `ui-empresa-core.js no debe contener "${forbidden}"`);
    }
});

test('v2.1.94 Sub-bloque B: migración SVG/marsDot en Tech, Market, Ops, Finance, Gov/Brand y Bolsa', () => {
    const tech = fs.readFileSync(path.join(ROOT_DIR, 'js/ui-empresa-tech.js'), 'utf8');
    const mkt = fs.readFileSync(path.join(ROOT_DIR, 'js/ui-empresa-market.js'), 'utf8');
    const ops = fs.readFileSync(path.join(ROOT_DIR, 'js/ui-empresa-ops.js'), 'utf8');
    const fin = fs.readFileSync(path.join(ROOT_DIR, 'js/ui-empresa-finance.js'), 'utf8');
    const gov = fs.readFileSync(path.join(ROOT_DIR, 'js/ui-empresa-gov-brand.js'), 'utf8');
    const stk = fs.readFileSync(path.join(ROOT_DIR, 'js/ui-stock-market.js'), 'utf8');

    for (const f of ['✅ E Verificada', '🏆 RÉCORD', '✅ Licencia AESA activa', '🏆 Mejor E', '🚀 Altura Récord', '🎯 Verificados']) {
        assert.equal(tech.includes(f), false, `ui-empresa-tech.js no debe contener "${f}"`);
    }
    for (const f of ['🛒 Carrito (', '♻️ 2.ª mano (', '🏷️ Tu anuncio en venta', '🛢️ Brent']) {
        assert.equal(mkt.includes(f), false, `ui-empresa-market.js no debe contener "${f}"`);
    }
    for (const f of ['⚠️ DEVUELTO A TÉCNICO', '⚙️ EN TALLER (OPERARIO)', '⏳ REMITIDO AL CEO', '🟡 EN REVISIÓN CEO']) {
        assert.equal(ops.includes(f), false, `ui-empresa-ops.js no debe contener "${f}"`);
    }
    for (const f of ['🚀 Catálogo oficial · I+D', '⚠️ Bloqueo 72h caducado', '📊 Exportar tabla para Economía (Sheets / CSV)', '👉 Requieren tu acción', '⏳ Esperando a otro departamento', '🚨 Empresa en Números Rojos']) {
        assert.equal(fin.includes(f), false, `ui-empresa-finance.js no debe contener "${f}"`);
    }
    for (const f of ['⏳ Cambio de nombre en revisión', '🔒 BLOQUEADA', '👉 TURNO CEO · LISTA', '📦 1ª COMPRA EN OPS']) {
        assert.equal(gov.includes(f), false, `ui-empresa-gov-brand.js no debe contener "${f}"`);
    }
    for (const f of ['💼 Invitado Claustro', '⏳ Órdenes pendientes', 'En ranking ✅']) {
        assert.equal(stk.includes(f), false, `ui-stock-market.js no debe contener "${f}"`);
    }
    // Preservados
    assert.equal(gov.includes('👉 Te toca votar'), true, 'Debe preservar 👉 Te toca votar');
});

test('v2.1.94 Sub-bloque C: migración SVG/marsDot en ui-docente-core, ui-docente-eval y ui-docente-contest', () => {
    const docCore = fs.readFileSync(path.join(ROOT_DIR, 'js/ui-docente-core.js'), 'utf8');
    const docEval = fs.readFileSync(path.join(ROOT_DIR, 'js/ui-docente-eval.js'), 'utf8');
    const docContest = fs.readFileSync(path.join(ROOT_DIR, 'js/ui-docente-contest.js'), 'utf8');

    for (const f of ['📂 Histórico resuelto', '🚀 Licencias de Lanzamiento AESA (Fase II)', '🧭 Tu Hoja de Ruta Hoy', '👉 Corregir ahora']) {
        assert.equal(docCore.includes(f), false, `ui-docente-core.js no debe contener "${f}"`);
    }
    for (const f of ['🤖 Bitácora IA (DOC_4)', '🎯 Corregir con Visor', '✏️ Rúbrica', '👁️ Ver corrección', '🟢 Nota:', '🟡 Entregado sin nota']) {
        assert.equal(docEval.includes(f), false, `ui-docente-eval.js no debe contener "${f}"`);
    }
    for (const f of ['🔒 Borrador privado', '🟢 VEREDICTO OFICIAL PROCLAMADO', '🎬 Suspense Gala:', '🔒 CANDIDATAS CONFIRMADAS', '🏆 RESULTADOS OFICIALES PUBLICADOS', '🛡️ Seguro Opcional de 2.º Lanzamiento']) {
        assert.equal(docContest.includes(f), false, `ui-docente-contest.js no debe contener "${f}"`);
    }
});

test('v2.1.94 Sub-bloque D: migración SVG/marsDot en ui-docente-management (Coordinación)', () => {
    const mgmt = fs.readFileSync(path.join(ROOT_DIR, 'js/ui-docente-management.js'), 'utf8');

    for (const f of [
        '📂 Histórico de Solicitudes I+D',
        '📂 Histórico de Alertas Archivadas',
        '📂 Histórico de Cambios de Denominación',
        '📂 Histórico de Traspasos B2B Resueltos',
        '⏳ AESA Pend.',
        '🔒 Sin AESA',
        '🤝 B2B',
        '📊 Desglose de las 5 Barras Departamentales',
        '⚖️ Penalizaciones (tope',
        '🟢 Compra Abierta',
        '📢 Aviso F3 Activo',
        '🟢 Promoción (A–F)',
        '🤖 Sanciones Automáticas Art. 12',
        '⚡ Emitir sanción directa:'
    ]) {
        assert.equal(mgmt.includes(f), false, `ui-docente-management.js no debe contener "${f}"`);
    }
    // Preservados
    assert.equal(mgmt.includes('🔐 Verificador Drive'), true);
    assert.equal(mgmt.includes('<span>📄 Plantilla y Rúbrica</span>'), true);
    assert.equal(mgmt.includes('🎯 Elegir Desafíos'), true);
    assert.equal(mgmt.includes('🌐 Todas'), true);
});
