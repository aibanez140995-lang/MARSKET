// tests/unit/duels-admin-ui.test.mjs
// Pruebas unitarias de Sub-bloque C: Interruptor duels, Panel de Coordinación de Duelos y badge en sidebar docente.

import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';

function buildAdminHarness(overrides = {}) {
    const files = ['js/config.js', 'js/gamification.js', 'js/ui-core.js', 'js/ui-docente-core.js', 'js/ui-docente-management.js'];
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
            _m: new Map(),
            getItem(k) { return this._m.has(k) ? this._m.get(k) : null; },
            setItem(k, v) { this._m.set(k, String(v)); },
            removeItem(k) { this._m.delete(k); }
        },
        sessionStorage: { getItem: () => null, setItem() {}, removeItem() {} },
        document: {
            getElementById: () => null,
            querySelector: () => null,
            querySelectorAll: () => [],
            createElement: () => ({ innerHTML: '', className: '', style: {}, appendChild() {}, classList: { add() {}, remove() {}, toggle() {} } })
        },
        window: { location: { href: 'http://localhost/' }, innerWidth: 1280, addEventListener() {} },
        state: {
            user: { admin: true, isCoordinator: true, role: 'COORD_ALEX', name: 'Alex' },
            data: {
                config: {
                    featureFlags: { medals: 'all', cards: 'all', league: 'all', brent: 'off', duels: 'all' },
                    duelWindows: [
                        { id: 'w1', label: 'Ventana 1 · Desafío de Ingeniería y Taller', themeKey: 'engineering', opensAt: '2027-02-15T08:00', endsAt: '2027-03-01T23:59', optional: false, enabled: true },
                        { id: 'w2', label: 'Ventana 2 · Desafío Comercial y de Gestión', themeKey: 'commercial', opensAt: '2027-03-15T08:00', endsAt: '2027-03-31T23:59', optional: false, enabled: true },
                        { id: 'w3', label: 'Ventana 3 · Sprint Rumbo a la Final', themeKey: 'final_sprint', opensAt: '2027-04-15T08:00', endsAt: '2027-04-30T23:59', optional: true, enabled: false }
                    ]
                },
                companies: {
                    co_a: { id: 'co_a', name: 'Alpha', classGroup: 'A', isTestCompany: false },
                    co_b: { id: 'co_b', name: 'Beta', classGroup: 'B', isTestCompany: false }
                },
                duels: {
                    scopes: {
                        promo: {
                            activeWindowId: 'duel_promo_w1',
                            windows: [{
                                id: 'duel_promo_w1',
                                slotId: 'w1',
                                scope: 'promo',
                                label: 'Ventana 1 · Desafío de Ingeniería y Taller',
                                themeKey: 'engineering',
                                status: 'OPEN',
                                opensAt: '2027-02-15T08:00',
                                endsAt: '2025-01-01T23:59',
                                pendingReview: { pendingFlights: 2, pendingB2b: 1, pendingDeliverables: 3 },
                                groups: [{ division: 1, memberIds: ['co_a', 'co_b', 'AEE_INDEX_VIRTUAL', 'AEE_INDEX_VIRTUAL'] }],
                                results: {
                                    co_a: { division: 1, rank: 1, deltaIge: 2.1, bonusPts: 2, totalPts: 4.1, movement: 'STAY', prizeEurV: 50 },
                                    co_b: { division: 1, rank: 2, deltaIge: 0.5, bonusPts: 1, totalPts: 1.5, movement: 'STAY', prizeEurV: 25 }
                                }
                            }]
                        },
                        test: { activeWindowId: null, windows: [] }
                    }
                },
                ...overrides
            },
            saveFeatureFlags: async () => ({ ok: true })
        }
    };
    sandbox.globalThis = sandbox;
    vm.createContext(sandbox);
    const code = files.map(f => fs.readFileSync(f, 'utf8')).join('\n;\n') + '\n;globalThis.__out = { ui, gamification, state };';
    vm.runInContext(code, sandbox);
    return sandbox.__out;
}

test('Admin Duelos: renderFeatureFlagsPanel incluye interruptor duels y contador dinámico 47', () => {
    const { ui } = buildAdminHarness();
    const html = ui.renderFeatureFlagsPanel();
    assert.ok(html.includes('Duelos Generales (Fase III)'));
    assert.ok(html.includes("ui.setFeatureFlag('duels', 'test')"));
    assert.ok(html.includes('/47'));
});

