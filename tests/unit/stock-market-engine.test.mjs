import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { createMarsketContext } from '../helpers/marsket-vm.mjs';

function assertBalancedPhpDelimiters(src, fileLabel) {
    let brace = 0, paren = 0, bracket = 0;
    let inSingle = false, inDouble = false, inLineComment = false, inBlockComment = false;
    for (let i = 0; i < src.length; i++) {
        const ch = src[i];
        const next = src[i + 1] || '';
        if (inLineComment) {
            if (ch === '\n') inLineComment = false;
            continue;
        }
        if (inBlockComment) {
            if (ch === '*' && next === '/') { inBlockComment = false; i++; }
            continue;
        }
        if (inSingle) {
            if (ch === '\\') { i++; continue; }
            if (ch === "'") inSingle = false;
            continue;
        }
        if (inDouble) {
            if (ch === '\\') { i++; continue; }
            if (ch === '"') inDouble = false;
            continue;
        }
        if (ch === '/' && next === '/') { inLineComment = true; i++; continue; }
        if (ch === '#' && src[i - 1] !== '$') { inLineComment = true; continue; }
        if (ch === '/' && next === '*') { inBlockComment = true; i++; continue; }
        if (ch === "'") { inSingle = true; continue; }
        if (ch === '"') { inDouble = true; continue; }
        if (ch === '{') brace++;
        else if (ch === '}') brace--;
        else if (ch === '(') paren++;
        else if (ch === ')') paren--;
        else if (ch === '[') bracket++;
        else if (ch === ']') bracket--;
        assert.ok(brace >= 0, `${fileLabel}: llave } inesperada en offset ${i}`);
        assert.ok(paren >= 0, `${fileLabel}: paréntesis ) inesperado en offset ${i}`);
        assert.ok(bracket >= 0, `${fileLabel}: corchete ] inesperado en offset ${i}`);
    }
    assert.equal(brace, 0, `${fileLabel}: llaves {} desbalanceadas (${brace})`);
    assert.equal(paren, 0, `${fileLabel}: paréntesis () desbalanceados (${paren})`);
    assert.equal(bracket, 0, `${fileLabel}: corchetes [] desbalanceados (${bracket})`);
    assert.equal(inSingle, false, `${fileLabel}: comilla simple sin cerrar`);
    assert.equal(inDouble, false, `${fileLabel}: comilla doble sin cerrar`);
    assert.equal(inBlockComment, false, `${fileLabel}: comentario bloque sin cerrar`);
}

test('Sub-bloque A: featureFlag stockMarket, defaults, isTestCompany (5 sandboxes) y state.migrate()', () => {
    const ctx = createMarsketContext();
    const { FEATURE_FLAGS_DEFAULT, STOCK_MARKET_CONFIG_DEFAULT, gamification, state } = ctx;

    assert.equal(FEATURE_FLAGS_DEFAULT.stockMarket, 'off');
    assert.ok(gamification.IMPLEMENTED_FEATURES.includes('stockMarket'));
    assert.equal(STOCK_MARKET_CONFIG_DEFAULT.engine, 'mixed');
    assert.equal(STOCK_MARKET_CONFIG_DEFAULT.demandWeightPct, 15);
    assert.equal(STOCK_MARKET_CONFIG_DEFAULT.demandCapPct, 2.0);
    assert.equal(STOCK_MARKET_CONFIG_DEFAULT.selfInvestPolicy, 'forbid');
    assert.equal(STOCK_MARKET_CONFIG_DEFAULT.diversificationCapPct, 40);
    assert.equal(STOCK_MARKET_CONFIG_DEFAULT.supplyMode, 'unlimited');
    assert.equal(STOCK_MARKET_CONFIG_DEFAULT.duelScale, 'zerosum');

    for (const cid of ['sandbox_master', 'sandbox_student', 'sandbox_phase2', 'sandbox_phase3', 'sandbox_phase4']) {
        assert.equal(gamification.isTestCompany({}, cid), true, `${cid} debe detectarse como TEST`);
    }
    assert.equal(gamification.isTestCompany({ classGroup: 'A' }, 'astra'), false);

    const migrated = state.migrate({
        config: {
            featureFlags: { stockMarket: 'test' },
            stockMarket: {
                engine: 'INVALID',
                demandWeightPct: 99,
                demandCapPct: 10,
                selfInvestPolicy: 'low',
                diversificationCapPct: 10,
                supplyMode: 'limited',
                supplyTotalShares: 20000,
                duelScale: 'v2173',
                feePct: -1,
                minBuysForRanking: 0,
                minInvestedUsdForRanking: 5000
            }
        }
    });
    assert.equal(migrated.config.featureFlags.stockMarket, 'test');
    assert.equal(migrated.config.stockMarket.engine, 'mixed');
    assert.equal(migrated.config.stockMarket.demandWeightPct, 30);
    assert.equal(migrated.config.stockMarket.demandCapPct, 4);
    assert.equal(migrated.config.stockMarket.selfInvestPolicy, 'low');
    assert.equal(migrated.config.stockMarket.diversificationCapPct, 25);
    assert.equal(migrated.config.stockMarket.supplyMode, 'limited');
    assert.equal(migrated.config.stockMarket.supplyTotalShares, 10000);
    assert.equal(migrated.config.stockMarket.duelScale, 'v2173');
    assert.equal(migrated.config.stockMarket.feePct, 0);
    assert.equal(migrated.config.stockMarket.minBuysForRanking, 1);
    assert.equal(migrated.config.stockMarket.minInvestedUsdForRanking, 1000);
});

