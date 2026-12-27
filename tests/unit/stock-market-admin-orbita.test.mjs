import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { createMarsketContext } from '../helpers/marsket-vm.mjs';

const ROOT = process.cwd();

function makeDomRegistry(ctx) {
    const map = new Map();
    const origGet = ctx.document.getElementById.bind(ctx.document);
    ctx.document.getElementById = (id) => {
        if (map.has(id)) return map.get(id);
        return origGet(id);
    };
    return {
        set(id, initial = {}) {
            const el = ctx.document.createElement('div');
            el.id = id;
            Object.assign(el, initial);
            map.set(id, el);
            return el;
        },
        get(id) {
            return map.get(id);
        }
    };
}

test('Sub-bloque C: cableado gamif_stock y stock_claustro en ui-docente-core.js', () => {
    const src = fs.readFileSync(path.join(ROOT, 'js/ui-docente-core.js'), 'utf8');
    assert.ok(src.includes("'gamif_stock'"), 'gamif_stock debe estar en coordOnlyTabs y hideRadar');
    assert.ok(src.includes("id: 'gamif_stock'"), 'gamif_stock debe estar en el sidebar de Coordinación');
    assert.ok(src.includes("id: 'stock_claustro'"), 'stock_claustro debe estar en el sidebar de Coordinación');
    assert.ok(src.includes("case 'gamif_stock':"), 'switch(currentTab) debe renderizar gamif_stock');
    assert.ok(src.includes("case 'stock_claustro':"), 'switch(currentTab) debe renderizar stock_claustro');
    assert.ok(src.includes("stockFlagMode !== 'off'"), 'pestaña Bolsa para docentes debe depender del interruptor maestro');
    assert.ok(src.includes("ui.navigateAdmin('stock_claustro')"), 'botón docente debe navegar a stock_claustro');

    const authSrc = fs.readFileSync(path.join(ROOT, 'js/auth.js'), 'utf8');
    assert.ok(authSrc.includes('ui._stockAdminScope = null'), 'logout debe limpiar _stockAdminScope');
});