test('Admin Duelos: renderDuelsAdminPanel muestra ámbitos, pendientes, controles y tabla sticky sin overscroll-contain', () => {
    const { ui } = buildAdminHarness();
    ui.adminDuelsScope = 'promo';
    ui.currentClassFilter = 'ALL';
    const html = ui.renderDuelsAdminPanel();

    assert.ok(html.includes('Promoción (A–F)'));
    assert.ok(html.includes('Pruebas (TEST)'));
    assert.ok(html.includes('Pendiente de cierre'));
    assert.ok(html.includes('2 vuelos'));
    assert.ok(html.includes('1 aduanas B2B'));
    assert.ok(html.includes('3 entregas'));
    assert.ok(html.includes('Cerrar y Liquidar Ventana'));
    assert.ok(html.includes('+24 h'));
    assert.ok(html.includes('+48 h'));
    assert.ok(html.includes('sticky top-0'));
    assert.ok(html.includes('Alpha'));
    assert.ok(html.includes('Beta'));
    assert.ok(!html.includes('overscroll-contain'));
    assert.ok(!/\b(indigo|purple|orange|blue|rose)-/.test(html));
    assert.ok(!html.includes('animate-pulse'));

    // Filtro por clase A excluye Beta (clase B)
    ui.currentClassFilter = 'A';
    const filteredHtml = ui.renderDuelsAdminPanel();
    assert.ok(filteredHtml.includes('Alpha'));
    assert.ok(!filteredHtml.includes('>Beta<'));
});

test('Admin Duelos: sidebar de Coordinación incluye gamif_duels y enciende badge warning en PENDING_SETTLEMENT', () => {
    const docenteCore = fs.readFileSync('js/ui-docente-core.js', 'utf8');
    assert.ok(docenteCore.includes("'gamif_duels'"));
    assert.ok(docenteCore.includes("id: 'gamif_duels'"));
    assert.ok(docenteCore.includes("case 'gamif_duels':"));
    assert.ok(docenteCore.includes("tone: duelsPendingCount > 0 ? 'warning' : 'neutral'"));
    assert.ok(docenteCore.includes("const totalDrawerBadge = customsPendingCount + activeSuggsCount + pendingHrAll + pendingAuxAll + pendingCustomCount + duelsPendingCount;"));
    assert.ok(docenteCore.includes("['league', 'medals', 'brent', 'flags', 'dividends', 'duels', 'stock', 'contest']"));
});

test('Admin Duelos: confirmOpen/Close/ResetTest usan confirmAction con 5 argumentos y ejecutan el callback', async () => {
    const { ui, state } = buildAdminHarness();
    const calls = { open: 0, close: 0, reset: 0 };
    state.openDuelWindow = async () => { calls.open++; return { ok: true }; };
    state.closeDuelWindow = async () => { calls.close++; return { ok: true }; };
    state.resetTestDuels = async () => { calls.reset++; return { ok: true }; };
    ui.checkCoordinatorAccess = () => true;
    ui.notify = () => {};
    ui.render = () => {};
    ui.closeModal = () => {};

    const captured = [];
    const origConfirm = ui.confirmAction.bind(ui);
    ui.confirmAction = (title, message, onConfirm, confirmLabel, isDanger) => {
        captured.push({ title, message, onConfirm, confirmLabel, isDanger });
        return origConfirm(title, message, onConfirm, confirmLabel, isDanger);
    };

    ui.confirmOpenDuelWindow('promo', 'w1');
    assert.equal(captured.length, 1);
    assert.equal(typeof captured[0].title, 'string');
    assert.equal(typeof captured[0].message, 'string');
    assert.ok(!captured[0].message.includes('<strong>'));
    assert.equal(typeof captured[0].onConfirm, 'function');
    assert.equal(captured[0].confirmLabel, 'Abrir ventana');
    assert.equal(captured[0].isDanger, false);
    ui.executeConfirmAction();
    await new Promise(r => setTimeout(r, 10));
    assert.equal(calls.open, 1);

    ui.confirmCloseDuelWindow('promo', 'duel_promo_w1', 4);
    assert.equal(captured.length, 2);
    assert.ok(captured[1].message.includes('4 elemento(s) pendientes'));
    assert.ok(!captured[1].message.includes('<p'));
    assert.equal(typeof captured[1].onConfirm, 'function');
    ui.executeConfirmAction();
    await new Promise(r => setTimeout(r, 10));
    assert.equal(calls.close, 1);

    ui.confirmResetTestDuels();
    assert.equal(captured.length, 3);
    assert.equal(captured[2].isDanger, true);
    assert.ok(!captured[2].message.includes('<strong>'));
    assert.equal(typeof captured[2].onConfirm, 'function');
    ui.executeConfirmAction();
    await new Promise(r => setTimeout(r, 10));
    assert.equal(calls.reset, 1);
});

test('Admin Duelos: píldoras de clase inline en promo y normalización de TEST → ALL', () => {
    const { ui } = buildAdminHarness();
    ui.adminDuelsScope = 'promo';
    ui.currentClassFilter = 'TEST';
    const html = ui.renderDuelsAdminPanel();
    assert.ok(html.includes('🌐 Todas'));
    assert.ok(html.includes("ui.setClassFilter('A')"));
    assert.ok(html.includes('Filtro de clase: ALL'));
    assert.ok(html.includes('Alpha'));
    assert.ok(html.includes('Beta'));
    assert.ok(html.includes('sticky top-0 left-0 bg-slate-900 z-30'));
    assert.ok(html.includes('table-responsive-container'));
    assert.ok(html.includes('Desliza horizontalmente'));
});
