import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { createMarsketContext } from '../helpers/marsket-vm.mjs';

const ROOT = process.cwd();

function readText(rel) {
    return fs.readFileSync(path.join(ROOT, rel), 'utf8');
}

test('Sub-bloque D: migración SQLite 1143 (stock_guests), CRUD sin pin_hash y token typ G con revocación instantánea', () => {
    const dbPhp = readText('api/db.php');
    assert.match(dbPhp, /PRAGMA user_version = 1142;/);
    assert.match(dbPhp, /if \(\$isNewDb \|\| \$userVersion < 1143\)/);
    assert.match(dbPhp, /CREATE TABLE IF NOT EXISTS stock_guests/);
    assert.match(dbPhp, /CREATE UNIQUE INDEX IF NOT EXISTS idx_stock_guests_code/);
    assert.match(dbPhp, /PRAGMA user_version = 1143;/);

    const stockPhp = readText('api/stock_market.php');
    assert.match(stockPhp, /CREATE TABLE IF NOT EXISTS stock_guests/);
    assert.match(stockPhp, /function listStockGuestsServer/);
    assert.match(stockPhp, /function createStockGuestServer/);
    assert.match(stockPhp, /function toggleStockGuestServer/);
    assert.match(stockPhp, /function resetStockGuestPinServer/);
    assert.match(stockPhp, /function deleteStockGuestServer/);
    assert.match(stockPhp, /password_hash\(\$plainPin, PASSWORD_BCRYPT\)/);
    assert.match(stockPhp, /token_version = token_version \+ 1/);
    assert.match(stockPhp, /WHERE active = 0 OR revoked_at IS NOT NULL/);

    // exportStockMarketBackupServer no debe volcar pin_hash ni stock_guests
    const bkStart = stockPhp.indexOf('function exportStockMarketBackupServer');
    const bkEnd = stockPhp.indexOf('function restoreStockMarketBackupServer');
    assert.ok(bkStart > 0 && bkEnd > bkStart);
    const bkBody = stockPhp.slice(bkStart, bkEnd);
    assert.ok(!bkBody.includes('pin_hash'), 'exportStockMarketBackupServer nunca debe exportar pin_hash');

    const indexPhp = readText('api/index.php');
    assert.match(indexPhp, /if \(\$typ === 'G'\)/);
    assert.match(indexPhp, /'isStockGuest' => true/);
    assert.match(indexPhp, /preg_match\('\/\^PROF-\[0-9A-Z\]\{4,8\}\$\/', \$code\)/);
    assert.match(indexPhp, /\$rlKeyG = 'G:' \. \$guestId \. ':'/);
    assert.match(indexPhp, /password_verify\(\$pinAttempt/);
    assert.match(indexPhp, /issueSignedSessionToken\(\$pdo, \['typ' => 'G'/);
    assert.match(indexPhp, /STOCK_GUEST_READONLY/);
    assert.match(indexPhp, /if \(\$isVipReader \|\| \$isStockGuestReader\)/);
    assert.match(indexPhp, /empty\(\$vAuth\['isStockGuest'\]\)/);
    assert.match(indexPhp, /empty\(\$wAuth\['isStockGuest'\]\)/);
    assert.match(indexPhp, /empty\(\$aAuth\['isStockGuest'\]\)/);
});

test('Sub-bloque D: frontend isStockGuest restringe nav a Bolsa + Órbita y protege VIP-0000', () => {
    const ctx = createMarsketContext();
    const { state, auth, ui } = ctx;

    const navEl = ctx.document.createElement('div');
    navEl.id = 'nav-container';
    ctx.document.getElementById = ((orig) => (id) => id === 'nav-container' ? navEl : orig(id))(ctx.document.getElementById.bind(ctx.document));

    state.user = {
        admin: false,
        isVip: false,
        isStockGuest: true,
        guestId: 'gst_1',
        guestCode: 'PROF-1234',
        guestAlias: 'Profe Física',
        role: 'STOCK_GUEST',
        coId: null
    };

    auth._lastNavSignature = null;
    auth.buildNav(false);
    assert.ok(navEl.innerHTML.includes('data-tab-id="stock"'));
    assert.ok(navEl.innerHTML.includes('data-tab-id="news"'));
    assert.ok(!navEl.innerHTML.includes('data-tab-id="dashboard"'));
    assert.ok(!navEl.innerHTML.includes('data-tab-id="finance"'));

    // navigate bloquea vistas no permitidas y fuerza 'stock'
    ui.render = () => {};
    ui.navigate('finance');
    assert.equal(ui.current, 'stock');
    ui.navigate('news');
    assert.equal(ui.current, 'news');

    // viewStockMarket permite invitado y arranca en faculty sin "Mi Clase"
    ui._stockOverviewCache = {
        scope: 'promo',
        featureMode: 'all',
        config: { minBuysForRanking: 2, minInvestedUsdForRanking: 500, feePct: 1, diversificationCapPct: 40 },
        session: { nextCutoff: { labelEs: 'Miércoles 08:00' } },
        me: {
            investorKind: 'guest',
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
        stocks: [{ cid: 'astra', ticker: 'ASTRA', name: 'Astra', classGroup: 'A', price: 10, changePct: 0, igePublic: 50, verifiedFlights: 0, reason: 'IPO' }],
        rankings: {
            students: [],
            faculty: [{ rank: 1, label: 'Profe Física', classGroup: 'CLAUSTRO', netWorthUsd: 1000, returnPct: 0, isMe: true }]
        }
    };
    ui.stockSubTab = 'ranking';
    ui.stockRankTab = 'class';
    const host = ctx.document.createElement('div');
    ui.viewStockMarket(host);
    const html = (host.children || []).map(c => c.innerHTML || '').join('') + (host.innerHTML || '');
    assert.ok(html.includes('id="stock-guest-banner"'));
    assert.ok(html.includes('PROF-1234'));
    assert.ok(html.includes('Profe Física'));
    assert.ok(!html.includes('Mi Clase ('));

    // Zero-Text RGPD intacto en js/ui-stock-market.js
    const stockUiSrc = readText('js/ui-stock-market.js');
    assert.equal(/<textarea|type="text"/i.test(stockUiSrc), false);
});

test('Sub-bloque D: CRUD PROF-XXXX en ui-docente-management.js usa permisos de Coordinación y confirmAction de 5 args', async () => {
    const ctx = createMarsketContext();
    const { ui, state } = ctx;
    state.user = { admin: true, isCoordinator: true, role: 'COORD_A', authToken: 'tok-coord' };
    ui.checkCoordinatorAccess = () => true;
    ui.notify = () => {};
    ui.render = () => {};
    ui.acquireActionLock = () => true;
    ui._stockGuestsList = [{ id: 'gst_42', code: 'PROF-4242', alias: 'Profe Mates', active: true }];

    const html = ui.renderStockGuestsAdminSection();
    assert.ok(html.includes('id="stock-guests-admin-panel"'));
    assert.ok(html.includes('PROF-4242'));
    assert.ok(html.includes('Profe Mates'));
    assert.ok(!html.includes('overscroll-contain'));

    let lastConfirm = null;
    ui.confirmAction = (title, message, onConfirm, confirmLabel, isDanger) => {
        lastConfirm = { title, message, onConfirm, confirmLabel, isDanger };
    };
    let deletedId = null;
    state.adminStockMarketAction = async (action, payload) => {
        if (action === 'DELETE_GUEST') deletedId = payload.guestId;
        return { ok: true, data: { guests: [] } };
    };
    ui.handleDeleteStockGuest('gst_42');
    assert.ok(lastConfirm);
    assert.equal(lastConfirm.isDanger, true);
    assert.equal(typeof lastConfirm.onConfirm, 'function');
    await lastConfirm.onConfirm();
    assert.equal(deletedId, 'gst_42');

    // No coordinador no ve el panel
    ui.checkCoordinatorAccess = () => false;
    assert.equal(ui.renderStockGuestsAdminSection(), '');
});

test('Sub-bloque D: versión coherente en los 5 archivos y sin UTF-8 BOM', () => {
    const cfg = readText('js/config.js');
    const idx = readText('index.html');
    const sw = readText('sw.js');
    const ht = readText('.htaccess');
    const api = readText('api/index.php');

    const m = cfg.match(/const APP_VERSION = "(\d+\.\d+\.\d+)";/);
    assert.ok(m, 'APP_VERSION debe estar definido en js/config.js');
    const ver = m[1];
    const esc = ver.replace(/\./g, '\\.');

    assert.match(cfg, new RegExp(`version:\\s*"${esc}"`));
    assert.match(idx, new RegExp(`v=${esc}`));
    assert.match(idx, new RegExp(`v${esc}`));
    assert.match(sw, new RegExp(`marsket-cache-v${esc}`));
    assert.match(ht, new RegExp(`# Versión: v${esc}`));
    assert.match(api, new RegExp(`// Versión: v${esc}`));

    for (const rel of ['api/db.php', 'api/stock_market.php', 'api/index.php', 'js/auth.js', 'js/state.js', 'js/ui-core.js', 'js/ui-orbita.js', 'js/ui-stock-market.js', 'js/ui-docente-management.js', 'js/config.js', 'index.html', 'sw.js', '.htaccess']) {
        const buf = fs.readFileSync(path.join(ROOT, rel));
        const hasBom = buf[0] === 0xEF && buf[1] === 0xBB && buf[2] === 0xBF;
        assert.equal(hasBom, false, `${rel} no debe tener UTF-8 BOM`);
    }
});

test('Regresiones Cross-Block Finales: verifySessionIntegrity, solo-lectura PC compartido, logout/revoke y UX 360px', async () => {
    const ctx = createMarsketContext();
    const { state, auth, ui } = ctx;
    let pushed = false;
    ctx.fetch = async () => { pushed = true; return { ok: true, status: 200, json: async () => ({}) }; };

    // 1. verifySessionIntegrity NO revoca a isStockGuest con companies: {}
    state.user = {
        admin: false,
        isVip: false,
        isStockGuest: true,
        guestId: 'gst_99',
        guestCode: 'PROF-9999',
        guestAlias: 'Profe Invitado',
        role: 'STOCK_GUEST',
        coId: null,
        exp: Date.now() + 3600000
    };
    assert.equal(state.verifySessionIntegrity({ companies: {} }), true);
    assert.equal(state.user.isStockGuest, true);

    // 2. Guardas solo-lectura en PC compartido: saveLocalOnly / pushToCloud / saveOrbitaToCloud
    const beforeStorage = ctx.localStorage.getItem(state.storageKey);
    state.data.companies = {};
    state.saveLocalOnly();
    assert.equal(ctx.localStorage.getItem(state.storageKey), beforeStorage);
    assert.equal(await state.pushToCloud(false), false);
    assert.equal(pushed, false);
    assert.equal((await state.saveOrbitaToCloud()).ok, false);

    // 3. Limpieza de cachés y filtros en revokeSession y logout
    ui._stockOverviewCache = { scope: 'promo' };
    ui._stockGuestLastCreated = { code: 'PROF-1111', plainPin: '1234' };
    ui.stockClassFilter = 'B';
    ui.stockSortBy = 'fav';
    ui.stockRankTab = 'faculty';
    state.revokeSession('test');
    assert.equal(ui._stockOverviewCache, null);
    assert.equal(ui._stockGuestLastCreated, null);
    assert.equal(ui.stockClassFilter, 'ALL');
    assert.equal(ui.stockSortBy, 'change');
    assert.equal(ui.stockRankTab, 'class');

    ui._stockOverviewCache = { scope: 'promo' };
    ui.stockClassFilter = 'C';
    ui.stockSortBy = 'price';
    ui.stockRankTab = 'faculty';
    auth.logout();
    assert.equal(ui._stockOverviewCache, null);
    assert.equal(ui.stockClassFilter, 'ALL');
    assert.equal(ui.stockSortBy, 'change');
    assert.equal(ui.stockRankTab, 'class');

    // 4. sanitizeForLocalStorage y restoreStateFromJSON eliminan _stockMarketBackup
    const sanitized = state.sanitizeForLocalStorage({ _stockMarketBackup: { sessions: [1] }, companies: {} });
    assert.equal('_stockMarketBackup' in sanitized, false);
    assert.match(readText('js/ui-docente-core.js'), /delete candidateData\._stockMarketBackup;/);

    // 5. UX móvil 360px: flex flex-col en Parqué y gap-2 + flex-1 en #gear-btn-toggle-stock
    assert.match(readText('js/ui-stock-market.js'), /min-h-\[44px\] flex flex-col items-start justify-center text-left py-1/);
    assert.match(readText('js/ui-core.js'), /id="gear-btn-toggle-stock"[\s\S]*?justify-between gap-2/);
    assert.match(readText('js/ui-core.js'), /<span class="flex-1 text-left">📈 Modo Avanzado: Bolsa<\/span>/);
    assert.match(readText('js/ui-stock-market.js'), /r\.ordersProcessed \?\? r\.executedOrders/);
});