test('Sub-bloque A: IPO, fórmula de sesión (sin doble conteo), bono puente 4x8, techo ±8% y suelo 2,00 $', () => {
    const { gamification } = createMarsketContext();

    assert.equal(gamification.computeStockIpoPrice(50), 10);
    assert.equal(gamification.computeStockIpoPrice(85), 14.2);
    assert.equal(gamification.computeStockIpoPrice(25), 7);
    assert.equal(gamification.computeStockIpoPrice(0), 4);
    assert.equal(gamification.computeStockIpoPrice(120), 16);

    // Duelos 4x8: suma cero vs v2.1.73
    const zs = [1, 2, 3, 4, 5, 6, 7, 8].map(r => gamification.getStockDuelBridgeBonusPct(r, 8, 'zerosum'));
    assert.deepEqual(zs, [4, 2, 1, 0, 0, -1, -2, -4]);
    assert.equal(zs.reduce((a, b) => a + b, 0), 0);
    const v2173 = [1, 2, 3, 4, 5, 6, 7, 8].map(r => gamification.getStockDuelBridgeBonusPct(r, 8, 'v2173'));
    assert.deepEqual(v2173, [6, 4, 2, 1, 0, 0, -2, -4]);

    // Motor 100 % fundamentales: ΔIGE_core * 1.2 + sanciones + Órbita + Duelo
    const qFund = gamification.computeStockSessionPriceQuote({
        prevPrice: 10,
        deltaIgeCore: 2,
        sanctionDeltaPct: -2,
        newOrbitaPubs: 1,
        duelBonusPct: 1,
        studentBuyUsd: 900,
        config: { engine: 'fundamentals' }
    });
    // 2*1.2 - 2 + 1.5 + 1 = +2.9 %
    assert.equal(qFund.fundPct, 2.9);
    assert.equal(qFund.demandPct, 0);
    assert.equal(qFund.newPrice, 10.29);

    // Techo ±8 % (truncamiento puro) y suelo 2,00 $
    const qCapHigh = gamification.computeStockSessionPriceQuote({
        prevPrice: 10,
        deltaIgeCore: 20,
        config: { engine: 'fundamentals' }
    });
    assert.equal(qCapHigh.newPrice, 10.8);

    const qFloor = gamification.computeStockSessionPriceQuote({
        prevPrice: 2.05,
        sanctionDeltaPct: -6,
        duelBonusPct: -4,
        config: { engine: 'fundamentals' }
    });
    assert.equal(qFloor.newPrice, 2);

    // Escasez en modo nº fijo (> 75 % ocupación)
    const qScarcity = gamification.computeStockSessionPriceQuote({
        prevPrice: 10,
        studentBuyUsd: 100,
        studentSellUsd: 0,
        studentHeldPreBuy: 900,
        config: { engine: 'mixed', supplyMode: 'limited', supplyTotalShares: 1000, demandCapPct: 2.0, demandWeightPct: 15 }
    });
    assert.ok(qScarcity.demandPct > 0.4, `Esperado empuje de escasez, recibido ${qScarcity.demandPct}`);
    assert.ok(qScarcity.demandPct <= 2.0);
});

