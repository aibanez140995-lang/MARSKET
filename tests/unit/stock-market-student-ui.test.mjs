import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { createMarsketContext } from '../helpers/marsket-vm.mjs';

function makeOverviewFixture(overrides = {}) {
    return {
        scope: 'promo',
        featureMode: 'all',
        config: {
            engine: 'mixed',
            demandWeightPct: 15,
            demandCapPct: 2.0,
            selfInvestPolicy: 'forbid',
            diversificationCapPct: 40,
            supplyMode: 'unlimited',
            supplyTotalShares: 1000,
            duelScale: 'zerosum',
            feePct: 1.0,
            minBuysForRanking: 2,
            minInvestedUsdForRanking: 500
        },
        session: {
            seq: 2,
            key: 'CUT-2027-02-17',
            cutoffMs: Date.now() - 3600000,
            nextCutoff: { labelEs: 'Viernes 08:00', shortLabelEs: 'Vie 08:00' }
        },
        me: {
            investorKind: 'student',
            companyId: 'astra',
            label: 'Astra-TECNICO',
            classGroup: 'A',
            uiEnabled: true,
            welcomeSeen: false,
            cashUsd: 800,
            reservedUsd: 100,
            freeCashUsd: 700,
            holdingsValueUsd: 215,
            costBasisUsd: 200,
            netWorthUsd: 1015,
            returnPct: 1.5,
            executedBuys: 1,
            eligibleForRanking: false,
            rank: null,
            positions: [
                { cid: 'orion', ticker: 'ORION', name: 'Orion Rockets', qty: 20, avgPrice: 10, currentPrice: 10.75, valueUsd: 215, costBasisUsd: 200, pnlUsd: 15, pnlPct: 7.5, weightPct: 21.2 }
            ],
            orders: [
                { id: 'STK-P1', company_id: 'nova', side: 'buy', amount_usd: 100, qty_req: null, status: 'PENDING', created_at: Date.now() },
                { id: 'STK-H1', company_id: 'orion', side: 'buy', amount_usd: 202, qty_req: null, status: 'EXECUTED', exec_price: 10, exec_qty: 20, fee_usd: 2, refund_usd: 0, note: 'Compra ejecutada', created_at: Date.now() - 86400000 }
            ]
        },
        stocks: [
            { cid: 'astra', ticker: 'ASTRA', name: 'Astra Aero', classGroup: 'A', division: 1, price: 10.4, prevPrice: 10, ipoPrice: 10, changePct: 4, igePublic: 64, verifiedFlights: 3, reason: '+4,0%: Vuelo verificado', history: [10, 10.2, 10.4], availableShares: null, supplyTotalShares: null },
            { cid: 'orion', ticker: 'ORION', name: 'Orion Rockets', classGroup: 'B', division: 1, price: 10.75, prevPrice: 10.5, ipoPrice: 10, changePct: 2.38, igePublic: 72, verifiedFlights: 4, reason: '+2,4%: Duelo División +2%', history: [10, 10.5, 10.75], availableShares: null, supplyTotalShares: null },
            { cid: 'nova', ticker: 'NOVA', name: 'Nova Labs', classGroup: 'C', division: 2, price: 9.5, prevPrice: 9.8, ipoPrice: 10, changePct: -3.06, igePublic: 48, verifiedFlights: 1, reason: '-3,1%: Sanción leve AEE', history: [10, 9.8, 9.5], availableShares: null, supplyTotalShares: null }
        ],
        rankings: {
            students: [
                { rank: 1, label: 'Orion-FINANZAS', classGroup: 'B', kind: 'student', netWorthUsd: 1120, returnPct: 12, maxWeightPct: 35, activeSessions: 3, isMe: false }
            ],
            faculty: [
                { rank: 1, label: 'PROFE-ECO', classGroup: 'CLAUSTRO', kind: 'teacher', netWorthUsd: 1045, returnPct: 4.5, maxWeightPct: 30, activeSessions: 2, isMe: false }
            ]
        },
        ...overrides
    };
}

