import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT_DIR = path.resolve(__dirname, '../..');

function readUtf8(rel) {
    return fs.readFileSync(path.join(ROOT_DIR, rel), 'utf8');
}

function extractBlock(src, marker, len = 12000) {
    const idx = src.indexOf(marker);
    assert.ok(idx !== -1, `No se encontró el bloque: ${marker}`);
    return src.slice(idx, idx + len);
}

function hasPhpBinary() {
    try {
        execFileSync('php', ['-v'], { stdio: 'ignore' });
        return true;
    } catch {
        return false;
    }
}

test('SEC-05: applyAutoLateSanctionToCompanyServer recalcula el saldo con recalculateCompanyBalanceServer (sin partir de 0.0)', () => {
    const php = readUtf8('api/index.php');
    const fnBlock = extractBlock(php, 'function applyAutoLateSanctionToCompanyServer(', 4000);
    assert.ok(!fnBlock.includes('$runningBal = 0.0;'), 'No debe sumar desde $runningBal = 0.0');
    assert.ok(fnBlock.includes('recalculateCompanyBalanceServer($co)'), 'Debe recalcular el saldo con recalculateCompanyBalanceServer($co)');
    assert.ok(fnBlock.includes("$co['ledger'][0]['final'] = $newBal;"), 'Debe fijar final en el nuevo asiento del ledger');

    if (hasPhpBinary()) {
        // Extrae las dos funciones reales y ejecuta un caso contable real en PHP: 2400 - 100 - 50 = 2250.0
        const recalcStart = php.indexOf('function recalculateCompanyBalanceServer(');
        const recalcEnd = php.indexOf('\nfunction ', recalcStart + 10);
        const sancStart = php.indexOf('function applyAutoLateSanctionToCompanyServer(');
        const sancEnd = php.indexOf('\nfunction ', sancStart + 10);
        assert.ok(recalcStart !== -1 && recalcEnd !== -1 && sancStart !== -1 && sancEnd !== -1);

        const snippet = [
            'declare(strict_types=1);',
            'date_default_timezone_set("Europe/Madrid");',
            'function pushCompanyNotificationServer(array &$co, ...$args): void {}',
            php.slice(recalcStart, recalcEnd),
            php.slice(sancStart, sancEnd),
            '$co = ["initialBalance" => 2400.0, "ledger" => [["id" => "TX-BUY-1", "tx_id" => "TX-BUY-1", "delta" => -100.0]], "sanctions" => [], "notifications" => []];',
            '$cand = ["sancId" => "AUTO-LATE-DOC4", "docKey" => "budgetInitial", "docLabel" => "Presupuesto Inicial", "subject" => "ECO", "amount" => -100.0, "tier" => "Moderada", "mode" => "DELIVERED_LATE", "delayLabel" => "2 d"];',
            '$res = applyAutoLateSanctionToCompanyServer($co, $cand, 1700000000000, false);',
            'echo json_encode(["bal" => $co["balance"], "firstFinal" => $co["ledger"][0]["final"], "applied" => $res]);'
        ].join('\n');
        const out = execFileSync('php', ['-r', snippet], { encoding: 'utf8' });
        const parsed = JSON.parse(out);
        assert.equal(parsed.applied, true);
        assert.equal(parsed.bal, 2200);
        assert.equal(parsed.firstFinal, 2200);
    }
});