test('Sub-bloque A: tope diversificación, insider trading y prorrateo entero bajo escasez', () => {
    const { gamification } = createMarsketContext();

    // Propia empresa prohibida
    const ownForbid = gamification.computeStockBuyMaxAllowed({
        price: 10, freeCashUsd: 1000, netWorthUsd: 1000, isOwnCompany: true,
        config: { selfInvestPolicy: 'forbid', diversificationCapPct: 40, feePct: 1 }
    });
    assert.equal(ownForbid.blockedByInsider, true);
    assert.equal(ownForbid.maxOrderUsd, 0);

    // Propia empresa tope bajo 20 %
    const ownLow = gamification.computeStockBuyMaxAllowed({
        price: 10, freeCashUsd: 1000, netWorthUsd: 1000, isOwnCompany: true,
        config: { selfInvestPolicy: 'low', diversificationCapPct: 40, feePct: 1 }
    });
    assert.equal(ownLow.maxPct, 20);
    assert.equal(ownLow.maxOrderUsd, 202);
    assert.equal(ownLow.maxShares, 20);

    // Diversificación 40 % sobre patrimonio actual
    const div40 = gamification.computeStockBuyMaxAllowed({
        price: 10, freeCashUsd: 800, netWorthUsd: 1000, currentPosValueUsd: 150, pendingBuyUsd: 0, isOwnCompany: false,
        config: { diversificationCapPct: 40, feePct: 1 }
    });
    assert.equal(div40.maxPct, 40);
    assert.equal(div40.maxOrderUsd, 252.5);
    assert.equal(div40.maxShares, 25);

    // Prorrateo entero: suma exacta == disponible (sin acaparamiento FIFO)
    const alloc = gamification.allocateProportionalShares([
        { id: 'A', desiredQty: 50, createdAt: 100 },
        { id: 'B', desiredQty: 50, createdAt: 200 },
        { id: 'C', desiredQty: 50, createdAt: 300 }
    ], 10);
    assert.equal(alloc.A + alloc.B + alloc.C, 10);
    assert.deepEqual({ ...alloc }, { A: 4, B: 3, C: 3 });

    // Si hay stock suficiente, todos reciben lo pedido
    const allocOk = gamification.allocateProportionalShares([
        { id: 'A', desiredQty: 5, createdAt: 100 },
        { id: 'B', desiredQty: 7, createdAt: 200 }
    ], 20);
    assert.deepEqual({ ...allocOk }, { A: 5, B: 7 });
});