test('Sub-bloque B: visibilidad progresiva (OFF -> disponible en menú -> activo 1+2 en todos los roles)', () => {
    const ctx = createMarsketContext();
    const { state, ui, auth } = ctx;
    state.data = state.migrate({
        config: { featureFlags: { stockMarket: 'off', medals: 'off', cards: 'off', league: 'off', brent: 'off', duels: 'off' } },
        companies: {
            astra: { id: 'astra', name: 'Astra', classGroup: 'A', balance: 2000, deliverables: {}, orders: [], marketingCampaigns: [], aiPrompts: [], contracts: {} },
            sandbox_student: { id: 'sandbox_student', name: 'TEST-1111', classGroup: 'TEST', isTestCompany: true, balance: 2000, deliverables: {}, orders: [], marketingCampaigns: [], aiPrompts: [], contracts: {} }
        }
    });
    state.user = { admin: false, isVip: false, coId: 'astra', role: 'TECNICO' };

    // 1. Flag off: ni disponible ni acceso directo
    assert.equal(ui.isStudentStockModuleAvailable(), false);
    assert.equal(ui.isStudentStockShortcutActive(), false);
    assert.equal(ui.getStudentHomeTools(state.data.companies.astra, 'TECNICO').some(t => t.id === 'stock_shortcut'), false);

    // 2. Flag test: oculto para astra, disponible para sandbox_student (pero shortcut oculto hasta activar Modo Avanzado)
    state.data.config.featureFlags.stockMarket = 'test';
    assert.equal(ui.isStudentStockModuleAvailable(state.data.companies.astra, 'astra'), false);
    state.user = { admin: false, isVip: false, coId: 'sandbox_student', role: 'CEO' };
    state.data.companies.sandbox_student.myStockMarketSummary = { uiEnabled: false, netWorthUsd: 1000, returnPct: 0, nextCutoffShortLabel: 'Mié 08:00' };
    assert.equal(ui.isStudentStockModuleAvailable(), true);
    assert.equal(ui.isStudentStockShortcutActive(), false);
    assert.equal(ui.getStudentHomeTools(state.data.companies.sandbox_student, 'CEO').some(t => t.id === 'stock_shortcut'), false);

    // Gear popover muestra botón OFF
    const gearPop = ctx.document.createElement('div');
    gearPop.id = 'hud-student-gear-popover';
    const navEl = ctx.document.createElement('div');
    navEl.id = 'nav-container';
    ctx.document.body.appendChild(gearPop);
    ctx.document.body.appendChild(navEl);
    ctx.document.getElementById = ((orig) => (id) => {
        if (id === 'hud-student-gear-popover') return gearPop;
        if (id === 'nav-container') return navEl;
        return orig(id);
    })(ctx.document.getElementById.bind(ctx.document));
    ui.syncStudentGearPopover();
    assert.match(gearPop.innerHTML, /gear-btn-toggle-stock/);
    assert.match(gearPop.innerHTML, />OFF</);

    // 3. Flag all + uiEnabled true: Propuesta 1 (tab) + Propuesta 2 (tarjeta en Inicio) en los 6 roles
    state.data.config.featureFlags.stockMarket = 'all';
    state.data.companies.astra.myStockMarketSummary = { uiEnabled: true, netWorthUsd: 1042.5, returnPct: 4.25, nextCutoffShortLabel: 'Vie 08:00' };
    for (const role of ['CEO', 'TECNICO', 'FINANZAS', 'MARKETING', 'OPERACIONES_IA', 'AUXILIAR']) {
        state.user = { admin: false, isVip: false, coId: 'astra', role };
        auth._lastNavSignature = null;
        auth.buildNav(false);
        const navHtml = ctx.document.getElementById('nav-container').innerHTML;
        assert.match(navHtml, /id="nav-tab-stock"/, `${role} debe incluir #nav-tab-stock`);
        const tools = ui.getStudentHomeTools(state.data.companies.astra, role);
        const card = tools.find(t => t.id === 'stock_shortcut');
        assert.ok(card, `${role} debe incluir tarjeta stock_shortcut en Inicio`);
        assert.match(card.desc, /\$/);
        assert.match(card.desc, /Vie 08:00/);
    }
});