test('SEC-05: autoSettleEligibleContractsServer recibe siempre callable(array): float en maybeAutoEscalateDeliverablesServer y POST /api/state docente', () => {
    const php = readUtf8('api/index.php');

    const autoEscBlock = extractBlock(php, 'function maybeAutoEscalateDeliverablesServer(', 14000);
    assert.ok(autoEscBlock.includes('$coTargetAuto = &$freshState[\'companies\'][$cIdChanged];'), 'maybeAutoEscalateDeliverablesServer debe enlazar la empresa por referencia');
    assert.ok(autoEscBlock.includes('$tmpCoAuto[\'ledger\'] = $ledgerArr;'), 'El callback $calcBalAuto debe envolver $ledgerArr en $tmpCoAuto[\'ledger\']');
    assert.ok(!autoEscBlock.includes('return recalculateCompanyBalanceServer($comp);'), 'No debe pasar $ledgerArr directamente a recalculateCompanyBalanceServer');

    const docBlock = extractBlock(php, "if (!\$isCoord && in_array(\$teacherRoleState, ['FYQ', 'LYE', 'LEN', 'ECO', 'MAT', 'ING'], true))", 1200);
    assert.ok(docBlock.includes('$calcBalDoc = function (array $ledgerArr) use (&$co): float'), 'POST /api/state docente debe pasar un callable válido');
    assert.ok(docBlock.includes('autoSettleEligibleContractsServer($co, (string)$cid, $payload, $ctrCfgDoc, $nowDocMs, $calcBalDoc);'));
    assert.ok(!docBlock.includes('recalculateCompanyBalanceServer($co));'), 'No debe pasar un float al parámetro callable $calcBalance');

    if (hasPhpBinary()) {
        const recalcStart = php.indexOf('function recalculateCompanyBalanceServer(');
        const recalcEnd = php.indexOf('\nfunction ', recalcStart + 10);
        const snippet = [
            'declare(strict_types=1);',
            php.slice(recalcStart, recalcEnd),
            '$co = ["initialBalance" => 2400.0, "ledger" => [["id" => "TX-1", "delta" => -300.0]]];',
            '$calcBal = function (array $ledgerArr) use (&$co): float { $tmp = $co; $tmp["ledger"] = $ledgerArr; return recalculateCompanyBalanceServer($tmp); };',
            '$newLedger = array_merge([["id" => "TX-2", "delta" => 500.0]], $co["ledger"]);',
            'echo json_encode(["bal" => $calcBal($newLedger)]);'
        ].join('\n');
        const out = execFileSync('php', ['-r', snippet], { encoding: 'utf8' });
        assert.equal(JSON.parse(out).bal, 2600);
    }
});

test('SEC-02: aislamiento estricto TEST vs A-F en b2bMarket (GET /api/state) y acciones B2B', () => {
    const php = readUtf8('api/index.php');

    const getB2bBlock = extractBlock(php, "if (isset(\$sanitized['b2bMarket']) && is_array(\$sanitized['b2bMarket']))", 2000);
    assert.ok(getB2bBlock.includes('$viewerIsTestB2b ='), 'GET /api/state debe calcular ámbito TEST del lector');
    assert.ok(getB2bBlock.includes('if ($sellerIsTestB2b !== $viewerIsTestB2b) continue;'), 'GET /api/state debe ocultar ofertas B2B de otro ámbito');

    const claimBlock = extractBlock(php, "if (\$action === 'CLAIM_B2B_OFFER')", 7500);
    assert.ok(claimBlock.includes("CROSS_SCOPE_B2B_FORBIDDEN"), 'CLAIM_B2B_OFFER debe bloquear cruces TEST <-> A-F');
    assert.ok(claimBlock.includes('isTestCompanyArr($buyerCo, $buyerCoId) !== isTestCompanyArr($sellerCoScope, $sellerCoId)'));

    const reqBlock = extractBlock(php, "} elseif (\$action === 'REQUEST_B2B_PURCHASE') {", 5000);
    assert.ok(reqBlock.includes("CROSS_SCOPE_B2B_FORBIDDEN"), 'REQUEST_B2B_PURCHASE debe bloquear cruces TEST <-> A-F');
    assert.ok(reqBlock.includes('isTestCompanyArr($buyerCo, $buyerCoId) !== isTestCompanyArr($sellerCoScope, $sellerCoId)'));

    const customsBlock = extractBlock(php, "} elseif (\$action === 'RESOLVE_B2B_CUSTOMS') {", 4000);
    assert.ok(customsBlock.includes("CROSS_SCOPE_B2B_FORBIDDEN"), 'RESOLVE_B2B_CUSTOMS debe bloquear la aprobación de cruces TEST <-> A-F');
    assert.ok(customsBlock.includes('isTestCompanyArr($buyerCo, $buyerCoId) !== isTestCompanyArr($sellerCo, $sellerCoId)'));
});