test('Sub-bloque C: Panel de Parámetros de Coordinación y acciones admin (UPDATE_CONFIG / FORCE_CUT / RESET_TEST)', async () => {
    const ctx = createMarsketContext();
    ctx.state.data.config = ctx.state.data.config || {};
    ctx.state.data.config.featureFlags = { stockMarket: 'test' };
    ctx.state.data.config.stockMarket = {
        engine: 'mixed',
        demandWeightPct: 15,
        demandCapPct: 2,
        selfInvestPolicy: 'forbid',
        diversificationCapPct: 40,
        supplyMode: 'limited',
        supplyTotalShares: 1200,
        duelScale: 'v2173',
        feePct: 1.5,
        minBuysForRanking: 2,
        minInvestedUsdForRanking: 500
    };
    ctx.state.user = { admin: true, isCoordinator: true, role: 'COORD_A', authToken: 'tok-coord' };
    ctx.ui.current = 'admin';
    ctx.ui.adminTab = 'gamif_stock';
    ctx.ui.checkCoordinatorAccess = () => true;
    ctx.ui.notify = () => {};
    ctx.ui.render = () => {};

    const html = ctx.ui.renderStockMarketAdminPanel();
    assert.ok(html.includes('id="stock-market-admin-panel"'));
    assert.ok(html.includes('id="stock-cfg-engine"'));
    assert.ok(html.includes('id="stock-cfg-demandWeightPct"'));
    assert.ok(html.includes('id="stock-cfg-demandCapPct"'));
    assert.ok(html.includes('id="stock-cfg-selfInvestPolicy"'));
    assert.ok(html.includes('id="stock-cfg-diversificationCapPct"'));
    assert.ok(html.includes('id="stock-cfg-supplyMode"'));
    assert.ok(html.includes('id="stock-cfg-supplyTotalShares"'));
    assert.ok(html.includes('id="stock-cfg-duelScale"'));
    assert.ok(html.includes('id="stock-cfg-feePct"'));
    assert.ok(html.includes('id="stock-cfg-minBuysForRanking"'));
    assert.ok(html.includes('id="stock-cfg-minInvestedUsdForRanking"'));
    assert.ok(html.includes('Forzar corte ahora (TEST)'));
    assert.ok(html.includes('Resetear Bolsa TEST'));
    assert.ok(!html.includes('overscroll-contain'), 'El panel no debe usar overscroll-contain');

    // Simular guardado
    const inputs = {
        'stock-cfg-engine': 'fundamentals',
        'stock-cfg-demandWeightPct': '20',
        'stock-cfg-demandCapPct': '2.5',
        'stock-cfg-selfInvestPolicy': 'low',
        'stock-cfg-diversificationCapPct': '35',
        'stock-cfg-supplyMode': 'limited',
        'stock-cfg-supplyTotalShares': '1500',
        'stock-cfg-duelScale': 'zerosum',
        'stock-cfg-feePct': '1',
        'stock-cfg-minBuysForRanking': '3',
        'stock-cfg-minInvestedUsdForRanking': '600'
    };
    const dom = makeDomRegistry(ctx);
    for (const [id, val] of Object.entries(inputs)) {
        dom.set(id, { value: val });
    }

    const calls = [];
    ctx.fetch = async (url, opts) => {
        const body = JSON.parse(opts.body);
        calls.push({ url, body });
        return {
            ok: true,
            status: 200,
            json: async () => ({ ok: true, config: body.config, result: { sessionSeq: 4, executedOrders: 2 } })
        };
    };

    ctx.ui.acquireActionLock = () => true;
    await ctx.ui.handleSaveStockMarketConfig();
    assert.equal(calls.length, 1);
    assert.equal(calls[0].url, '/api/admin/stock-market');
    assert.equal(calls[0].body.action, 'UPDATE_CONFIG');
    assert.equal(calls[0].body.config.engine, 'fundamentals');
    assert.equal(calls[0].body.config.diversificationCapPct, 35);
    assert.equal(ctx.state.data.config.stockMarket.supplyTotalShares, 1500);

    // Simular FORCE_CUT y RESET_TEST validando la firma real de 5 argumentos de ui.confirmAction
    let lastConfirm = null;
    ctx.ui.confirmAction = (title, message, onConfirm, confirmLabel, isDanger) => {
        lastConfirm = { title, message, onConfirm, confirmLabel, isDanger };
    };
    ctx.ui.handleAdminStockForceCutTest();
    assert.ok(lastConfirm, 'FORCE_CUT debe abrir confirmAction');
    assert.equal(lastConfirm.title, 'Forzar corte TEST');
    assert.equal(typeof lastConfirm.message, 'string');
    assert.equal(typeof lastConfirm.onConfirm, 'function');
    assert.equal(lastConfirm.confirmLabel, 'Ejecutar corte');
    assert.equal(lastConfirm.isDanger, false);
    await lastConfirm.onConfirm();
    assert.equal(calls[1].body.action, 'FORCE_CUT');
    assert.equal(calls[1].body.scope, 'test');

    lastConfirm = null;
    ctx.ui.handleAdminStockResetTest();
    assert.ok(lastConfirm, 'RESET_TEST debe abrir confirmAction');
    assert.equal(lastConfirm.title, 'Resetear Bolsa TEST');
    assert.equal(typeof lastConfirm.message, 'string');
    assert.equal(typeof lastConfirm.onConfirm, 'function');
    assert.equal(lastConfirm.confirmLabel, 'Sí, resetear TEST');
    assert.equal(lastConfirm.isDanger, true);
    await lastConfirm.onConfirm();
    assert.equal(calls[2].body.action, 'RESET_TEST');

    // Seguridad: no-coordinador recibe mensaje restringido
    ctx.ui.checkCoordinatorAccess = () => false;
    assert.ok(ctx.ui.renderStockMarketAdminPanel().includes('Acceso restringido'));
});

test('Sub-bloque C: vista Claustro oculta Mi Clase, muestra banner docente y conmutador promo/test para Coordinación', () => {
    const ctx = createMarsketContext();
    ctx.state.user = { admin: true, isCoordinator: true, role: 'COORD_A', authToken: 'tok-coord' };
    ctx.ui.checkCoordinatorAccess = () => true;
    ctx.ui.current = 'admin';
    ctx.ui.adminTab = 'stock_claustro';
    ctx.ui.stockSubTab = 'ranking';
    ctx.ui.stockRankTab = 'class';
    ctx.ui._stockOverviewCache = {
        scope: 'promo',
        featureMode: 'all',
        config: { minBuysForRanking: 2, minInvestedUsdForRanking: 500, feePct: 1, diversificationCapPct: 40 },
        session: { nextCutoff: { labelEs: 'Lunes 08:00' } },
        me: {
            investorKind: 'teacher',
            classGroup: 'CLAUSTRO',
            uiEnabled: true,
            welcomeSeen: true,
            freeCashUsd: 1000,
            reservedUsd: 0,
            holdingsValueUsd: 0,
            costBasisUsd: 0,
            netWorthUsd: 1000,
            returnPct: 0,
            executedBuys: 0,
            eligibleForRanking: false,
            positions: [],
            orders: []
        },
        stocks: [{ cid: 'co_a', ticker: 'ASTRA', name: 'Astra', classGroup: 'A', price: 10.5, changePct: 5, igePublic: 60, verifiedFlights: 2, reason: 'Subida' }],
        rankings: {
            students: [{ rank: 1, label: 'ASTRA-CEO', classGroup: 'A', netWorthUsd: 1120, returnPct: 12 }],
            faculty: [{ rank: 1, label: 'PROFE-FYQ', classGroup: 'CLAUSTRO', netWorthUsd: 1050, returnPct: 5, isMe: true }]
        }
    };

    const host = ctx.document.createElement('div');
    host.id = 'stock-host';
    ctx.ui.viewStockMarket(host);
    const outHtml = (host.children || []).map(c => c.innerHTML || '').join('') + (host.innerHTML || '');
    assert.ok(outHtml.includes('id="stock-faculty-banner"'));
    assert.ok(outHtml.includes('Modo Claustro'));
    assert.ok(outHtml.includes("ui.setStockAdminScope('promo')"));
    assert.ok(outHtml.includes("ui.setStockAdminScope('test')"));
    assert.ok(outHtml.includes('PROFE-FYQ'), 'En modo Claustro debe arrancar en la pestaña faculty');
    assert.ok(!outHtml.includes('Mi Clase ('), 'No debe mostrar pestaña Mi Clase a docentes');
});

