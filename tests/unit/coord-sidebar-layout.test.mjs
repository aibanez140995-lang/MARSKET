import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';

function buildUiHarness(userOverrides = {}, extraCompanies = null) {
    const configCode = fs.readFileSync('js/config.js', 'utf8');
    const uiCoreCode = fs.readFileSync('js/ui-core.js', 'utf8');
    const iconsCode = fs.readFileSync('js/icons.js', 'utf8');
    const docenteCoreCode = fs.readFileSync('js/ui-docente-core.js', 'utf8');
    const docenteEvalCode = fs.readFileSync('js/ui-docente-eval.js', 'utf8');
    const docenteMgmtCode = fs.readFileSync('js/ui-docente-management.js', 'utf8');

    const companies = extraCompanies || {
        CO_A1: {
            id: 'CO_A1',
            name: 'Ares <Rocket>',
            classGroup: 'A',
            balance: 150,
            deliverables: {
                preliminaryReport: { status: 'DELIVERED_TO_TEACHER', driveUrl: 'https://docs.google.com/document/d/p1/edit', updatedAt: 2000, resubmittedAfterTeacherReturn: true },
                hoja_taller_fyq: { status: 'DELIVERED_TO_TEACHER', driveUrl: 'https://docs.google.com/document/d/t1/edit', updatedAt: 1000 },
                budgetInitial: { status: 'DELIVERED_TO_TEACHER', driveUrl: 'https://docs.google.com/spreadsheets/d/b1/edit', updatedAt: 1500 }
            },
            grades: {
                FYQ: { scores: { c_ws: 8.8 }, updatedAt: 1200, final: 8.8 }
            }
        },
        CO_A2: {
            id: 'CO_A2',
            name: 'NovaLab',
            classGroup: 'A',
            balance: 800,
            deliverables: {
                preliminaryReport: { status: 'DELIVERED_TO_TEACHER', driveUrl: 'https://docs.google.com/document/d/p2/edit', updatedAt: 2500 },
                hoja_taller_fyq: { status: 'DELIVERED_TO_TEACHER', driveUrl: 'https://docs.google.com/document/d/t2/edit', updatedAt: 2500 }
            },
            grades: {}
        },
        CO_TEST: {
            id: 'CO_TEST',
            name: 'Test Sandbox',
            classGroup: 'TEST',
            isTestCompany: true,
            balance: 1000,
            deliverables: {},
            grades: {}
        }
    };

    const notifications = [];
    const navEl = { innerHTML: '', children: [], classList: { toggle() {}, add() {}, remove() {} } };
    const mainNavEl = { classList: { toggle() {}, add() {}, remove() {}, contains: () => false } };

    const sandbox = {
        console,
        Date,
        Math,
        JSON,
        Number,
        String,
        Boolean,
        Array,
        Object,
        Set,
        Map,
        Intl,
        encodeURI,
        decodeURI,
        setTimeout,
        clearTimeout,
        localStorage: {
            _map: new Map(),
            getItem(k) { return this._map.has(k) ? this._map.get(k) : null; },
            setItem(k, v) { this._map.set(k, String(v)); }
        },
        document: {
            addEventListener() {},
            getElementById(id) {
                if (id === 'nav-container') return navEl;
                if (id === 'hud-nav') return mainNavEl;
                return null;
            },
            querySelector() { return null; },
            createElement(tag) {
                const sub = { innerHTML: '' };
                const elObj = {
                    tagName: tag,
                    innerHTML: '',
                    _sub: sub,
                    querySelector(sel) {
                        if (sel === '#admin-subtab-container') return sub;
                        return null;
                    },
                    appendChild(child) {
                        if (child && child.innerHTML) elObj.innerHTML += child.innerHTML;
                        if (child && child._sub) elObj._sub = child._sub;
                    }
                };
                return elObj;
            }
        },
        window: { addEventListener() {} },
        state: {
            user: { admin: true, role: 'COORD_GENERAL', isCoordinator: true, ...userOverrides },
            data: {
                companies,
                config: {
                    currentPhase: 'II',
                    brent: { enabled: false },
                    featureFlags: { medals: 'off', cards: 'off', league: 'off', brent: 'off' },
                    deadlines: {}
                },
                suggestionsToAlex: [{ id: 's1', status: 'PENDIENTE', text: 'Duda prueba' }],
                b2bContracts: [],
                securityIncidents: [],
                pendingCustom: []
            },
            calculateBomCost() { return 0; },
            _parseSafeTs(v) { return Number(v) || 0; }
        }
    };

    vm.createContext(sandbox);
    vm.runInContext(iconsCode, sandbox);
    vm.runInContext(configCode, sandbox);
    vm.runInContext(uiCoreCode, sandbox);
    vm.runInContext('globalThis.ui = ui;', sandbox);
    vm.runInContext(`
        Object.assign(ui, {
            renderAdminDash() { return '<div data-mock="dash"></div>'; },
            renderAdminLaunchLicensePanel() { return ''; },
            renderFlightVerificationPanel() { return ''; },
            renderFyqReceptionPanel() { return ''; },
            renderMktActionReceptionPanel() { return ''; },
            renderPressReleaseReceptionPanel() { return ''; },
            renderAdminContracts() { return '<div data-mock="contracts"></div>'; },
            renderAdminContractWindowsTab() { return '<div data-mock="windows"></div>'; },
            renderAdminFinance() { return '<div data-mock="finance"></div>'; },
            renderAdminStartups() { return '<div data-mock="startups"></div>'; },
            renderAdminTelemetry() { return '<div data-mock="telemetry"></div>'; },
            renderAdminHR() { return '<div data-mock="hr"></div>'; },
            renderAdminInbox() { return '<div data-mock="inbox"></div>'; },
            renderAdminBackups() { return '<div data-mock="backups"></div>'; },
            renderAdminSanctions() { return '<div data-mock="sanctions"></div>'; },
            renderAdminContest() { return '<div data-mock="contest"></div>'; },
            renderAdminGamifLeagueSubTab() { return '<div data-mock="gamif_league"></div>'; },
            renderAdminGamifMedalsSubTab() { return '<div data-mock="gamif_medals"></div>'; },
            renderBrentAdminPanel() { return '<div data-mock="gamif_brent"></div>'; },
            renderFeatureFlagsPanel() { return '<div data-mock="gamif_flags"></div>'; },
            renderDividendsAdminPanel() { return '<div data-mock="gamif_dividends"></div>'; },
            renderAdminGamifAnnouncementSubTab() { return '<div data-mock="announcement"></div>'; },
            viewNewsBoard(el) { el.innerHTML = '<div data-mock="orbita"></div>'; },
            viewDossier(el) { el.innerHTML = '<div data-mock="dossier"></div>'; },
            viewMarket(el) { el.innerHTML = '<div data-mock="market"></div>'; },
            notify(msg, type) { notifications.push({ msg, type }); },
            render() {}
        });
    `.replace('notifications.push', 'globalThis.__notifPush'), sandbox);
    sandbox.__notifPush = (m, t) => notifications.push({ msg: m, type: t });
    vm.runInContext(docenteCoreCode, sandbox);
    vm.runInContext(docenteEvalCode, sandbox);
    vm.runInContext(docenteMgmtCode, sandbox);
    // Re-enlazar mocks ligeros sobre métodos que sobreescribe docente-management si queremos aislarlos
    vm.runInContext(`
        ui.renderAdminGamifLeagueSubTab = () => '<div data-mock="gamif_league"></div>';
        ui.renderAdminGamifMedalsSubTab = () => '<div data-mock="gamif_medals"></div>';
        ui.renderBrentAdminPanel = () => '<div data-mock="gamif_brent"></div>';
        ui.renderFeatureFlagsPanel = () => '<div data-mock="gamif_flags"></div>';
        ui.renderDividendsAdminPanel = () => '<div data-mock="gamif_dividends"></div>';
        ui.renderAdminContractWindowsTab = () => '<div data-mock="windows"></div>';
        ui.notify = (msg, type) => globalThis.__notifPush(msg, type);
    `, sandbox);

    return { sandbox, notifications };
}

