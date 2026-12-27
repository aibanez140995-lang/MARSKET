import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { createMarsketContext } from '../helpers/marsket-vm.mjs';

test('v2.1.82: Bolsa muestra nombres completos reales sin recortes ni IDs numéricos (1794393/1794389) en todas las vistas', async () => {
    const ctx = createMarsketContext();
    const { state, ui, document } = ctx;

    state.data = state.migrate({
        config: { featureFlags: { stockMarket: 'all' } },
        companies: {
            '1794393123456': {
                id: '1794393123456',
                name: 'La Nave Espacial',
                classGroup: 'F',
                balance: 2000,
                deliverables: {},
                orders: [],
                marketingCampaigns: [],
                aiPrompts: [],
                contracts: {}
            },
            '1794389654321': {
                id: '1794389654321',
                name: 'Equipo Provisional A',
                nameUpdatedAt: 100,
                nameChangeRequest: {
                    status: 'APROBADO',
                    proposedName: 'Águila Ñandú Aeroespacial',
                    resolvedAt: 500,
                    updatedAt: 500
                },
                classGroup: 'A',
                balance: 2000,
                deliverables: {},
                orders: [],
                marketingCampaigns: [],
                aiPrompts: [],
                contracts: {}
            }
        }
    });

    state.user = { admin: false, isVip: false, coId: '1794393123456', role: 'CEO' };
    ui._stockOverviewCache = {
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
            seq: 1,
            key: 'IPO',
            cutoffMs: Date.now() - 10000,
            nextCutoff: { labelEs: 'Lunes 08:00', shortLabelEs: 'Lun 08:00' }
        },
        me: {
            investorKind: 'student',
            companyId: '1794393123456',
            label: 'La Nave Espacial-CEO',
            classGroup: 'F',
            uiEnabled: true,
            welcomeSeen: true,
            cashUsd: 800,
            reservedUsd: 100,
            freeCashUsd: 700,
            holdingsValueUsd: 200,
            costBasisUsd: 200,
            netWorthUsd: 1000,
            returnPct: 0,
            executedBuys: 1,
            eligibleForRanking: false,
            rank: null,
            positions: [
                // Simula sesión IPO antigua en caché con ticker numérico legado 1794389
                {
                    cid: '1794389654321',
                    ticker: '1794389',
                    name: '1794389654321',
                    qty: 20,
                    avgPrice: 10,
                    currentPrice: 10,
                    valueUsd: 200,
                    costBasisUsd: 200,
                    pnlUsd: 0,
                    pnlPct: 0,
                    weightPct: 20
                }
            ],
            orders: [
                { id: 'STK-PEND-1', company_id: '1794393123456', side: 'buy', amount_usd: 100, qty_req: null, status: 'PENDING', created_at: Date.now() },
                { id: 'STK-HIST-1', company_id: '1794389654321', side: 'buy', amount_usd: 200, qty_req: null, status: 'EXECUTED', exec_price: 10, exec_qty: 20, fee_usd: 2, refund_usd: 0, note: 'Ejecutada', created_at: Date.now() - 5000 }
            ]
        },
        stocks: [
            {
                cid: '1794393123456',
                ticker: '1794393',
                name: 'La Nave Espacial',
                classGroup: 'F',
                division: 1,
                price: 10.0,
                prevPrice: 10.0,
                ipoPrice: 10.0,
                changePct: 0,
                igePublic: 0.3,
                verifiedFlights: 0,
                reason: 'Salida a Bolsa (IPO) basada en IGE 0,3',
                history: [10.0]
            },
            {
                cid: '1794389654321',
                ticker: '1794389',
                name: '1794389654321',
                classGroup: 'A',
                division: 1,
                price: 10.0,
                prevPrice: 10.0,
                ipoPrice: 10.0,
                changePct: 0,
                igePublic: 0,
                verifiedFlights: 0,
                reason: 'Salida a Bolsa (IPO) basada en IGE 0,0',
                history: [10.0]
            }
        ],
        rankings: { students: [], faculty: [] }
    };

    // 1. Parqué muestra nombres completos (incl. nameChangeRequest APROBADO) y nunca 1794393 / 1794389 como título
    ui.current = 'stock';
    ui.stockSubTab = 'market';
    const vp = document.getElementById('viewport');
    ui.viewStockMarket(vp);
    const marketHtml = vp.children[0].innerHTML;
    assert.match(marketHtml, /La Nave Espacial/);
    assert.match(marketHtml, /Águila Ñandú Aeroespacial/);
    assert.doesNotMatch(marketHtml, />1794393</);
    assert.doesNotMatch(marketHtml, />1794389</);
    assert.match(marketHtml, /overflow-wrap:\s*break-word/, 'El nombre dentro de button.font-orbitron debe envolver en 360px');

    // 2. Mi Cartera, Órdenes pendientes e Historial muestran nombres completos
    ui.stockSubTab = 'portfolio';
    vp.children.length = 0;
    ui.viewStockMarket(vp);
    const portfolioHtml = vp.children[0].innerHTML;
    assert.match(portfolioHtml, /Águila Ñandú Aeroespacial · 20 acc\./);
    assert.match(portfolioHtml, /COMPRA La Nave Espacial/);
    assert.match(portfolioHtml, /COMPRA Águila Ñandú Aeroespacial/);
    assert.doesNotMatch(portfolioHtml, /1794393 ·/);
    assert.doesNotMatch(portfolioHtml, /COMPRA 1794393/);
    assert.doesNotMatch(portfolioHtml, /COMPRA 1794389/);

    // 3. Modales de detalle y orden muestran el nombre completo y bloqueo insider con nombre completo
    const modalEls = {};
    for (const mid of ['modal-overlay', 'modal-title', 'modal-body', 'modal-actions', 'stock-order-block-alert', 'stock-order-estimate-text', 'stock-order-confirm-btn', 'stock-order-amount-input']) {
        const el = document.createElement(mid.includes('input') ? 'input' : 'div');
        el.id = mid;
        el.disabled = false;
        modalEls[mid] = el;
    }
    const origGetById = document.getElementById.bind(document);
    document.getElementById = (id) => modalEls[id] || origGetById(id);

    ui.openStockDetailModal('1794393123456');
    assert.match(String(modalEls['modal-title'].innerText || modalEls['modal-title'].textContent || ''), /La Nave Espacial · 4º F/);

    ui.openStockOrderModal('buy', '1794393123456');
    assert.match(String(modalEls['modal-title'].innerText || modalEls['modal-title'].textContent || ''), /Comprar La Nave Espacial/);
    assert.match(modalEls['stock-order-block-alert'].innerHTML, /La Nave Espacial/);

    // 4. Invitado PROF-XXXX (con companies: {} sanitizado) sigue viendo el nombre completo enviado por el servidor
    state.data.companies = {};
    state.user = { admin: false, isVip: false, isStockGuest: true, guestId: 'gst_1', guestCode: 'PROF-1111', guestAlias: 'Profe FyQ', role: 'STOCK_GUEST' };
    ui._stockOverviewCache.stocks[1].name = 'Águila Ñandú Aeroespacial';
    ui.stockSubTab = 'market';
    vp.children.length = 0;
    ui.viewStockMarket(vp);
    const guestMarketHtml = vp.children[0].innerHTML;
    assert.match(guestMarketHtml, /La Nave Espacial/);
    assert.match(guestMarketHtml, /Águila Ñandú Aeroespacial/);
    assert.doesNotMatch(guestMarketHtml, />1794393</);
});

test('v2.1.82: api/stock_market.php resuelve nombres/tickers en vivo y protege prefijos cortos y tildes UTF-8', () => {
    const phpSrc = fs.readFileSync('api/stock_market.php', 'utf8');
    assert.match(phpSrc, /function resolveStockCompanyDisplayNameServer\(/);
    assert.match(phpSrc, /function normalizeStockAsciiUpperServer\(/);
    assert.match(phpSrc, /function enrichStockPricesWithLiveCompaniesServer\(/);
    assert.match(phpSrc, /\$prices = enrichStockPricesWithLiveCompaniesServer\(\$prices, \$state\);/);
    assert.match(phpSrc, /'Ñ'\s*=>\s*'N'/);
    assert.match(phpSrc, /\$joined = implode\('', \$words\);/, 'Palabras iniciales de 1-2 letras deben unirse en vez de caer al cid numérico');
});