test('Sub-bloque A: integridad estática PHP (sin BOM, delimitadores, migración 1142, hooks y RBAC)', () => {
    const files = ['api/db.php', 'api/stock_market.php', 'api/gamification.php', 'api/index.php', 'js/config.js', 'js/gamification.js', 'js/state.js'];
    for (const f of files) {
        const raw = fs.readFileSync(f);
        assert.equal(
            raw.length >= 3 && raw[0] === 0xEF && raw[1] === 0xBB && raw[2] === 0xBF,
            false,
            `${f} NO debe contener UTF-8 BOM`
        );
    }

    const dbPhp = fs.readFileSync('api/db.php', 'utf8');
    const stockPhp = fs.readFileSync('api/stock_market.php', 'utf8');
    const gamPhp = fs.readFileSync('api/gamification.php', 'utf8');
    const idxPhp = fs.readFileSync('api/index.php', 'utf8');

    assertBalancedPhpDelimiters(dbPhp, 'api/db.php');
    assertBalancedPhpDelimiters(stockPhp, 'api/stock_market.php');
    assertBalancedPhpDelimiters(gamPhp, 'api/gamification.php');
    assertBalancedPhpDelimiters(idxPhp, 'api/index.php');

    assert.match(dbPhp, /PRAGMA user_version = 1142;/);
    assert.match(dbPhp, /CREATE TABLE IF NOT EXISTS stock_sessions/);
    assert.match(dbPhp, /CREATE TABLE IF NOT EXISTS stock_portfolios/);
    assert.match(dbPhp, /CREATE TABLE IF NOT EXISTS stock_orders/);

    assert.match(gamPhp, /IMPLEMENTED_FEATURES_SERVER\s*=\s*\[[^\]]*'stockMarket'/);
    assert.match(gamPhp, /CEO_04/);
    assert.match(gamPhp, /GLB_09/);
    assert.match(gamPhp, /getCompanyStockMedalFactsServer/);
    assert.match(stockPhp, /evaluateAchievementsServer\(\$pdo, \$state, \$cidStr, 'STOCK_SESSION_CUT', \['cutoffMs' => \$cutoffMs\]\)/);
    assert.match(stockPhp, /persistStockStateMutationsServer\(/);
    assert.match(stockPhp, /\$cm\['coordBreakdown'\]/);
    assert.match(stockPhp, /\$coordBd\['finalIgePublic'\]/);
    assert.match(stockPhp, /\$coordBd\['rawIge'\]/);
    assert.match(stockPhp, /\$coordBd\['wTotal'\]/);
    assert.match(stockPhp, /\$coordBd\['blocks'\]/);

    // Hooks en api/index.php
    assert.match(idxPhp, /require_once __DIR__ \. '\/stock_market\.php';/);
    assert.match(idxPhp, /\$endpoint === 'stock\/overview'/);
    assert.match(idxPhp, /\$endpoint === 'stock\/toggle'/);
    assert.match(idxPhp, /\$endpoint === 'stock\/order'/);
    assert.match(idxPhp, /\$endpoint === 'stock\/cancel-order'/);
    assert.match(idxPhp, /\$endpoint === 'admin\/stock-market'/);
    assert.match(idxPhp, /unset\(\$state\['_stockMarketBackup'\]\);/);
    assert.match(idxPhp, /exportStockMarketBackupServer\(\$pdo\)/);
    assert.match(idxPhp, /restoreStockMarketBackupServer\(\$pdo/);
    assert.match(idxPhp, /purgeAllStockMarketServer\(\$pdo\)/);
    assert.match(idxPhp, /purgeTestStockMarketServer\(\$pdo\)/);
    assert.match(idxPhp, /handleDeletedCompanyInStockMarketServer\(\$pdo/);
    assert.match(idxPhp, /array_key_exists\('stockMarket', \$currCfg\)/);
    assert.match(idxPhp, /normalizeStockMarketConfigServer/);

    // deploy-cdmon y audit-integrity
    const deploy = fs.readFileSync('tools/deploy-cdmon.mjs', 'utf8');
    assert.match(deploy, /'api\/stock_market\.php'/);

    // Regresiones Cross-Block Finales (A+B+C+D)
    assert.match(gamPhp, /'rawIgeExact'\s*=>\s*round\(\$rawIgePrivate,\s*4\)/);
    assert.match(stockPhp, /\$duelsNorm\['scopes'\]\[\$scope\]\['windows'\]/);
    assert.match(stockPhp, /\$grp\['memberIds'\]/);
    assert.match(stockPhp, /function resolveStockSessionPhaseServer\(/);
    assert.match(stockPhp, /getCurrentPhaseServer\(\$state,\s*\$atMs\)/);
    assert.match(stockPhp, /function evaluateStockIpoMedalsIfNeededServer\(/);
    assert.match(stockPhp, /finalizeStateMapsForJsonServer\(\$stateForJson\)/);
    assert.match(stockPhp, /finalizeEmptyMapObjectsForJsonServer\(\$coForJson\)/);
    assert.match(stockPhp, /MAX\(COALESCE\(\(SELECT version FROM company_state/);
    assert.match(stockPhp, /if \(\$applyLiveFundamentals\)/);
    assert.match(stockPhp, /\$storedIgeCore = \(\$applyLiveFundamentals \|\| !\$prevEntry\)/);
    assert.match(stockPhp, /\$cancelByOwnerStmt/);
    assert.match(stockPhp, /\$delOwnerPfStmt/);
    assert.match(stockPhp, /'executedOrders'\s*=>\s*count\(\$pendingOrders\)/);
});