test('Opción C Coordinación: 3 fijos arriba, 4 carpetas plegables, separación Buzón/HR y portada Resumen Hoy', () => {
    const { sandbox } = buildUiHarness({ role: 'COORD_GENERAL', isCoordinator: true });
    const { ui, document } = sandbox;

    ui.adminTab = 'home';
    const host = document.createElement('div');
    ui.viewAdmin(host);

    const html = host.innerHTML;
    assert.ok(html.includes('Menú lateral de Coordinación'), 'Debe renderizar el sidebar de Coordinación');
    assert.ok(!html.includes('Áreas de Coordinación'), 'No deben existir las antiguas 3 áreas horizontales');
    assert.ok(html.includes('Resumen Hoy'), 'Debe incluir Resumen Hoy fijo');
    assert.ok(html.includes('Trámites'), 'Debe incluir Trámites fijo');
    assert.ok(html.includes('Evaluación y Actas'), 'Debe incluir Evaluación y Actas fijo');
    assert.ok(html.includes('Atención y Startups'), 'Debe incluir carpeta Atención y Startups');
    assert.ok(html.includes('Gamificación'), 'Debe incluir carpeta Gamificación');
    assert.ok(html.includes('Mundo MARS-KET'), 'Debe incluir carpeta Mundo MARS-KET');
    assert.ok(html.includes('Sistema'), 'Debe incluir carpeta Sistema');

    const subHtml = host._sub.innerHTML;
    assert.ok(subHtml.includes('Resumen de Coordinación'), 'La portada home debe renderizar Resumen de Coordinación');
    assert.ok(subHtml.includes('Buzón (1)'), 'Debe mostrar contador separado de Buzón');
    assert.ok(subHtml.includes('Avisos HR (0)'), 'Debe mostrar contador separado de Avisos HR');

    // Al abrir la carpeta Atención y Startups deben verse Buzón y Avisos HR separados y id="tab-badge-inbox"
    ui.coordOpenGroups.atencion = true;
    const hostOpen = document.createElement('div');
    ui.viewAdmin(hostOpen);
    assert.ok(hostOpen.innerHTML.includes('id="tab-badge-inbox"'), 'Debe preservar id="tab-badge-inbox" para alertas');
    assert.ok(hostOpen.innerHTML.includes('Buzón Consultas'), 'Debe mostrar Buzón Consultas');
    assert.ok(hostOpen.innerHTML.includes('Avisos HR'), 'Debe mostrar Avisos HR');
    assert.ok(hostOpen.innerHTML.includes('Inspeccionar Dossiers'), 'Debe incluir Dossiers en el menú lateral');
});

