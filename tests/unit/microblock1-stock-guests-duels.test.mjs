import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { createMarsketContext } from '../helpers/marsket-vm.mjs';

test('MB1-#1 y #5 (api/stock_market.php): OFF fuerza scope=test y startups eliminadas se excluyen de stocksList y órdenes', () => {
    const php = fs.readFileSync('api/stock_market.php', 'utf8');

    // #1: Coordinación en stockMarket === 'off' cae en scope 'test' y nunca crea IPO real de 'promo'
    assert.match(php, /if\s*\(\$smFlag\s*===\s*'test'\s*\|\|\s*\$smFlag\s*===\s*'off'\)\s*\{\s*\$scope\s*=\s*'test';/s,
        'resolveStockMarketScopeForCallerServer debe forzar test cuando stockMarket está en off o test');
    const offPromoGuards = php.match(/if\s*\(\(\$ctx\['featureMode'\]\s*\?\?\s*''\)\s*===\s*'off'\s*&&\s*\$scope\s*===\s*'promo'\)/g) || [];
    assert.ok(offPromoGuards.length >= 2,
        'getStockMarketOverviewServer y placeStockOrderServer deben bloquear promo cuando featureMode === off');
    assert.match(php, /function getStockMarketOverviewServer[\s\S]*?ensureStockMarketTablesServer\(\$pdo\);\s*\$latestRow\s*=\s*getLatestStockSessionRowServer\(\$pdo,\s*\$scope\);/,
        'getStockMarketOverviewServer debe inicializar tablas y leer $latestRow antes de comprobar $needsIpoTx');

    // #5: deletedCompanyIds calculado antes de construir $stocksList y comprobado en $stocksList y placeStockOrderServer
    const deletedIdx = php.indexOf("$deletedSet = array_flip(is_array($state['deletedCompanyIds']");
    const stocksLoopIdx = php.indexOf('foreach ($prices as $cid => $p) {');
    assert.ok(deletedIdx > 0 && stocksLoopIdx > deletedIdx,
        '$deletedSet debe calcularse antes del bucle foreach ($prices as $cid => $p)');
    assert.match(php, /if\s*\(isset\(\$deletedSet\[\$cStr\]\)\s*\|\|\s*!isset\(\$state\['companies'\]\[\$cStr\]\)\)\s*\{\s*continue;\s*\}/s,
        'getStockMarketOverviewServer debe omitir startups eliminadas o ausentes en $stocksList');
    assert.match(php, /if\s*\(isset\(\$deletedSet\[\$targetCid\]\)\s*\|\|\s*!isset\(\$state\['companies'\]\[\$targetCid\]\)\)\s*\{\s*return\s*\['ok'\s*=>\s*false,\s*'status'\s*=>\s*400,\s*'error'\s*=>\s*'INVALID_ORDER',\s*'message'\s*=>\s*'Startup eliminada o no disponible\.'/s,
        'placeStockOrderServer debe rechazar órdenes sobre startups eliminadas o ausentes');
});

test('MB1-#1, #12 y #13 (js/ui-stock-market.js): aviso TEST en OFF, scope en dismissStockWelcome y favoritas aisladas por invitado', async () => {
    const src = fs.readFileSync('js/ui-stock-market.js', 'utf8');
    assert.match(src, /Laboratorio TEST — Bolsa A–F en OFF, la IPO real permanece intacta/,
        'viewStockMarket debe avisar a Coordinación cuando Bolsa está en OFF y se abre en modo laboratorio TEST');

    const { ui, state } = createMarsketContext();

    // #13: Claves distintas para PROF-1111 y PROF-2222
    state.user = { admin: false, isVip: false, isStockGuest: true, guestId: 'g1', guestCode: 'PROF-1111', role: 'STOCK_GUEST', coId: null };
    const k1 = ui._getStockFavStorageKey();
    state.user = { admin: false, isVip: false, isStockGuest: true, guestId: 'g2', guestCode: 'PROF-2222', role: 'STOCK_GUEST', coId: null };
    const k2 = ui._getStockFavStorageKey();
    assert.equal(k1, 'marsket_stock_favs_guest_g1');
    assert.equal(k2, 'marsket_stock_favs_guest_g2');
    assert.notEqual(k1, k2);

    // Fallback a guestCode si no hay guestId
    state.user = { admin: false, isVip: false, isStockGuest: true, guestId: '', guestCode: 'PROF-3333', role: 'STOCK_GUEST', coId: null };
    assert.equal(ui._getStockFavStorageKey(), 'marsket_stock_favs_guest_PROF-3333');

    // Alumno conserva formato histórico
    state.user = { admin: false, isVip: false, isStockGuest: false, role: 'CEO', coId: 'CO-01' };
    assert.equal(ui._getStockFavStorageKey(), 'marsket_stock_favs_CO-01_CEO');

    // #12: dismissStockWelcome envía el scope activo
    const calls = [];
    state.toggleStockAdvancedMode = async (payload) => {
        calls.push(payload);
        return { ok: true, data: { welcomeSeen: true } };
    };
    state.user = { admin: true, role: 'COORD_FYQ', coId: null };
    ui._stockAdminScope = 'test';
    ui._stockOverviewCache = { scope: 'test', me: { welcomeSeen: false } };
    ui._isStockViewActive = () => false;
    await ui.dismissStockWelcome();
    assert.equal(calls.length, 1);
    assert.equal(calls[0].welcomeSeen, true);
    assert.equal(calls[0].scope, 'test');
    assert.equal(ui._stockOverviewCache.me.welcomeSeen, true);
});

test('MB1-#6 y #14 (js/ui-core.js): Calma/Zoom visibles en PROF-XXXX y guardas defensivas en showOnboarding y syncStudentGearPopover', () => {
    const { ui, state, document } = createMarsketContext();

    const calmBtn = document.createElement('button');
    calmBtn.id = 'hud-btn-calm';
    const zoomBtn = document.createElement('button');
    zoomBtn.id = 'hud-btn-zoom';
    const gearPop = document.createElement('div');
    gearPop.id = 'hud-student-gear-popover';
    gearPop.innerHTML = '';

    const origGetById = document.getElementById.bind(document);
    document.getElementById = (id) => {
        if (id === 'hud-btn-calm') return calmBtn;
        if (id === 'hud-btn-zoom') return zoomBtn;
        if (id === 'hud-student-gear-popover') return gearPop;
        return origGetById(id);
    };

    state.user = { admin: false, isVip: false, isStockGuest: true, role: 'STOCK_GUEST', coId: null, guestCode: 'PROF-1111' };

    // #6: Calma y Zoom no deben ocultarse al pulsarlos en invitado PROF-XXXX
    ui.updateCalmButtonUI('calm');
    assert.ok(calmBtn.className.includes('flex'), 'hud-btn-calm debe mantenerse visible (flex) para isStockGuest');
    assert.ok(!calmBtn.className.includes('hidden'), 'hud-btn-calm no debe recibir hidden para isStockGuest');

    ui.updateZoomButtonUI('large');
    assert.ok(zoomBtn.className.includes('flex'), 'hud-btn-zoom debe mantenerse visible (flex) para isStockGuest');
    assert.ok(!zoomBtn.className.includes('hidden'), 'hud-btn-zoom no debe recibir hidden para isStockGuest');

    // #14: showOnboarding y syncStudentGearPopover no hacen nada para isStockGuest
    let showModalCalled = false;
    ui.showModal = () => { showModalCalled = true; };
    ui.showOnboarding(true);
    assert.equal(showModalCalled, false, 'showOnboarding debe retornar sin abrir modal para isStockGuest');

    ui.syncStudentGearPopover();
    assert.equal(gearPop.innerHTML, '', 'syncStudentGearPopover debe retornar sin pintar contenido para isStockGuest');
});

test('MB1-#17 (js/gamification.js): from_settled recalcula origin tras reempaquetado de bloques de 8', () => {
    const { gamification } = createMarsketContext();
    const companies = {};
    // D1 original tenía 8 empresas, pero se borraron 2 (CO-01, CO-02) -> quedan 6 en buckets[1]
    // Las 2 primeras STAY de D2 (CO-09, CO-10) suben a D1 al rebanar de 8 en 8
    const d1Prev = [];
    const d2Prev = [];
    for (let i = 1; i <= 8; i++) {
        d1Prev.push(`CO-${String(i).padStart(2, '0')}`);
    }
    for (let i = 9; i <= 16; i++) {
        d2Prev.push(`CO-${String(i).padStart(2, '0')}`);
    }
    const prevResults = {};
    for (let i = 1; i <= 16; i++) {
        const cid = `CO-${String(i).padStart(2, '0')}`;
        companies[cid] = { name: `Startup ${i}`, classGroup: 'A', cardMetrics: { igePublic: 80 - i, ige: 80 - i } };
        prevResults[cid] = { movement: 'STAY', rank: ((i - 1) % 8) + 1 };
    }
    const stateData = {
        companies,
        deletedCompanyIds: ['CO-01', 'CO-02'],
        duels: {
            scopes: {
                promo: {
                    windows: [
                        {
                            id: 'W1',
                            label: 'Ventana 1',
                            status: 'SETTLED',
                            settledAt: 1700000000000,
                            groups: [
                                { division: 1, memberIds: d1Prev },
                                { division: 2, memberIds: d2Prev }
                            ],
                            results: prevResults
                        }
                    ]
                },
                test: { windows: [] }
            }
        }
    };

    const preview = gamification.computeDuelDivisionsPreview(stateData, 'promo');
    assert.equal(preview.mode, 'from_settled');
    assert.equal(preview.divisions.length, 2);
    assert.equal(preview.divisions[0].realCount, 8);
    const co09 = preview.divisions[0].members.find(m => m.cid === 'CO-09');
    const co10 = preview.divisions[0].members.find(m => m.cid === 'CO-10');
    const co11 = preview.divisions[1].members.find(m => m.cid === 'CO-11');
    assert.ok(co09 && co10 && co11);
    assert.equal(co09.fromDivision, 2);
    assert.equal(co09.origin, 'UP', 'CO-09 pasa de D2 a D1 tras reempaquetado y debe mostrar origin=UP');
    assert.equal(co10.origin, 'UP', 'CO-10 pasa de D2 a D1 tras reempaquetado y debe mostrar origin=UP');
    assert.equal(co11.origin, 'STAY', 'CO-11 sigue en D2 y debe mantener origin=STAY');
});