test('SEC-01: blindaje Zero-Text, whitelist y RBAC en POST /api/state para alumnado', () => {
    const php = readUtf8('api/index.php');

    // 1. suggestionsToAlex 100% solo lectura para alumnado en POST /api/state
    const suggBlock = extractBlock(php, '// Proteger buzón global de consultas: 100% solo lectura para alumnado en POST /api/state', 1200);
    assert.ok(!suggBlock.includes('$mergedSuggs[$isId] = $is;'), 'Alumnado no debe insertar sugerencias por POST /api/state');
    assert.ok(!suggBlock.includes('$incSuggs'), 'No debe leer $incSuggs en el bloque de alumnado');

    // 2. Whitelist estricta en $incCo (parte siempre de $otherCo)
    const whiteBlock = extractBlock(php, '// Whitelist estricta para alumnado en POST /api/state', 1800);
    assert.ok(whiteBlock.includes('$payload[\'companies\'][$studentCoId] = $otherCo;'), 'Debe partir siempre del estado autoritativo de servidor $otherCo');
    assert.ok(whiteBlock.includes("['crisisAlerts', 'flightTests', 'deletedFlightTestIds', 'specialItemRequests', 'meetingMinutes', 'votingMotions', 'notifications']"), 'Solo las 7 claves validadas deben copiarse desde $incStudentCo');
    assert.ok(!whiteBlock.includes('$payload[\'companies\'][$studentCoId] = $incStudentCo;'), 'No debe copiar el objeto cliente completo');

    // 3. auxRoleRequest y brandApproval 100% solo lectura en POST /api/state
    const stuStateBlock = extractBlock(php, '// Whitelist estricta para alumnado en POST /api/state', 55000);
    assert.ok(stuStateBlock.includes('auxRoleRequest y brandApproval son 100% solo lectura para alumnos en POST /api/state'));
    assert.ok(stuStateBlock.includes('// Proteger nameChangeRequest y brandApproval (100% autoritativos de servidor; mutación vía /action)'));
    assert.ok(!stuStateBlock.includes("$incCo['auxRoleRequest']['status'] = $incAuxReqSt;"), 'No debe mutar auxRoleRequest por POST /api/state');

    // 4. meetingMinutes valida session y topic contra listas cerradas + whitelist
    const mmBlock = extractBlock(php, '// Proteger meetingMinutes: whitelist estricta', 6000);
    assert.ok(mmBlock.includes('$allowedMeetingSessionsServer'));
    assert.ok(mmBlock.includes('$allowedMeetingTopicsServer'));
    assert.ok(mmBlock.includes('isValidDriveUrlServer($mmUrl)'));
    assert.ok(mmBlock.includes('if (!in_array($mmSession, $allowedMeetingSessionsServer, true)) continue;'));
    assert.ok(mmBlock.includes("'NOTIF-SRV-MIN-'"), 'Debe generar notificación canónica de nueva acta en servidor');

    // 5. notifications no acepta inserciones nuevas del cliente alumno
    const notifBlock = extractBlock(php, '// Prohibido que un alumno cree notificaciones nuevas arbitrarias', 1200);
    assert.ok(!notifBlock.includes('$ntfMap[$nid] = $in;'), 'No debe insertar notificaciones arbitrarias desde POST /api/state');
    assert.ok(notifBlock.includes('$srvGenMap + $ntfMap'), 'Debe anteponer las notificaciones generadas por servidor');
    assert.ok(stuStateBlock.includes("'NOTIF-SRV-SPNEW-'"), 'Debe generar notificación de nueva solicitud I+D en servidor');
    assert.ok(stuStateBlock.includes("'NOTIF-SRV-MOTNEW-'"), 'Debe generar notificación de nueva moción en servidor');
    assert.ok(stuStateBlock.includes("'NOTIF-SRV-MOTEND-'"), 'Debe generar notificación de cierre de moción en servidor');
});
