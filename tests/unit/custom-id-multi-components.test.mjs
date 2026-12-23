import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';

const ROOT = process.cwd();
const read = (rel) => fs.readFileSync(path.join(ROOT, rel), 'utf8');

function createHarness(opts = {}) {
    const notifications = [];
    const savedLocal = { count: 0 };
    const docEls = new Map();

    const state = {
        user: opts.user || { admin: true, role: 'COORD_GEN', isCoordinator: true },
        data: {
            catalog: opts.catalog ? JSON.parse(JSON.stringify(opts.catalog)) : [],
            deletedCatalogIds: opts.deletedCatalogIds ? [...opts.deletedCatalogIds] : [],
            pendingCustom: opts.pendingCustom ? JSON.parse(JSON.stringify(opts.pendingCustom)) : [],
            deletedPendingCustomIds: [],
            companies: opts.companies ? JSON.parse(JSON.stringify(opts.companies)) : {
                'AST-1010': { id: 'AST-1010', name: 'Astra', classGroup: 'A', specialItemRequests: [], notifications: [] }
            }
        },
        unrecordDeletedCatalogItem(id) {
            this.data.deletedCatalogIds = (this.data.deletedCatalogIds || []).filter(x => String(x) !== String(id));
        },
        saveLocalOnly() {
            savedLocal.count += 1;
        },
        _markUnsyncedDirty() {},
        async pushToCloud() {
            return opts.pushResult !== undefined ? opts.pushResult : true;
        }
    };

    const ui = {
        escapeHTML: (s) => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'),
        escapeAttr: (s) => String(s ?? '').replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;').replace(/>/g, '&gt;'),
        escapeJsArg: (s) => String(s ?? '').replace(/\\/g, '\\\\').replace(/'/g, "\\'"),
        cleanInput: (s) => String(s ?? '').trim(),
        sanitizeDriveUrl: (u) => String(u || '').startsWith('https://') ? String(u) : '',
        checkCoordinatorAccess() {
            return Boolean(state.user?.admin && String(state.user?.role || '').startsWith('COORD'));
        },
        acquireActionLock: () => true,
        pushNotification(coId, role, msg, type, meta) {
            if (!state.data.companies[coId]) return;
            state.data.companies[coId].notifications = state.data.companies[coId].notifications || [];
            state.data.companies[coId].notifications.push({ role, msg, type, meta });
        },
        notify(msg, type) {
            notifications.push({ msg, type });
        },
        render() {},
        navigate() {}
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
        parseFloat,
        isNaN,
        encodeURI,
        document: {
            getElementById: (id) => docEls.get(id) || null,
            querySelectorAll: () => []
        }
    };

    vm.createContext(context);
    vm.runInContext(read('js/gamification.js'), context);
    vm.runInContext(read('js/ui-docente-management.js'), context);
    vm.runInContext(read('js/ui-empresa-market.js'), context);
    vm.runInContext(read('js/ui-empresa-tech.js'), context);

    return { context, ui, state, notifications, savedLocal, docEls };
}

test('I+D Multi 1: aprobación de 1 componente mantiene retrocompatibilidad CUST-<pid>', async () => {
    const req = { id: 'REQ10', company: 'AST-1010', name: 'Aleta fibra', driveUrl: 'https://docs.google.com/document/d/abc', date: '23/12/2026' };
    const { ui, state, notifications } = createHarness({
        pendingCustom: [req],
        deletedCatalogIds: ['CUST-REQ10'],
        companies: {
            'AST-1010': { id: 'AST-1010', name: 'Astra', classGroup: 'A', specialItemRequests: [{ id: 'REQ10', name: 'Aleta fibra', status: 'PENDIENTE_COORDINACION' }], notifications: [] }
        }
    });
    ui._pendingCustomDrafts['REQ10'] = [
        { name: 'Aleta Fibra Carbono', price: '12.5', category: 'Aerodinámica', unit: 'Unidad', origin: 'España', imageUrl: '' }
    ];

    await ui.teacherValidate('REQ10', true);

    assert.equal(state.data.catalog.length, 1);
    const it = state.data.catalog[0];
    assert.equal(it.id, 'CUST-REQ10');
    assert.equal(it.name, '[ESP] Aleta Fibra Carbono');
    assert.equal(it.price, 12.5);
    assert.equal(it.category, 'Aerodinámica');
    assert.equal(it.unit, 'Unidad');
    assert.equal(it.origin, 'España');
    assert.equal(it.exclusiveFor, 'AST-1010');
    assert.equal(it.isCustom, true);
    assert.equal(it.isSpecial, true);
    assert.equal(it.sourceRequestId, 'REQ10');
    assert.equal(state.data.deletedCatalogIds.includes('CUST-REQ10'), false);
    assert.equal(state.data.pendingCustom.length, 0);
    assert.equal(state.data.deletedPendingCustomIds.includes('REQ10'), true);
    assert.equal(ui._pendingCustomDrafts['REQ10'], undefined);

    const reqRes = state.data.companies['AST-1010'].specialItemRequests[0];
    assert.equal(reqRes.status, 'APROBADA');
    assert.equal(reqRes.price, 12.5);
    assert.equal(reqRes.approvedItems.length, 1);
    assert.ok(notifications.some(n => n.type === 'success'));
});

test('I+D Multi 2: aprobación de 2+ componentes crea CUST-<pid>-1, CUST-<pid>-2 y notificación agrupada', async () => {
    const req = { id: 'REQ20', company: 'AST-1010', name: 'Pack plastilina y hilo', driveUrl: 'https://docs.google.com/document/d/xyz', date: '23/12/2026' };
    const { ui, state } = createHarness({
        pendingCustom: [req],
        companies: {
            'AST-1010': { id: 'AST-1010', name: 'Astra', classGroup: 'A', specialItemRequests: [{ id: 'REQ20', name: 'Pack plastilina y hilo', status: 'PENDIENTE_COORDINACION' }], notifications: [] }
        }
    });
    ui._pendingCustomDrafts['REQ20'] = [
        { name: 'Plastilina Alta Densidad', price: '1.5', category: 'Elementos Extra', unit: '10 g', origin: 'España', imageUrl: 'https://example.com/plastilina.png' },
        { name: '[ESP] Hilo Kevlar', price: '3.25', category: 'Sellado y Unión (Estanquidad y Montaje)', unit: 'Metro', origin: 'Alemania', imageUrl: '' }
    ];

    await ui.teacherValidate('REQ20', true);

    assert.equal(state.data.catalog.length, 2);
    assert.equal(state.data.catalog[0].id, 'CUST-REQ20-1');
    assert.equal(state.data.catalog[0].name, '[ESP] Plastilina Alta Densidad');
    assert.equal(state.data.catalog[0].unit, '10 g');
    assert.equal(state.data.catalog[0].imageUrl, 'https://example.com/plastilina.png');
    assert.equal(state.data.catalog[1].id, 'CUST-REQ20-2');
    assert.equal(state.data.catalog[1].name, '[ESP] Hilo Kevlar');
    assert.equal(state.data.catalog[1].origin, 'Alemania');
    assert.equal(state.data.pendingCustom.length, 0);
    assert.deepEqual(state.data.deletedPendingCustomIds, ['REQ20']);

    const reqRes = state.data.companies['AST-1010'].specialItemRequests[0];
    assert.equal(reqRes.status, 'APROBADA');
    assert.equal(reqRes.price, null);
    assert.equal(reqRes.approvedItems.length, 2);
    assert.equal(reqRes.name, 'Plastilina Alta Densidad · Hilo Kevlar');

    const notif = state.data.companies['AST-1010'].notifications[0];
    assert.match(notif.msg, /2 componentes/);
    assert.match(notif.msg, /Plastilina Alta Densidad \(1\.5 €v\/10 g\)/);
    assert.match(notif.msg, /Hilo Kevlar \(3\.25 €v\/Metro\)/);
});

test('I+D Multi 3: error en 2.ª fila (precio <= 0 o nombre vacío) no muta estado ni aprueba la 1.ª', async () => {
    const req = { id: 'REQ30', company: 'AST-1010', name: 'Dos piezas' };
    const { ui, state, notifications } = createHarness({ pendingCustom: [req] });
    ui._pendingCustomDrafts['REQ30'] = [
        { name: 'Pieza 1', price: '5', category: 'Externo', unit: 'Unidad', origin: 'España', imageUrl: '' },
        { name: 'Pieza 2', price: '0', category: 'Externo', unit: 'Unidad', origin: 'España', imageUrl: '' }
    ];

    await ui.teacherValidate('REQ30', true);
    assert.equal(state.data.catalog.length, 0);
    assert.equal(state.data.pendingCustom.length, 1);
    assert.match(notifications.at(-1).msg, /Componente #2/);

    ui._pendingCustomDrafts['REQ30'][1].price = '2';
    ui._pendingCustomDrafts['REQ30'][1].name = '   ';
    await ui.teacherValidate('REQ30', true);
    assert.equal(state.data.catalog.length, 0);
    assert.equal(state.data.pendingCustom.length, 1);
    assert.match(notifications.at(-1).msg, /Componente #2/);
});

test('I+D Multi 4: rollback total si pushToCloud devuelve false y conserva borrador', async () => {
    const req = { id: 'REQ40', company: 'AST-1010', name: 'Fallo red' };
    const { ui, state, notifications } = createHarness({ pendingCustom: [req], pushResult: false });
    ui._pendingCustomDrafts['REQ40'] = [
        { name: 'Pieza A', price: '4', category: 'Aerodinámica', unit: 'Unidad', origin: 'España', imageUrl: '' },
        { name: 'Pieza B', price: '6', category: 'Externo', unit: 'Gramo', origin: 'Italia', imageUrl: '' }
    ];

    await ui.teacherValidate('REQ40', true);
    assert.equal(state.data.catalog.length, 0);
    assert.equal(state.data.pendingCustom.length, 1);
    assert.equal(state.data.deletedPendingCustomIds.length, 0);
    assert.equal(state.data.companies['AST-1010'].notifications.length, 0);
    assert.equal(ui._pendingCustomDrafts['REQ40'].length, 2);
    assert.equal(notifications.at(-1).type, 'error');
});

test('I+D Multi 5: bloquea acceso a teacherValidate si docente no es Coordinación (FYQ)', async () => {
    const req = { id: 'REQ50', company: 'AST-1010', name: 'Intento FYQ' };
    const { ui, state } = createHarness({
        user: { admin: true, role: 'FYQ', isCoordinator: false },
        pendingCustom: [req]
    });
    ui._pendingCustomDrafts['REQ50'] = [
        { name: 'Pieza Prohibida', price: '10', category: 'Externo', unit: 'Unidad', origin: 'España', imageUrl: '' }
    ];

    await ui.teacherValidate('REQ50', true);
    assert.equal(state.data.catalog.length, 0);
    assert.equal(state.data.pendingCustom.length, 1);
});

test('I+D Multi 6: isCustomOrIdCatalogItem (JS y PHP) excluye CUST-* de Brent y PDF/CSV aunque sea Aerodinámica/España', () => {
    const { context } = createHarness();
    const gami = vm.runInContext('typeof gamification !== "undefined" ? gamification : null', context);
    const item = { id: 'CUST-REQ99', name: 'Aleta especial', category: 'Aerodinámica', origin: 'España', exclusiveFor: 'AST-1010' };
    assert.ok(gami, 'gamification should be defined');
    assert.equal(gami.isCustomOrIdCatalogItem(item), true);
    assert.equal(context.ui.isCustomOrIdCatalogItem(item), true);

    const phpGam = read('api/gamification.php');
    assert.match(phpGam, /function isCustomOrIdCatalogItemServer[\s\S]*?strpos\(\$id, 'CUST-'\) === 0/);
    assert.match(phpGam, /!empty\(\$item\['exclusiveFor'\]\)/);
    assert.match(phpGam, /!empty\(\$item\['isCustom'\]\)/);
    assert.match(phpGam, /!empty\(\$item\['isSpecial'\]\)/);
});

test('I+D Multi 7: goToApprovedSpecialInCatalog busca [ESP] y data-search incluye origin y tokens I+D', () => {
    const { ui } = createHarness();
    ui.goToApprovedSpecialInCatalog();
    assert.equal(ui.catalogSearchQuery, '[ESP]');
    assert.equal(ui.catalogCategoryFilter, 'ALL');
    assert.equal(ui.marketTab, 'B2C');
    assert.equal(ui.engineeringSubTab, 'market');

    const marketSrc = read('js/ui-empresa-market.js');
    assert.match(marketSrc, /\[esp\] i\+d especial externo/);
    assert.match(marketSrc, /item\.origin \|\| ''/);
});

test('I+D Multi 8: isConsumableCatalogItem reconoce Gramo, 10 g y Metro', () => {
    const { ui } = createHarness();
    assert.equal(ui.isConsumableCatalogItem({ category: 'Elementos Extra', unit: 'Gramo' }), true);
    assert.equal(ui.isConsumableCatalogItem({ category: 'Elementos Extra', unit: '10 g' }), true);
    assert.equal(ui.isConsumableCatalogItem({ category: 'Elementos Extra', unit: '10g' }), true);
    assert.equal(ui.isConsumableCatalogItem({ category: 'Elementos Extra', unit: 'Metro' }), true);
    assert.equal(ui.isConsumableCatalogItem({ category: 'Elementos Extra', unit: 'Unidad' }), false);
});