test('Opción C Coordinación: colapso en PC, drawer móvil, redirecciones retrocompatibles y eliminación de duplicidades', () => {
    const { sandbox } = buildUiHarness({ role: 'COORD_GENERAL', isCoordinator: true });
    const { ui, document } = sandbox;

    ui.coordSidebarCollapsed = true;
    ui.coordMobileDrawerOpen = true;
    ui.adminTab = 'contract_windows';
    const host = document.createElement('div');
    ui.viewAdmin(host);

    assert.equal(ui.adminTab, 'contracts', 'contract_windows debe redirigir a contracts');
    assert.equal(ui.adminContractsSubTab, 'windows', 'contract_windows debe activar sub-pestaña windows');
    assert.ok(host.innerHTML.includes('w-16'), 'Sidebar colapsado debe usar w-16');
    assert.ok(host.innerHTML.includes('role="dialog"'), 'Drawer móvil abierto debe renderizar diálogo');

    // Gamification / Brent / Órbita / Mercado integrados
    for (const [tabId, marker] of [
        ['gamif_brent', 'data-mock="gamif_brent"'],
        ['gamif_flags', 'data-mock="gamif_flags"'],
        ['orbita', 'data-mock="orbita"'],
        ['dossier', 'data-mock="dossier"'],
        ['market', 'data-mock="market"']
    ]) {
        ui.adminTab = tabId;
        const h = document.createElement('div');
        ui.viewAdmin(h);
        assert.ok(h._sub.innerHTML.includes(marker), `Tab ${tabId} debe renderizar ${marker}`);
    }

    // Sin duplicidades en renderAdminSettings y renderAdminCatalog (v2.1.67 retira atajos repetidos del sidebar)
    const settingsHtml = ui.renderAdminSettings();
    assert.ok(!settingsHtml.includes('role="tab" aria-selected="false"\n                onclick="ui.adminSettingsSubTab = \'windows\''), 'No debe duplicar sub-tab windows');
    assert.ok(settingsHtml.includes('Verificador Drive'), 'Debe mantener subpestaña Verificador Drive');

    const catalogHtml = ui.renderAdminCatalog();
    assert.ok(!catalogHtml.includes('Gestionar Brent en Gamificación ↗'), 'Catálogo no debe incluir atajo duplicado de Brent');
    assert.ok(!catalogHtml.includes('data-mock="gamif_brent"'), 'Catálogo no debe embeber el panel completo de Brent');
});