test('Sub-bloque B: viewStockMarket (3 reglas, 3 sub-pestañas, favoritas en logout, modales, Zero-Text, sin overscroll)', () => {
    const ctx = createMarsketContext();
    const { state, ui, auth, document, localStorage } = ctx;
    state.data = state.migrate({
        config: { featureFlags: { stockMarket: 'all' } },
        companies: {
            astra: { id: 'astra', name: 'Astra Aero', classGroup: 'A', balance: 1800, deliverables: {}, orders: [], marketingCampaigns: [], aiPrompts: [], contracts: {} }
        }
    });
    state.user = { admin: false, isVip: false, coId: 'astra', role: 'TECNICO' };
    ui._stockOverviewCache = makeOverviewFixture();
    ui.current = 'stock';
    ui.stockSubTab = 'market';

    const vp = document.getElementById('viewport');
    ui.viewStockMarket(vp);
    const htmlMarket = vp.children[0].innerHTML;
    assert.match(htmlMarket, /3 reglas en 20 segundos/);
    assert.match(htmlMarket, /Mercado cerrado hasta Viernes 08:00/);
    assert.match(htmlMarket, /Parqué \(3\)/);
    assert.match(htmlMarket, /Mi Cartera \(1 pend\.\)/);
    assert.match(htmlMarket, /Ranking/);
    assert.match(htmlMarket, /Astra Aero/);
    assert.match(htmlMarket, /Orion Rockets/);
    assert.equal(/<textarea|type="text"/i.test(htmlMarket), false, 'Zero-Text RGPD: sin textarea ni input text');
    assert.equal(/overscroll-contain/.test(htmlMarket), false, 'Prohibido overscroll-contain interno');

    // Favoritas persisten tras logout
    ui.toggleStockFavorite('orion');
    assert.equal(ui._getStockFavoritesSet().has('orion'), true);
    auth.logout();
    const savedRaw = localStorage.getItem('marsket_stock_favs_astra_TECNICO');
    assert.ok(savedRaw && savedRaw.includes('orion'), 'marsket_stock_favs_* debe sobrevivir a auth.logout()');

    // Re-login y render Cartera + Ranking + Modales
    state.data = state.migrate({
        config: { featureFlags: { stockMarket: 'all' } },
        companies: {
            astra: { id: 'astra', name: 'Astra Aero', classGroup: 'A', balance: 1800, deliverables: {}, orders: [], marketingCampaigns: [], aiPrompts: [], contracts: {} }
        }
    });
    state.user = { admin: false, isVip: false, coId: 'astra', role: 'TECNICO' };
    ui._stockOverviewCache = makeOverviewFixture();
    ui.current = 'stock';
    ui.stockSubTab = 'portfolio';
    vp.children.length = 0;
    ui.viewStockMarket(vp);
    assert.match(vp.children[0].innerHTML, /Orion Rockets · 20 acc\./);
    assert.match(vp.children[0].innerHTML, /STK-P1/);

    ui.stockSubTab = 'ranking';
    ui.stockRankTab = 'faculty';
    vp.children.length = 0;
    ui.viewStockMarket(vp);
    assert.match(vp.children[0].innerHTML, /PROFE-ECO/);

    // Modal de detalle con SVG + mock elements del modal
    const modalEls = {};
    for (const mid of ['modal-overlay', 'modal-title', 'modal-body', 'modal-actions', 'stock-order-block-alert', 'stock-order-estimate-text', 'stock-order-confirm-btn', 'stock-order-amount-input']) {
        const el = document.createElement(mid.includes('input') ? 'input' : 'div');
        el.id = mid;
        el.disabled = false;
        modalEls[mid] = el;
    }
    const origGetById = document.getElementById.bind(document);
    document.getElementById = (id) => modalEls[id] || origGetById(id);

    ui.openStockDetailModal('orion');
    assert.match(modalEls['modal-body'].innerHTML, /<svg/);

    // Modal de compra: bloqueo insider trading en propia empresa (ASTRA)
    ui.openStockOrderModal('buy', 'astra');
    assert.match(modalEls['stock-order-block-alert'].innerHTML, /información privilegiada/i);

    // Modal de compra: aviso de apertura 08:00 y bloqueo pedagógico > 40% en ORION
    ui.openStockOrderModal('buy', 'orion');
    assert.match(modalEls['modal-body'].innerHTML, /precio nuevo de las 08:00/i);
    modalEls['stock-order-amount-input'].value = '500';
    ui.refreshStockOrderModalValidation();
    assert.match(modalEls['stock-order-block-alert'].innerHTML, /Regla de diversificación/i);
    assert.equal(modalEls['stock-order-confirm-btn'].disabled, true);
});

test('Sub-bloque B: panel de Coordinación incluye stockMarket y archivos registrados sin BOM ni paleta prohibida', () => {
    const ctx = createMarsketContext();
    const { state, ui } = ctx;
    state.data = state.migrate({ config: { featureFlags: { stockMarket: 'off' } } });
    state.user = { admin: true, role: 'COORD_ALEX' };
    const panelHtml = ui.renderFeatureFlagsPanel();
    assert.match(panelHtml, /Bolsa Escolar/);
    assert.match(panelHtml, /ui\.setFeatureFlag\('stockMarket', 'test'\)/);

    const jsSrc = fs.readFileSync('js/ui-stock-market.js', 'utf8');
    assert.equal(/<textarea|type="text"/i.test(jsSrc), false, 'Zero-Text RGPD en js/ui-stock-market.js');
    assert.equal(/overscroll-contain/.test(jsSrc), false, 'Sin overscroll-contain en js/ui-stock-market.js');
    assert.equal(/\b(?:bg|text|border)-(?:purple|indigo|orange)-/.test(jsSrc), false, 'Respetar paleta Cyberpunk');

    assert.match(fs.readFileSync('index.html', 'utf8'), /js\/ui-stock-market\.js\?v=\d+\.\d+\.\d+/);
    assert.match(fs.readFileSync('sw.js', 'utf8'), /js\/ui-stock-market\.js\?v=\d+\.\d+\.\d+/);
    assert.match(fs.readFileSync('tools/deploy-cdmon.mjs', 'utf8'), /'js\/ui-stock-market\.js'/);
    assert.match(fs.readFileSync('tools/audit-integrity.mjs', 'utf8'), /'js\/ui-stock-market\.js'/);
});
