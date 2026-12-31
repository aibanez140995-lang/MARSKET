import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';

const ROOT = process.cwd();
const read = (rel) => fs.readFileSync(path.join(ROOT, rel), 'utf8');

function createCoordContext(user = { role: 'COORD_GENERAL', admin: true, isCoordinator: true }) {
    const notifications = [];
    const confirmCalls = [];
    const docEls = new Map();

    const state = {
        user: { ...user },
        data: {
            config: { currentPhase: 'II', teachers: { COORD_GENERAL: { name: 'Coord', pin: '0000' } } },
            companies: {},
            catalog: [],
            deletedCatalogIds: [],
            pendingCustom: [],
            deletedPendingCustomIds: [],
            b2bContracts: [],
            securityIncidents: [],
            telemetry: { totalLogins: 100, sessions: [] }
        },
        async executeAction() { return { ok: true, success: true, data: {} }; },
        async executeB2BAction() { return { ok: true, data: {} }; },
        async pushToCloud() { return true; },
        async saveConfigPatch() { return { ok: true }; },
        async saveFeatureFlags() { return { ok: true, data: {} }; },
        saveLocalOnly() {},
        unrecordDeletedCatalogItem() {},
        getRolePin: () => '1234',
        getCompanyCode: (co) => co?.id || 'CO-1'
    };

    const ui = {
        currentClassFilter: 'ALL',
        dashFilter: 'PENDING',
        escapeHTML: (s) => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'),
        escapeAttr: (s) => String(s ?? '').replace(/&/g, '&amp;').replace(/"/g, '&quot;'),
        escapeJsArg: (s) => String(s ?? '').replace(/\\/g, '\\\\').replace(/'/g, "\\'"),
        sanitizeDriveUrl: (u) => /^https:\/\/(docs|drive)\.google\.com\//i.test(String(u || '')) ? String(u) : '',
        cleanInput: (s) => String(s ?? '').trim(),
        acquireActionLock: () => true,
        checkCoordinatorAccess: () => Boolean(state.user?.admin && String(state.user?.role || '').startsWith('COORD')),
        matchesClassFilter: (co, f = null) => {
            if (!co) return false;
            const fl = f || ui.currentClassFilter || 'ALL';
            const isT = Boolean(co.isTestCompany || co.classGroup === 'TEST');
            if (fl === 'ALL') return !isT;
            return (co.classGroup || 'A') === fl;
        },
        notify: (msg, type) => notifications.push({ msg, type }),
        confirmAction: (title, msg, onConfirm, btnLabel, isDanger) => {
            confirmCalls.push({ title, msg, onConfirm, btnLabel, isDanger });
        },
        render() {},
        pushNotification() {}
    };

    const context = {
        console,
        window: {},
        state,
        ui,
        Date,
        Math,
        Number,
        String,
        Array,
        Object,
        Set,
        Map,
        JSON,
        Promise,
        RegExp,
        parseFloat,
        parseInt,
        isNaN,
        isFinite,
        encodeURI,
        setTimeout: () => 0,
        clearTimeout() {},
        document: {
            getElementById: (id) => docEls.get(id) || null,
            querySelectorAll: () => [],
            querySelector: () => null
        }
    };

    vm.createContext(context);
    vm.runInContext(read('js/icons.js'), context);
    vm.runInContext(read('js/config.js'), context);
    vm.runInContext(read('js/gamification.js'), context);
    vm.runInContext(read('js/ui-docente-management.js'), context);

    return { context, state, ui, notifications, confirmCalls, docEls };
}

test('P5B-1: renderAdminDash en modo PENDING oculta bloques con 0 pendientes y pone Alertas Disciplinarias arriba', () => {
    const { state, ui } = createCoordContext();
    state.data.companies = {
        'CO-1': {
            id: 'CO-1',
            name: 'ALPHA',
            classGroup: 'A',
            auxRoleRequest: { status: 'PENDIENTE', dept: 'TECNICO', pin: '5555' },
            nameChangeRequest: { status: 'APROBADO', proposedName: 'OLD' }
        }
    };
    state.data.securityIncidents = [
        { id: 'inc-1', coId: 'CO-1', resolved: false, severity: 'PROFANITY', role: 'CEO', date: '24/12/2026', context: 'Test', text: 'xxx' }
    ];
    ui.dashFilter = 'PENDING';
    const html = ui.renderAdminDash();
    const incIdx = html.indexOf('Alertas Disciplinarias');
    const auxIdx = html.indexOf('Puestos Auxiliares Pendientes');
    assert.ok(incIdx > -1 && auxIdx > -1, 'Ambos bloques activos deben verse');
    assert.ok(incIdx < auxIdx, 'Las alertas disciplinarias graves deben salir arriba de todo');
    assert.equal(html.includes('Histórico de Cambios de Denominación'), false, 'En PENDING no deben salir históricos vacíos');
});

test('P5B-2: welcomeModalMode por defecto once, Catálogo y Telemetría respetan currentClassFilter', () => {
    const { state, ui } = createCoordContext();
    state.data.companies = {
        'CO-A': { id: 'CO-A', name: 'ALPHA', classGroup: 'A', loginStats: { totalLogins: 12, roles: { CEO: 12 } } },
        'CO-B': { id: 'CO-B', name: 'BETA', classGroup: 'B', loginStats: { totalLogins: 30, roles: { CEO: 30 } } }
    };
    state.data.pendingCustom = [
        { id: 'P1', company: 'CO-A', name: 'Pieza A' },
        { id: 'P2', company: 'CO-B', name: 'Pieza B' }
    ];
    ui.currentClassFilter = 'A';
    const catHtml = ui.renderAdminCatalog();
    assert.equal(catHtml.includes('Pieza A'), true);
    assert.equal(catHtml.includes('Pieza B'), true, 'Catálogo B2C muestra todas las solicitudes I+D reales A–F sin ocultar otras clases (v2.1.67)');

    ui.renderTelemetryMatrixRows = () => '';
    const telHtml = ui.renderAdminTelemetry();
    assert.equal(telHtml.includes('Logins Clase A'), true);
    assert.equal(telHtml.includes('>12</p>'), true);
    assert.equal(telHtml.includes('Globales: 100'), true);

    const mgmtSrc = read('js/ui-docente-management.js');
    assert.match(mgmtSrc, /welcomeModalMode \|\| 'once'/);
});

test('P5B-3: saveCatalogPrice, deleteCatalogItem y addCatalogItem bloquean docentes no-Coordinación', async () => {
    const { state, ui, docEls } = createCoordContext({ role: 'FYQ', admin: true, isCoordinator: false });
    state.data.catalog = [{ id: 'X1', name: 'Prueba', price: 10 }];
    docEls.set('price-X1', { value: '99' });

    await ui.saveCatalogPrice('X1', 0);
    assert.equal(state.data.catalog[0].price, 10, 'FYQ no debe poder modificar precios');

    await ui.deleteCatalogItem('X1', true);
    assert.equal(state.data.catalog.length, 1, 'FYQ no debe poder borrar artículos');

    docEls.set('new-cat-id', { value: 'X2' });
    docEls.set('new-cat-name', { value: 'Hack' });
    docEls.set('new-cat-price', { value: '5' });
    docEls.set('new-cat-unit', { value: 'Ud' });
    docEls.set('new-cat-category', { value: 'Estructura' });
    docEls.set('new-cat-origin', { value: 'España' });
    await ui.addCatalogItem();
    assert.equal(state.data.catalog.length, 1, 'FYQ no debe poder añadir artículos');
});

test('P5B-4: confirmaciones de alto impacto capturan valores DOM antes de confirmAction', async () => {
    const { state, ui, confirmCalls, docEls } = createCoordContext();
    state.data.companies = {
        'CO-1': {
            id: 'CO-1',
            name: 'ALPHA',
            classGroup: 'A',
            auxRoleRequest: { status: 'PENDIENTE', dept: 'TECNICO', pin: '1234' },
            brandApproval: { status: 'PENDIENTE', pendingSlogan: 'Vuela' },
            nameChangeRequest: { status: 'PENDIENTE', proposedName: 'NOVA' }
        }
    };
    state.data.b2bContracts = [
        { id: 'B1', status: 'PENDIENTE_ADUANA', itemName: 'Botella', qty: 1, price: 20, sellerName: 'A', buyerName: 'B' }
    ];
    state.data.pendingCustom = [{ id: 'REQ1', company: 'CO-1', name: 'Pieza' }];

    await ui.setFeatureFlag('medals', 'all');
    assert.equal(confirmCalls.length, 1);

    docEls.set('coord-new-co-name-CO-1', { value: 'HYPERION' });
    await ui.resolveNameChangeRequest('CO-1', true);
    assert.equal(confirmCalls.length, 2);
    assert.match(confirmCalls[1].msg, /HYPERION/);

    docEls.set('coord-official-slogan-CO-1', { value: 'Hacia Marte' });
    await ui.resolveBrandApproval('CO-1');
    assert.equal(confirmCalls.length, 3);
    assert.match(confirmCalls[2].msg, /Hacia Marte/);

    docEls.set('approve-aux-pin-CO-1', { value: '7788' });
    await ui.resolveAuxRoleRequest('CO-1', true);
    assert.equal(confirmCalls.length, 4);
    assert.match(confirmCalls[3].msg, /7788/);

    await ui.resolveB2BContract('B1', true);
    assert.equal(confirmCalls.length, 5);

    docEls.set('val-price-REQ1', { value: '15' });
    docEls.set('val-name-REQ1', { value: 'Sensor X' });
    await ui.teacherValidate('REQ1', true);
    assert.equal(confirmCalls.length, 6);
    assert.match(confirmCalls[5].msg, /Sensor X/);
});

test('P5B-5: HUD elimina botones gemelos ☰ Menú, ancla popover Más opciones y Startups desduplica Auxiliar', () => {
    const indexHtml = read('index.html');
    const coreSrc = read('js/ui-docente-core.js');
    const mgmtSrc = read('js/ui-docente-management.js');

    assert.match(indexHtml, /id="hud-btn-mobile-more"[\s\S]*?>Ajustes<\/span>/);
    assert.match(coreSrc, /docIco\('menu', 'w-4 h-4'\)[\s\S]*?<span>Secciones<\/span>/);
    assert.match(coreSrc, /right-0 mt-1\.5 w-64/);
    assert.match(coreSrc, /flex flex-nowrap overflow-x-auto/);
    assert.match(mgmtSrc, /Revisar en Aduana ➔/);
});

test('P5B-6: higiene visual 5B (sin border-t-blue-500, sin hover:bg-mars-magenta, sin sm:flex-1 en radar)', () => {
    const mgmtSrc = read('js/ui-docente-management.js');
    const coreSrc = read('js/ui-docente-core.js');

    assert.equal(mgmtSrc.includes('border-t-blue-500'), false);
    assert.equal(/bg-mars-magenta hover:bg-mars-magenta\b/.test(mgmtSrc), false);
    assert.equal(mgmtSrc.includes('Control Rápido de Fases (I-IV)'), false);
    assert.equal(coreSrc.includes('border-t-blue-500'), false);
    assert.equal(/bg-mars-magenta hover:bg-mars-magenta\b/.test(coreSrc), false);

    const radarStart = coreSrc.indexOf('renderClassRadarBar(stats)');
    const radarSlice = coreSrc.slice(radarStart, radarStart + 3800);
    assert.equal(radarSlice.includes('sm:flex-1'), false);
});
