// tests/integration/duels-lifecycle.test.mjs
// Verificación estructural y de contratos backend del motor de Duelos Generales (api/gamification.php + api/index.php).

import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { ROOT_DIR } from '../helpers/marsket-vm.mjs';

const readText = (rel) => fs.readFileSync(path.join(ROOT_DIR, rel), 'utf8');

test('Backend Duelos: catálogo, guarda $reconcileDuels y funciones puras en api/gamification.php', () => {
    const php = readText('api/gamification.php');

    assert.match(php, /IMPLEMENTED_FEATURES_SERVER\s*=\s*\[[^\]]*'duels'/);
    assert.match(php, /'EXC_06'\s*=>\s*\[[^\]]*'Corona de los Duelos'[^\]]*'stealable'\s*=>\s*true[^\]]*'requiresFeature'\s*=>\s*'duels'/);
    assert.match(php, /'EXC_07'\s*=>\s*\[[^\]]*'Trono de División 1'[^\]]*'stealable'\s*=>\s*true[^\]]*'requiresFeature'\s*=>\s*'duels'/);
    assert.match(php, /function\s+reconcileExclusiveMedalsServer\([^)]*bool\s+\$reconcileDuels\s*=\s*false,\s*array\s+\$cardMetrics\s*=\s*\[\]\)/);
    assert.match(php, /if\s*\(\$reconcileDuels\)\s*\{/);

    for (const fn of [
        'computeDuelGroupsInitialServer',
        'computeNextDuelGroupsFromSettledServer',
        'captureDuelSnapshotForCompanyServer',
        'computeDuelWindowLiveScoresServer',
        'reconcileDuelExclusiveMedalsServer',
        'settleDuelWindowServer',
        'sanitizeDuelsForClientServer'
    ]) {
        assert.ok(php.includes(`function ${fn}(`), `Falta ${fn} en api/gamification.php`);
    }

    // Blindajes clave de negocio y privacidad
    assert.ok(php.includes("'minB2bPriceEurV' => 10.0"));
    assert.ok(php.includes('DUEL_PRIZE_'));
    assert.ok(php.includes('DUEL_STOCK_'));
    assert.ok(php.includes('AEE_INDEX_VIRTUAL'));
    assert.ok(php.includes("unset(\$copy['sanctionsCount'], \$copy['bonusBreakdown'], \$copy['igePublic']);"));
    assert.ok(php.includes("unset(\$copy['prizeEurV'], \$copy['stockDeltaPct'], \$copy['stockBridgeKey'], \$copy['deltaIgeCause'], \$copy['tieBreakLabel']);"));
});

test('Backend Duelos: paridad de claves de entregables Fase III y IV entre JS y PHP', () => {
    const jsCfg = readText('js/config.js');
    const phpGam = readText('api/gamification.php');
    for (const k of ['hoja_taller_fyq', 'flightDiary_f3', 'brandIdentity_apr', 'businessModelDoc', 'lenReportage', 'balanceSheet', 'technicalReport', 'businessModelCanvas', 'decisionDiary_apr', 'investorDossier', 'lenNews', 'incomeStatement']) {
        assert.ok(jsCfg.includes(`'${k}'`), `Falta clave ${k} en js/config.js`);
        assert.ok(phpGam.includes(`'${k}'`), `Falta clave ${k} en api/gamification.php`);
    }
});

test('Backend Duelos: LWW anti-resurrección EXC_02/06/07, endpoint POST /api/admin/duels y reset TEST', () => {
    const api = readText('api/index.php');

    assert.ok(api.includes("['EXC_02', 'EXC_06', 'EXC_07']"));
    assert.ok(api.includes("(string)(\$rhRow['code'] ?? '') === \$excCode"));
    assert.ok(api.includes("if (\$endpoint === 'admin/duels')"));
    assert.ok(api.includes('UPDATE_DUEL_CONFIG'));
    assert.ok(api.includes('OPEN_DUEL_WINDOW'));
    assert.ok(api.includes('EXTEND_DUEL_WINDOW'));
    assert.ok(api.includes('CLOSE_DUEL_WINDOW'));
    assert.ok(api.includes('RESET_TEST_DUELS'));
    assert.ok(api.includes('DUEL_PRIZE_duel_test_'));
    assert.ok(api.includes('sanitizeDuelsForClientServer'));
    assert.ok(api.includes("reconcileExclusiveMedalsServer(\$currentState, true, \$now, getMadridDateTime(\$now)->format('c'), \$curPh, true, \$cardMetricsReset)"));
    assert.ok(api.includes("'duelWins', 'achievements', 'medalsCount'"));
    assert.ok(api.includes("\$srvDwUpd = (int)(\$currCfg['duelWindowsUpdatedAt'] ?? 0);"));
    assert.ok(api.includes("unset(\$dwTestRef['results'][\$targetCid]);"));
    assert.match(api, /reconcileCompanyFromStateToCompanyState\(\s*\$currentState\['companies'\]\[\$csCid\],\s*\$csCo,\s*\$dismIds,\s*\$recHist,\s*\$csCid,\s*true,\s*\$currentState\s*\)/);

    // Regresiones Global Pre-Push Review (v2.1.50)
    const phpGam = readText('api/gamification.php');
    assert.ok(phpGam.includes("'delta' => \$prize"));
    assert.ok(phpGam.includes("'dept' => 'FINANZAS'"));
    assert.ok(phpGam.includes("'concept' => 'Prima AEE · '"));
    assert.ok(phpGam.includes("'leagueSubTab' => 'duels'"));
    assert.ok(phpGam.includes("DELIVERABLE_TO_RUBRIC_MAP"));
    assert.ok(!phpGam.includes("empty(\$dv['isLate'])"));
    assert.ok(!phpGam.includes("empty(\$dv['graded'])"));
    assert.ok(phpGam.includes("firstDeliveredAt"));
    assert.ok(phpGam.includes("parseMadridDeadlineMsServer"));
    assert.ok(phpGam.includes("'virtualStats'"));
    assert.ok(phpGam.includes("'holders'"));

    assert.ok(api.includes("function finalizeStateMapsForJsonServer("));
    assert.ok(api.includes("finalizeStateMapsForJsonServer(\$currentState);"));
    assert.ok(api.includes("\$tCo['deletedLedgerTxIds']"));
    assert.ok(api.includes("\$tCo['balance'] = recalculateCompanyBalanceServer(\$tCo);"));
    assert.ok(api.includes("'CEO_DELIVER_TO_TEACHER'"));
    assert.ok(api.includes("if (!\$isRestoreBackup) {\n                \$payload['duels'] = normalizeDuelsStateServer(\$currentState['duels'] ?? []);") || api.includes("\$payload['duels'] = normalizeDuelsStateServer(\$currentState['duels'] ?? []);"));
    assert.ok(api.includes("else unset(\$incCfg['duelWindows']);"));
    assert.ok(api.includes("if (!\$clientResetNewer) {\n                            \$co['duelWins'] = max(0, (int)(\$sCo['duelWins'] ?? 0));") || api.includes("\$co['duelWins'] = max(0, (int)(\$sCo['duelWins'] ?? 0));"));
});
