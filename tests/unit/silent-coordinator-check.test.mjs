import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { createMarsketContext } from '../helpers/marsket-vm.mjs';

test('v2.1.85: ui.isCoordinatorSession() es silencioso y exacto para cada perfil', () => {
    const { ui, state } = createMarsketContext();
    const notifications = [];
    ui.notify = (msg, type) => notifications.push({ msg, type });

    // Alumno
    state.user = { admin: false, isVip: false, isStockGuest: false, role: 'CEO', coId: 'CO-TEST' };
    assert.equal(ui.isCoordinatorSession(), false);

    // Docente estándar (no coordinador)
    state.user = { admin: true, isVip: false, isStockGuest: false, role: 'ECO', isCoordinator: false, coId: null };
    assert.equal(ui.isCoordinatorSession(), false);

    // Invitado Bolsa PROF-XXXX
    state.user = { admin: false, isVip: false, isStockGuest: true, guestId: 'g1', guestCode: 'PROF-1234', role: 'STOCK_GUEST', coId: null };
    assert.equal(ui.isCoordinatorSession(), false);

    // Coordinador
    state.user = { admin: true, isVip: false, isStockGuest: false, role: 'COORD_FYQ', isCoordinator: true, coId: null };
    assert.equal(ui.isCoordinatorSession(), true);

    assert.equal(notifications.length, 0, 'isCoordinatorSession() nunca debe disparar ui.notify');
});

test('v2.1.85: viewStockMarket no dispara ACCESO DENEGADO para alumno TEST, docente no coordinador ni invitado PROF-XXXX', () => {
    const { ui, state, document } = createMarsketContext();
    const notifications = [];
    ui.notify = (msg, type) => notifications.push({ msg, type });
    ui.isStudentStockModuleAvailable = () => true;
    ui.loadStockMarketOverview = async () => {};
    ui._stockOverviewLoading = false;
    ui._stockOverviewError = null;
    ui._stockOverviewCache = {
        scope: 'test',
        featureMode: 'test',
        config: {
            engine: 'mixed',
            demandWeightPct: 15,
            demandCapPct: 2,
            selfInvestPolicy: 'forbid',
            diversificationCapPct: 40,
            supplyMode: 'unlimited',
            supplyTotalShares: 1000,
            duelScale: 'zerosum',
            feePct: 1,
            minBuysForRanking: 2,
            minInvestedUsdForRanking: 500
        },
        session: { nextCutoff: { labelEs: 'Lunes 08:00' } },
        me: { cashUsd: 1000, netWorthUsd: 1000, holdingsValueUsd: 0, costBasisUsd: 0, returnPct: 0, executedBuys: 0, welcomeSeen: true, positions: [], orders: [] },
        stocks: [],
        rankings: { students: [], faculty: [] }
    };

    const profiles = [
        { label: 'Alumno TEST', user: { admin: false, isVip: false, isStockGuest: false, role: 'CEO', coId: 'TEST-0000' }, expectFaculty: false, expectGuest: false, expectCoordBtns: false },
        { label: 'Docente ECO', user: { admin: true, isVip: false, isStockGuest: false, role: 'ECO', isCoordinator: false, coId: null }, expectFaculty: true, expectGuest: false, expectCoordBtns: false },
        { label: 'Invitado PROF-XXXX', user: { admin: false, isVip: false, isStockGuest: true, guestId: 'g1', guestCode: 'PROF-1234', role: 'STOCK_GUEST', coId: null }, expectFaculty: false, expectGuest: true, expectCoordBtns: false },
        { label: 'Coordinador', user: { admin: true, isVip: false, isStockGuest: false, role: 'COORD_FYQ', isCoordinator: true, coId: null }, expectFaculty: true, expectGuest: false, expectCoordBtns: true }
    ];

    for (const { label, user, expectFaculty, expectGuest, expectCoordBtns } of profiles) {
        notifications.length = 0;
        state.user = user;
        const container = document.createElement('div');
        ui.viewStockMarket(container);
        assert.equal(
            notifications.some(n => /ACCESO DENEGADO|Coordinador/i.test(String(n.msg || ''))),
            false,
            `${label}: viewStockMarket no debe mostrar aviso de acceso denegado de Coordinador`
        );
        const html = String(container.innerHTML || '') + (container.children || []).map(c => String(c.innerHTML || '')).join('');
        assert.equal(html.includes('stock-faculty-banner'), expectFaculty, `${label}: visibilidad de #stock-faculty-banner`);
        assert.equal(html.includes('stock-guest-banner'), expectGuest, `${label}: visibilidad de #stock-guest-banner`);
        assert.equal(html.includes("navigateAdmin('gamif_stock')"), expectCoordBtns, `${label}: visibilidad de botón Parámetros`);
    }
});

test('v2.1.85: guardas de lectura usan isCoordinatorSession() y las acciones protegidas conservan checkCoordinatorAccess()', () => {
    const stockSrc = fs.readFileSync('js/ui-stock-market.js', 'utf8');
    const mgmtSrc = fs.readFileSync('js/ui-docente-management.js', 'utf8');

    // Lectura silenciosa en viewStockMarket y Sanciones
    assert.match(
        stockSrc,
        /viewStockMarket\(el\)\s*\{[\s\S]*?const isCoord = Boolean\(this\.isCoordinatorSession && this\.isCoordinatorSession\(\)\);/,
        'viewStockMarket debe usar isCoordinatorSession()'
    );
    assert.doesNotMatch(
        stockSrc,
        /const isCoord = Boolean\(this\.checkCoordinatorAccess/,
        'viewStockMarket no debe usar checkCoordinatorAccess() para decidir botones'
    );
    assert.match(
        mgmtSrc,
        /const isCoordSanc = Boolean\(this\.isCoordinatorSession && this\.isCoordinatorSession\(\)\);/,
        'isCoordSanc debe usar isCoordinatorSession()'
    );
    assert.doesNotMatch(
        mgmtSrc,
        /const isCoordSanc = Boolean\(this\.checkCoordinatorAccess/,
        'isCoordSanc no debe usar checkCoordinatorAccess()'
    );

    // Candados reales intactos en acciones administrativas de Bolsa
    for (const fnName of [
        'renderStockMarketAdminPanel',
        'handleSaveStockMarketConfig',
        'handleAdminStockForceCutTest',
        'handleAdminStockResetTest'
    ]) {
        const re = new RegExp(`${fnName}\\([^)]*\\)\\s*\\{[\\s\\S]{0,220}this\\.checkCoordinatorAccess\\(\\)`);
        assert.match(stockSrc, re, `${fnName} debe conservar checkCoordinatorAccess()`);
    }
});