test('Aislamiento de docentes de asignatura (FYQ): sin sidebar de Coordinación y con selector de entregable', () => {
    const { sandbox, notifications } = buildUiHarness({ role: 'FYQ', isCoordinator: false });
    const { ui, document } = sandbox;

    // Un docente normal no puede entrar en 'home' ni en tabs de Coordinación
    ui.adminTab = 'home';
    const host = document.createElement('div');
    ui.viewAdmin(host);

    assert.equal(ui.adminTab, 'eval', 'Docente FYQ debe caer en eval');
    assert.ok(!host.innerHTML.includes('Menú lateral de Coordinación'), 'Docente FYQ no debe ver sidebar de Coordinación');
    assert.ok(host.innerHTML.includes('Evaluar</span>') && host.innerHTML.includes('<svg '), 'Docente FYQ mantiene su barra simplificada con iconos SVG');

    // Selector de entregables compacto (<select>) en FYQ
    const evalHtmlAll = host._sub.innerHTML;
    assert.ok(evalHtmlAll.includes('id="eval-deliverable-select"'), 'Debe renderizar desplegable de entregable');
    assert.ok(evalHtmlAll.includes('📋 Todos los entregables (6)'), 'FYQ debe mostrar 6 entregables/criterios');

    // Elegir entregable concreto c_ws (Hoja Oficial de Taller)
    ui.evalSelectedCriterion = 'c_ws';
    const htmlFocusedCards = ui.renderAdminEval();
    assert.ok(htmlFocusedCards.includes('id="eval-deliverable-select"'), 'Debe conservar desplegable de entregable');
    assert.ok(htmlFocusedCards.includes('Visor') && htmlFocusedCards.includes('<svg '), 'Las tarjetas deben ofrecer botón directo al Visor');
    assert.ok(htmlFocusedCards.includes('🟢 Nota: 8.8'), 'CO_A1 debe mostrar su nota de taller 8.8');
    assert.ok(htmlFocusedCards.includes('🟡 Entregado sin nota'), 'CO_A2 debe mostrar entregado sin nota en taller');

    // Abrir CO_A1 con c_ws seleccionado: arriba solo c_ws, resto en <details> pero con inputs en DOM
    ui.evalSelectedCo = 'CO_A1';
    const companyFocusedHtml = ui.renderAdminEval();
    assert.ok(companyFocusedHtml.includes('Ver el resto de criterios de FYQ (5)'), 'Debe plegar los 5 criterios restantes');
    assert.ok(companyFocusedHtml.includes('Ver resto de evidencias (FYQ)'), 'Debe plegar el resto de evidencias');
    assert.ok(companyFocusedHtml.includes('id="grade-c1"'), 'Los inputs de otros criterios deben seguir en el DOM');
    assert.ok(companyFocusedHtml.includes('id="grade-c_ws"'), 'El input del criterio enfocado debe estar en el DOM');

    // Siguiente Pendiente salta a CO_A2 (única pendiente en c_ws)
    ui.navigateEvalCompany(1, 'FYQ', true);
    assert.equal(ui.evalSelectedCo, 'CO_A2', 'Siguiente Pendiente debe saltar a CO_A2 pendiente en c_ws');

    // En c_ws ya no hay más pendientes tras CO_A2 si filtramos desde CO_A2 y CO_A1 ya está calificada
    ui.navigateEvalCompany(1, 'FYQ', true);
    assert.ok(notifications.some(n => String(n?.msg || '').includes('Sin más entregas pendientes')), 'Debe avisar si no hay más pendientes en ese entregable');
});

test('Paleta 80-15-5: cero clases prohibidas en Sidebar Opción C, Resumen Hoy y Selector de Entregables', () => {
    const { sandbox } = buildUiHarness({ role: 'COORD_GENERAL', isCoordinator: true });
    const { ui, document } = sandbox;

    ui.adminTab = 'home';
    ui.coordOpenGroups = { atencion: true, gamif: true, mundo: true, sistema: true };
    const host = document.createElement('div');
    ui.viewAdmin(host);

    const combinedHtml = host.innerHTML + host._sub.innerHTML + ui.renderSubjectDeliverableSelector('FYQ', 'ALL');
    const forbidden = /\b(?:bg|text|border|from|to|via)-(?:indigo|purple|orange|blue|rose)-\d{2,3}\b/;
    assert.equal(forbidden.test(combinedHtml), false, 'No debe haber clases de color prohibidas en el nuevo UI');
});