test('Sub-bloque C: generateStockPulseOrbitaDraft crea borrador DRAFT con Top 5 subidas, fundamentales e inversores positivos sin PII', async () => {
    const ctx = createMarsketContext();
    ctx.state.data.config = { featureFlags: { stockMarket: 'all' } };
    ctx.ui.isNewsCoordinator = () => true;
    ctx.ui.acquireActionLock = () => true;
    ctx.ui.notify = () => {};
    ctx.ui.updateOrbitaEditorMetrics = () => {};

    let openedSection = null;
    ctx.ui.modalPublishOfficialNews = (_prefill, sec) => {
        openedSection = sec;
    };

    const dom = makeDomRegistry(ctx);
    const tEl = dom.set('offnews-title', { value: '' });
    const sEl = dom.set('offnews-subtitle', { value: '' });
    const bEl = dom.set('offnews-body', { value: '' });
    const cEl = dom.set('offnews-category', { value: '' });
    const ceEl = dom.set('offnews-category-en', { value: '' });
    const oEl = dom.set('offnews-origin', { value: 'REAL' });

    ctx.state.fetchStockOverview = async (scope) => {
        assert.equal(scope, 'promo');
        return {
            ok: true,
            data: {
                stocks: [
                    { cid: 'c1', ticker: 'ALPHA', name: 'Alpha', price: 11.2, changePct: 7.5, igePublic: 82.3, verifiedFlights: 4, reason: '+7,5%: Nuevo récord' },
                    { cid: 'c2', ticker: 'BETA', name: 'Beta', price: 10.6, changePct: 4.0, igePublic: 71.0, verifiedFlights: 3, reason: '+4,0%: Duelos' },
                    { cid: 'c3', ticker: 'GAMMA', name: 'Gamma', price: 9.8, changePct: -2.0, igePublic: 60.0, verifiedFlights: 1, reason: '-2,0%: Ajuste' }
                ],
                rankings: {
                    students: [
                        { rank: 1, label: 'ALPHA-CEO', classGroup: 'A', netWorthUsd: 1140, returnPct: 14.0 },
                        { rank: 2, label: 'BETA-FIN', classGroup: 'B', netWorthUsd: 1020, returnPct: 2.0 },
                        { rank: 3, label: 'GAMMA-TEC', classGroup: 'C', netWorthUsd: 950, returnPct: -5.0 }
                    ]
                }
            }
        };
    };

    ctx.setTimeout = (fn) => { if (typeof fn === 'function') fn(); return 1; };
    await ctx.ui.generateStockPulseOrbitaDraft();

    assert.equal(openedSection, 'marsket');
    assert.ok(tEl.value.includes('Pulso de Wall Street'));
    assert.ok(sEl.value.includes('sin nombres reales'));
    assert.ok(bEl.value.includes('ALPHA'));
    assert.ok(bEl.value.includes('ALPHA-CEO'));
    assert.ok(bEl.value.includes('BETA-FIN'));
    assert.ok(!bEl.value.includes('GAMMA-TEC'), 'No debe listar inversores con rentabilidad negativa en Top 5 positivos');
    assert.equal(cEl.value, 'BOLSA ESCOLAR');
    assert.equal(ceEl.value, 'STOCK MARKET');
    assert.equal(oEl.value, 'SIMULATION');

    const orbitaSrc = fs.readFileSync(path.join(ROOT, 'js/ui-orbita.js'), 'utf8');
    assert.ok(orbitaSrc.includes('ui.generateStockPulseOrbitaDraft()'));
});
