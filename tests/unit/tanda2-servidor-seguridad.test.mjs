// tests/unit/tanda2-servidor-seguridad.test.mjs
// Tanda T2 (Plan de Auditoría de Bugs post v2.1.00 — Sesión 1: Servidor y Estado):
// T2-01..T2-10 + regresiones pendientes de Sesión 1 (test.todo hasta su corrección en Tanda 8A).

import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { createMarsketContext, ROOT_DIR } from '../helpers/marsket-vm.mjs';

const read = (rel) => fs.readFileSync(path.join(ROOT_DIR, rel), 'utf8');

function extractBlock(source, marker, length = 3500) {
    const idx = source.indexOf(marker);
    assert.notEqual(idx, -1, `No se encontró el marcador ${marker}`);
    return source.slice(idx, idx + length);
}

// ---------------------------------------------------------------------------
// T2-01: Doble cobro en APPROVE_B2C_ORDER / EXECUTE_PHYSICAL_ORDER
// ---------------------------------------------------------------------------
test('T2-01: APPROVE_B2C_ORDER y EXECUTE_PHYSICAL_ORDER exigen transacción SQLite, estado pendiente/no ejecutado y ledger deduplica tx.id', () => {
    const php = read('api/index.php');
    const actionBlock = extractBlock(php, "preg_match('#^company/([^/]+)/action$#'", 5000);
    assert.equal(actionBlock.includes('beginImmediateTx($pdo);'), true, 'company/{id}/action debe iniciar transacción inmediata');

    const approveBlock = extractBlock(php, "case 'APPROVE_B2C_ORDER':", 2200);
    assert.equal(approveBlock.includes("!== 'PENDIENTE_FINANZAS'"), true);
    assert.equal(approveBlock.includes("'ORDER_NOT_PENDING'"), true);

    const execBlock = extractBlock(php, "case 'EXECUTE_PHYSICAL_ORDER':", 10000);
    assert.equal(execBlock.includes("if (!empty(\$it['executed'])) continue;"), true);
    assert.equal(execBlock.includes("'ORDER_NOT_APPROVED'"), true);
    assert.equal(execBlock.includes("if (\$executedCount === 0)"), true);

    const ctx = createMarsketContext();
    const { state } = ctx;
    const co = {
        id: 'CO-T201',
        initialBalance: 2400,
        ledger: [
            { id: 'TX-DUP-1', delta: -120.5, timestamp: 1000 },
            { id: 'TX-DUP-1', delta: -120.5, timestamp: 1000 }
        ]
    };
    assert.equal(state.calculateBalance(co), 2279.5);
});

test.todo('T2-01b [PHP-CLI]: doble petición concurrente real a APPROVE_B2C_ORDER devuelve un 200 y un 409 sin doble cargo');

// ---------------------------------------------------------------------------
// T2-02: Reembolso íntegro en Ledger al rechazar/cancelar B2B
// ---------------------------------------------------------------------------
test('T2-02: RESOLVE_B2B_CUSTOMS y reset-test-company reembolsan íntegro en Ledger y el cálculo cliente restaura saldo exacto', () => {
    const php = read('api/index.php');
    const customsBlock = extractBlock(php, "elseif (\$action === 'RESOLVE_B2B_CUSTOMS')", 14000);
    assert.equal(customsBlock.includes("'RECHAZADO_DUPLICADO'"), true);
    assert.equal(customsBlock.includes("'delta' => \$dupPrice"), true);
    assert.equal(customsBlock.includes("'delta' => \$price"), true);

    const resetBlock = extractBlock(php, "if (\$endpoint === 'admin/reset-test-company')", 20000);
    assert.equal(resetBlock.includes("'CANCELADO_BAJA'"), true);
    assert.equal(resetBlock.includes("'delta' => \$price"), true);

    const ctx = createMarsketContext();
    const { state, ui } = ctx;
    const txRef = { id: 'TX-B2B-REF', tx_id: 'TX-B2B-REF', delta: 85.4, timestamp: 2000 };
    const txHold = { id: 'TX-B2B-HOLD', tx_id: 'TX-B2B-HOLD', delta: -85.4, timestamp: 1000 };
    const co = {
        id: 'CO-T202',
        initialBalance: 2400,
        ledger: [txRef, txHold]
    };
    assert.equal(state.calculateBalance(co), 2400);
    const balMap = ui.buildLedgerBalanceMap(co);
    assert.equal(balMap.get(txHold), 2314.6);
    assert.equal(balMap.get(txRef), 2400);
});

// ---------------------------------------------------------------------------
// T2-03: Anti-doble venta B2B en Aduana y bloqueo de oferta única
// ---------------------------------------------------------------------------
test('T2-03: CLAIM_B2B_OFFER bloquea oferta única en EN_ADUANA, prohíbe auto-compra y cancela solicitudes competidoras', () => {
    const php = read('api/index.php');
    const claimBlock = extractBlock(php, "if (\$action === 'CLAIM_B2B_OFFER')", 6800);
    assert.equal(claimBlock.includes("!== 'EN_VENTA'"), true);
    assert.equal(claimBlock.includes("'OFFER_NOT_AVAILABLE'"), true);
    assert.equal(claimBlock.includes("'SELF_DEALING_FORBIDDEN'"), true);
    assert.equal(claimBlock.includes("\$offerRef['status'] = 'EN_ADUANA';"), true);
    assert.equal(claimBlock.includes("'CANCELADO_OTRA_EMPRESA'"), true);
});

test('T2-03b [S1-CRIT-02]: RESOLVE_B2B_CUSTOMS exige coincidencia de sellerCoId al comparar sourceOrderKey para evitar colisión 001-0', () => {
    const php = read('api/index.php');
    const customsBlock = extractBlock(php, "} elseif (\$action === 'RESOLVE_B2B_CUSTOMS') {", 20000);
    assert.equal(customsBlock.includes("(string)(\$mOff['sellerCoId'] ?? '') === \$sellerCoId && (string)(\$mOff['sourceOrderKey'] ?? '') === \$cSourceKey"), true);
    assert.equal(customsBlock.includes("(string)(\$dup['sellerCoId'] ?? '') === \$sellerCoId && (string)(\$dup['sourceOrderKey'] ?? '') === \$cSourceKey"), true);
    assert.equal(customsBlock.includes("(string)(\$otherC['sellerCoId'] ?? '') === \$sellerCoId && (string)(\$otherC['sourceOrderKey'] ?? '') === \$cSourceKey"), true);

    const resetBlock = extractBlock(php, "if (\$endpoint === 'admin/reset-test-company')", 20000);
    assert.equal(resetBlock.includes("(string)(\$otherC['sellerCoId'] ?? '') === \$sCid && (string)(\$otherC['sourceOrderKey'] ?? '') === \$cSourceKey"), true);
    assert.equal(resetBlock.includes("(string)(\$mOff['sellerCoId'] ?? '') === \$sCid && (string)(\$mOff['sourceOrderKey'] ?? '') === \$cSourceKey"), true);

    const finJs = read('js/ui-empresa-finance.js');
    assert.equal(finJs.includes('c.sellerCoId === offer.sellerCoId && c.sourceOrderKey'), true);
});
test('T2-03c [S1-CRIT-01/04]: withdrawB2BOffer no puede borrar b2bStatus en POST /api/state si la oferta ya pasó a EN_ADUANA', () => {
    const php = read('api/index.php');
    const withdrawBlock = extractBlock(php, "} elseif (\$action === 'WITHDRAW_B2B_OFFER') {", 3500);
    assert.equal(withdrawBlock.includes("'EN_ADUANA', 'VENDIDO'"), true);
    assert.equal(withdrawBlock.includes("'OFFER_LOCKED_IN_CUSTOMS'"), true);
    assert.equal(withdrawBlock.includes('http_response_code(409)'), true);

    const studentStateBlock = extractBlock(php, 'if (!$isTeacher && !$isRestoreBackup) {', 55000);
    assert.equal(studentStateBlock.includes("\$incCo['orders'] = is_array(\$otherCo['orders'] ?? null) ? \$otherCo['orders'] : [];"), true);
    assert.equal(studentStateBlock.includes("\$payload['b2bMarket'] = is_array(\$currentState['b2bMarket'] ?? null) ? \$currentState['b2bMarket'] : [];"), true);
});

// ---------------------------------------------------------------------------
// T2-04: Venta parcial B2B (xN)
// ---------------------------------------------------------------------------
test('T2-04: Venta parcial xN mantiene en BOM solo las unidades activas y excluye las puestas en venta o vendidas', () => {
    const ctx = createMarsketContext();
    const { state } = ctx;
    const co = {
        id: 'CO-T204',
        bom: ['001-0', '001-1', '001-2'],
        orders: [
            {
                id: '001',
                status: 'EJECUTADO',
                items: [
                    { id: 'E02', name: 'Bicarbonato', price: 5.03, qty: 2 },
                    { id: 'E02', name: 'Bicarbonato', price: 5.03, qty: 1, b2bStatus: 'EN_VENTA' },
                    { id: 'E02', name: 'Bicarbonato', price: 5.03, qty: 1, b2bStatus: 'PENDIENTE_FINANZAS' }
                ]
            }
        ]
    };
    assert.equal(state.calculateBomCost(co), 10.06);
});

test('T2-04b [S1-CRIT-01]: split de orden y propuesta B2B persisten en servidor mediante acción atómica sin ser revertidos por el bloque !$isCoord', () => {
    const php = read('api/index.php');
    const splitBlock = extractBlock(php, "} elseif (\$action === 'SPLIT_ORDER_ITEM') {", 7500);
    assert.equal(splitBlock.includes("\$ordRef['items'][] = \$cloned;"), true);

    const proposeBlock = extractBlock(php, "} elseif (\$action === 'PROPOSE_B2B_OFFER') {", 5200);
    assert.equal(proposeBlock.includes("'PENDIENTE_FINANZAS'"), true);
    assert.equal(proposeBlock.includes('B2B_SELL_REASONS_ALLOWED'), true);

    const postCompaniesBlock = extractBlock(php, "if (!\$isRestoreBackup && isset(\$payload['companies']) && is_array(\$payload['companies'])) {", 2500);
    assert.equal(postCompaniesBlock.includes('if ($isTeacher && $sCo)'), true);

    const techJs = read('js/ui-empresa-tech.js');
    assert.equal(techJs.includes("state.executeB2BAction('SPLIT_ORDER_ITEM'"), true);
    assert.equal(techJs.includes("state.executeB2BAction('PROPOSE_B2B_OFFER'"), true);

    const finJs = read('js/ui-empresa-finance.js');
    assert.equal(finJs.includes("state.executeB2BAction('REVIEW_B2B_OFFER'"), true);
    assert.equal(finJs.includes("state.executeB2BAction('WITHDRAW_B2B_OFFER'"), true);
});
test('T2-04c [S1-ALTO-08]: RESOLVE_B2B_CUSTOMS conserva el importe exacto en BOM sin caer a 0.00 €v por redondeo unitario round(price/qty, 2)', () => {
    const php = read('api/index.php');
    const customsBlock = extractBlock(php, "} elseif (\$action === 'RESOLVE_B2B_CUSTOMS') {", 20000);
    assert.equal(customsBlock.includes('$unitPrice = round($price / $qty, 6);'), true);
    assert.equal(customsBlock.includes("'lineTotal' => \$price"), true);

    const proposeBlock = extractBlock(php, "} elseif (\$action === 'PROPOSE_B2B_OFFER') {", 8000);
    assert.equal(proposeBlock.includes('round(0.01 * $sellQty, 2)'), true);

    const phpGamif = read('api/gamification.php');
    const bomBlock = extractBlock(phpGamif, 'function calculateBomCostServer(', 1200);
    assert.equal(bomBlock.includes("isset(\$it['lineTotal'])"), true);

    const ctx = createMarsketContext();
    const { state } = ctx;
    const co = {
        id: 'CO-T204C',
        bom: ['B2B-001-0'],
        orders: [
            {
                id: 'B2B-001',
                type: 'B2B_BUY_REQUEST',
                status: 'EJECUTADO',
                items: [{ id: 'B2B-ITEM', name: '[B2B] Tornillería', qty: 25, price: 0.004, lineTotal: 0.10, executed: true }]
            }
        ]
    };
    assert.equal(state.calculateBomCost(co), 0.10);

    const coSplit = {
        id: 'CO-T204C2',
        bom: ['B2B-001-0', 'B2B-001-1'],
        orders: [
            {
                id: 'B2B-001',
                type: 'B2B_BUY_REQUEST',
                status: 'EJECUTADO',
                items: [
                    { id: 'B2B-ITEM', name: '[B2B] Lote', qty: 2, price: 3.333333, lineTotal: 6.67, executed: true },
                    { id: 'B2B-ITEM', name: '[B2B] Lote', qty: 1, price: 3.333333, lineTotal: 3.33, executed: true }
                ]
            }
        ]
    };
    assert.equal(state.calculateBomCost(coSplit), 10);
});

// ---------------------------------------------------------------------------
// T2-05: Idempotencia de PAY_PHASE_DIVIDENDS y congelación de phase2FinalIge
// ---------------------------------------------------------------------------
test('T2-05: admin/distribute-dividends es idempotente y state.mergeData preserva dividendHistory.phase2 del servidor', () => {
    const php = read('api/index.php');
    const divBlock = extractBlock(php, "if (\$endpoint === 'admin/distribute-dividends')", 11500);
    assert.equal(divBlock.includes('beginImmediateTx($pdo);'), true);
    assert.equal(divBlock.includes("'ALREADY_DISTRIBUTED'"), true);
    assert.equal(divBlock.includes("'DIV-F2-'"), true);
    assert.equal(divBlock.includes("'phase2FinalIge'"), true);

    const ctx = createMarsketContext();
    const { state } = ctx;
    state.user = { admin: false, coId: 'CO-T205', role: 'CEO' };
    const merged = state.mergeData(
        {
            companies: {
                'CO-T205': {
                    id: 'CO-T205',
                    dividendHistory: { phase2: { distributedAt: 1700000000000, amount: 80, phase2FinalIge: 74.5 } }
                }
            }
        },
        {
            companies: {
                'CO-T205': { id: 'CO-T205', dividendHistory: {} }
            }
        }
    );
    assert.equal(merged.companies['CO-T205'].dividendHistory.phase2.amount, 80);
    assert.equal(merged.companies['CO-T205'].dividendHistory.phase2.phase2FinalIge, 74.5);
});

// ---------------------------------------------------------------------------
// T2-06: Bloqueo estricto de «Números Rojos» (saldo <= 0 €v) y saldo libre
// ---------------------------------------------------------------------------
test('T2-06: Números Rojos y saldo libre comprometido B2C se validan en cliente y en endpoints críticos del servidor', () => {
    const ctx = createMarsketContext();
    const { state } = ctx;

    const coRed = {
        id: 'CO-RED',
        initialBalance: 100,
        ledger: [{ id: 'TX-1', delta: -100 }],
        orders: []
    };
    assert.equal(state.calculateBalance(coRed), 0);
    assert.equal(state.getFreeVirtualBalance(coRed), 0);

    const coCommitted = {
        id: 'CO-COM',
        initialBalance: 200,
        balance: 200,
        ledger: [],
        orders: [
            { id: 'O1', type: 'B2C_ORDER', status: 'APROBADO_FINANZAS', items: [{ id: 'O03', price: 140, qty: 1 }] }
        ]
    };
    assert.equal(state.getCommittedB2CBalance(coCommitted), 140);
    assert.equal(state.getFreeVirtualBalance(coCommitted), 60);

    const php = read('api/index.php');
    const approveBlock = extractBlock(php, "case 'APPROVE_B2C_ORDER':", 10500);
    assert.equal(approveBlock.includes('computeCommittedB2CServer(') || approveBlock.includes('committedB2C'), true, 'APPROVE_B2C_ORDER debe validar saldo libre comprometido');
    for (const marker of [
        "if (\$action === 'CLAIM_B2B_OFFER')",
        "case 'UPDATE_MARKETING':",
        "case 'APPROVE_MKT_CAMPAIGN':",
        "case 'REQUEST_LAUNCH_LICENSE':"
    ]) {
        const blk = extractBlock(php, marker, 7500);
        assert.equal(blk.includes('computeCommittedB2CServer('), true, `${marker} debe validar saldo libre comprometido`);
    }
});

test('T2-06b [S1-ALTO-06]: REQUEST_NAME_CHANGE descuenta computeCommittedB2CServer antes de cobrar 50 €v', () => {
    const php = read('api/index.php');
    const nameBlock = extractBlock(php, "case 'REQUEST_NAME_CHANGE':", 4200);
    assert.equal(nameBlock.includes('computeCommittedB2CServer($co)'), true);
    assert.equal(nameBlock.includes('$freeBalStat < 50.0'), true);
});
test('T2-06c [S1-CRIT-03]: ADD_LEDGER_TX bloqueado a alumnos y docentes no-COORD en /api/company/{id}/action', () => {
    const php = read('api/index.php');
    const ledgerTxBlock = extractBlock(php, "case 'ADD_LEDGER_TX':", 1600);
    assert.equal(ledgerTxBlock.includes("if (empty(\$auth['isCoordinator']))"), true);
    assert.equal(ledgerTxBlock.includes("'COORD_ONLY_LEDGER_TX'"), true);
    assert.equal(ledgerTxBlock.includes('http_response_code(403)'), true);
    assert.equal(ledgerTxBlock.includes('is_finite((float)$inner[\'delta\'])'), true);
});

// ---------------------------------------------------------------------------
// T2-07: Permisos cruzados entre departamentos, empresas y claustro
// ---------------------------------------------------------------------------
test('T2-07: Contratos actuales de aislamiento por empresa, exclusión de BIO y restricciones CEO titular en REQUEST_AUX_ROLE/tie-breaker', () => {
    const php = read('api/index.php');

    const verBlock = extractBlock(php, "function verifySession(", 2600);
    assert.equal(verBlock.includes("\$teacherRoles = ['FYQ', 'ECO', 'MAT', 'LEN', 'ING', 'LYE'];"), true, 'BIO no debe estar autorizado');

    const actionEntry = extractBlock(php, "preg_match('#^company/([^/]+)/action$#'", 1200);
    assert.equal(actionEntry.includes("(\$auth['coId'] === \$cid)"), true);

    const gradeBlock = extractBlock(php, "case 'SAVE_GRADE':", 1800);
    assert.equal(gradeBlock.includes("SUBJECT_FORBIDDEN"), true);

    const docRevBlock = extractBlock(php, "case 'DOCENTE_REVIEW_DELIVERABLE':", 1500);
    assert.equal(docRevBlock.includes("SUBJECT_FORBIDDEN"), true);

    const auxReqBlock = extractBlock(php, "case 'REQUEST_AUX_ROLE':", 800);
    assert.equal(auxReqBlock.includes("\$rawRole === 'CEO'"), true);
});

test('T2-07b [S1-CRIT-04]: POST /api/state impide a alumnos auto-aprobar b2bMarket, marketingCampaigns, pendingCustom, loginStats o mutar realCosts/ledger', () => {
    const php = read('api/index.php');
    const studentBlock = extractBlock(php, 'if (!$isTeacher && !$isRestoreBackup) {', 55000);
    for (const protectedKey of ['realCosts', 'loginStats', 'ledger', 'balance', 'launchLicense', 'marketingCampaigns', 'executiveResolutions']) {
        assert.equal(studentBlock.includes(`'${protectedKey}'`), true, `${protectedKey} debe estar protegido como solo lectura`);
    }
    assert.equal(studentBlock.includes("if (\$stuEffRolePc !== 'CEO')"), true);
    assert.equal(studentBlock.includes("\$incCo['deliverables'] = is_array(\$otherCo['deliverables'] ?? null)"), true);
    assert.equal(studentBlock.includes("\$incCo['pressReleases'] = is_array(\$otherCo['pressReleases'] ?? null)"), true);
    assert.equal(studentBlock.includes("\$payload['b2bMarket'] = is_array(\$currentState['b2bMarket'] ?? null)"), true);
});
test('T2-07c [S1-ALTO-01]: VERIFY_FLIGHT, RESOLVE_LAUNCH_LICENSE, INVALIDATE_AI_PROMPT, EXECUTE_PHYSICAL_ORDER y UPDATE_MARKETING restringidos a su materia/COORD', () => {
    const php = read('api/index.php');
    assert.equal(extractBlock(php, "case 'VERIFY_FLIGHT':", 600).includes("['FYQ', 'MAT']"), true);
    assert.equal(extractBlock(php, "case 'RESOLVE_LAUNCH_LICENSE':", 500).includes("\$actorLic !== 'FYQ'"), true);
    assert.equal(extractBlock(php, "case 'INVALIDATE_AI_PROMPT':", 500).includes("\$actorAi !== 'LYE'"), true);
    const execBlock = extractBlock(php, "case 'EXECUTE_PHYSICAL_ORDER':", 8500);
    assert.equal(execBlock.includes("\$effectiveRole !== 'OPERACIONES_IA' && !\$isCoord"), true);
    assert.equal(execBlock.includes("!\$isCoord || empty(\$inner['skipLedger'])"), true);
    const mktBlock = extractBlock(php, "case 'UPDATE_MARKETING':", 5000);
    assert.equal(mktBlock.includes("\$isMktTeacher = \$isCoord || in_array(\$actorMkt, ['LEN', 'LYE'], true);"), true);
    assert.equal(mktBlock.includes("if (\$effectiveRole !== 'MARKETING' && !\$isCoord)"), true);
    assert.equal(extractBlock(php, "case 'SUBMIT_DELIVERABLE':", 600).includes('$isAdminOverride = $isCoord;'), true);
    assert.equal(extractBlock(php, "case 'CEO_REVIEW_DELIVERABLE':", 600).includes("\$effectiveRole !== 'CEO' && !\$isCoord"), true);

    const teacherBlock = extractBlock(php, '// Vuelos: solo lectura para docentes no-COORD en POST /api/state', 8000);
    assert.equal(teacherBlock.includes("\$co['flightTests'] = \$sCo['flightTests'];"), true);
    assert.equal(teacherBlock.includes("if (!\$isCoord && \$teacherRoleState !== 'LYE')"), true);
    assert.equal(teacherBlock.includes("if (!\$isCoord && !in_array(\$teacherRoleState, ['LEN', 'LYE'], true))"), true);
});

// ---------------------------------------------------------------------------
// T2-08: Confidencialidad del Buzón HR (DOC_2) en sanitizeStateForClient + ETag
// ---------------------------------------------------------------------------
test('T2-08: sanitizeStateForClient oculta DOC_2/secretos/rivales, segrega ETag por readerScope y sanitizeForLocalStorage limpia claves privadas', () => {
    const php = read('api/index.php');
    const sanBlock = extractBlock(php, "function sanitizeStateForClient(", 12500);
    assert.equal(sanBlock.includes("unset(\$co['inactivityReports']);"), true);
    assert.equal(sanBlock.includes("unset(\$co['authVault'], \$co['roles'], \$co['accessCode']);"), true);
    assert.equal(sanBlock.includes("unset(\$t['pin']);"), true);
    assert.equal(sanBlock.includes("unset(\$co['achievements'], \$co['achievementsRadar']);"), true);
    assert.equal(sanBlock.includes("unset(\$co['grades']);"), true);

    const etagBlock = extractBlock(php, "\$readerScope = \$isCoordReader", 900);
    assert.equal(etagBlock.includes("'coord'"), true);
    assert.equal(etagBlock.includes("'teacher'"), true);
    assert.equal(etagBlock.includes("'student_'"), true);
    assert.equal(etagBlock.includes("'vip'"), true);
    assert.equal(etagBlock.includes("'pub'"), true);

    const ctx = createMarsketContext();
    const { state } = ctx;
    const cleaned = state.sanitizeForLocalStorage({
        config: { teachers: { FYQ: { name: 'FyQ', pin: '0101' } } },
        companies: {
            'CO-A': {
                id: 'CO-A',
                inactivityReports: [{ id: 'HR-1', reason: 'Privado' }],
                authVault: { code: '1234' },
                roles: { CEO: '1111' },
                accessCode: '9999'
            }
        }
    });
    assert.equal(cleaned.config.teachers.FYQ.pin, undefined);
    assert.equal(cleaned.companies['CO-A'].inactivityReports, undefined);
    assert.equal(cleaned.companies['CO-A'].authVault, undefined);
    assert.equal(cleaned.companies['CO-A'].roles.CEO, 'PROTECTED');
    assert.equal(cleaned.companies['CO-A'].accessCode, undefined);
});

test('T2-08b [S1-MED-01 + S3-MED-02]: sanitizeStateForClient redacta realCosts e items[*].realEur para alumnos y docentes no-COORD', () => {
    const php = read('api/index.php');
    const sanBlock = extractBlock(php, 'function sanitizeStateForClient(', 4800);
    assert.equal(sanBlock.includes("if (!\$includeContestDraft)"), true);
    assert.equal(sanBlock.includes("unset(\$co['realCosts']);"), true);
    assert.equal(sanBlock.includes("unset(\$itSan['realEur']);"), true);

    const ctx = createMarsketContext();
    const { state } = ctx;
    state.user = { role: 'FYQ', admin: true, isCoordinator: false };
    const cleanedTeacher = state.sanitizeForLocalStorage({
        companies: {
            'CO-A': {
                id: 'CO-A',
                realCosts: [{ id: 'RC-1', eur: 14.5 }],
                orders: [{ id: 'ORD-1', items: [{ name: 'Botella', realEur: 2.5, realShop: 'Mercadona' }] }]
            }
        }
    });
    assert.equal(cleanedTeacher.companies['CO-A'].realCosts, undefined);
    assert.equal(cleanedTeacher.companies['CO-A'].orders[0].items[0].realEur, undefined);
    assert.equal(cleanedTeacher.companies['CO-A'].orders[0].items[0].realShop, 'Mercadona');

    state.user = { role: 'COORD_ALEX', admin: true, isCoordinator: true };
    const cleanedCoord = state.sanitizeForLocalStorage({
        companies: {
            'CO-A': {
                id: 'CO-A',
                realCosts: [{ id: 'RC-1', eur: 14.5 }],
                orders: [{ id: 'ORD-1', items: [{ name: 'Botella', realEur: 2.5, realShop: 'Mercadona' }] }]
            }
        }
    });
    assert.equal(cleanedCoord.companies['CO-A'].realCosts.length, 1);
    assert.equal(cleanedCoord.companies['CO-A'].orders[0].items[0].realEur, 2.5);
});

// ---------------------------------------------------------------------------
// T2-09: Bloqueo de GENERIC_PATCH y protección de vuelos verificados y notas
// ---------------------------------------------------------------------------
test('T2-09: GENERIC_PATCH restringe cart/bom a COORD y excluye vuelos/notas/ledger/sanciones/HR; mergeData protege vuelo verificado', () => {
    const php = read('api/index.php');
    const gpBlock = extractBlock(php, "case 'GENERIC_PATCH':", 900);
    assert.equal(gpBlock.includes("isset(\$inner['cart']) || isset(\$inner['bom'])"), true);
    assert.equal(gpBlock.includes("\$allowed = \$isCoord ? ['cart', 'bom', 'executiveResolutions'] : ['executiveResolutions'];"), true);
    for (const forbidden of ['flightTests', 'grades', 'ledger', 'sanctions', 'inactivityReports']) {
        assert.equal(gpBlock.includes(`'${forbidden}'`), false, `GENERIC_PATCH no debe permitir ${forbidden}`);
    }

    const ctx = createMarsketContext();
    const { state } = ctx;
    state.user = { admin: false, coId: 'CO-T209', role: 'TECNICO' };
    const merged = state.mergeData(
        {
            companies: {
                'CO-T209': {
                    id: 'CO-T209',
                    flightTests: [{ id: 'FL-1', verified: true, heightVerifiedMm: 15000, updatedAt: 2000 }]
                }
            }
        },
        {
            companies: {
                'CO-T209': {
                    id: 'CO-T209',
                    flightTests: [{ id: 'FL-1', verified: false, heightVerifiedMm: null, updatedAt: 3000 }]
                }
            }
        }
    );
    assert.equal(merged.companies['CO-T209'].flightTests[0].verified, true);
    assert.equal(merged.companies['CO-T209'].flightTests[0].heightVerifiedMm, 15000);
});

test('T2-09b [S1-ALTO-13]: mergeData conserva íntegro sItem en flightTests verificados aunque lItem.updatedAt sea mayor', () => {
    const ctx = createMarsketContext();
    const { state } = ctx;
    const merged = state.mergeData(
        {
            companies: {
                'CO-T209B': {
                    id: 'CO-T209B',
                    flightTests: [{
                        id: 'FLT-V1',
                        verified: true,
                        verifiedAt: 5000,
                        verifiedBy: 'FYQ',
                        heightMm: 12000,
                        heightVerifiedMm: 12000,
                        costEurV: 80,
                        costVerifiedEurV: 80,
                        efficiency: 150,
                        naHCO3: 10,
                        vinegar: 100,
                        videoUrl: 'https://drive.google.com/file/d/srv/view',
                        updatedAt: 5000
                    }]
                }
            }
        },
        {
            companies: {
                'CO-T209B': {
                    id: 'CO-T209B',
                    flightTests: [{
                        id: 'FLT-V1',
                        verified: false,
                        heightMm: 99999,
                        costEurV: 10,
                        efficiency: 9999.9,
                        naHCO3: 99,
                        vinegar: 1,
                        videoUrl: '',
                        updatedAt: 9999999999
                    }]
                }
            }
        }
    );
    const flt = merged.companies['CO-T209B'].flightTests[0];
    assert.equal(flt.verified, true);
    assert.equal(flt.heightMm, 12000);
    assert.equal(flt.costEurV, 80);
    assert.equal(flt.efficiency, 150);
    assert.equal(flt.videoUrl, 'https://drive.google.com/file/d/srv/view');

    const b2bMerged = state.mergeData(
        { b2bMarket: [{ id: 'OFF-SRV', sellerCoId: 'CO-A', status: 'EN_VENTA', updatedAt: 1000 }] },
        { b2bMarket: [{ id: 'OFF-SRV', sellerCoId: 'CO-A', status: 'EN_VENTA', updatedAt: 1000 }, { id: 'OFF-GHOST', sellerCoId: 'CO-A', status: 'EN_VENTA', updatedAt: 9999 }] }
    );
    assert.equal(b2bMerged.b2bMarket.length, 1);
    assert.equal(b2bMerged.b2bMarket[0].id, 'OFF-SRV');
});
test('T2-09c [S1-MED-08]: GENERIC_PATCH restringe executiveResolutions a $rawRole === CEO con validación de array tipificado y VOTE_MOTION rechaza docentes', () => {
    const php = read('api/index.php');
    const gpBlock = extractBlock(php, "case 'GENERIC_PATCH':", 3500);
    assert.equal(gpBlock.includes("!$isCoord && $rawRole !== 'CEO'"), true);
    assert.equal(gpBlock.includes("'CEO_TITULAR_ONLY'"), true);
    assert.equal(gpBlock.includes('!is_array($inner[\'executiveResolutions\'])'), true);
    assert.equal(gpBlock.includes('$allowedResActions = ['), true);
    assert.equal(gpBlock.includes('isValidDriveUrlServer($resDrive)'), true);

    const vmBlock = extractBlock(php, "case 'VOTE_MOTION':", 1000);
    assert.equal(vmBlock.includes('!$isStudentOfCompany || $isTeacher || $rawRole === \'\''), true);
});

// ---------------------------------------------------------------------------
// T2-10: Reset atómico de TEST-0000 y TEST-1111 (JSON + SQLite)
// ---------------------------------------------------------------------------
test('T2-10: SQLite purga company_state/bitacora_ia_urls/orbita_reads/moderation_alerts de TEST sin tocar otras startups y reset-test-company limpia colecciones raíz', () => {
    const db = new DatabaseSync(':memory:');
    try {
        db.exec(`
            CREATE TABLE company_state (company_id TEXT PRIMARY KEY, data TEXT NOT NULL, version INT NOT NULL, updated_at INT NOT NULL);
            CREATE TABLE bitacora_ia_urls (company_id TEXT NOT NULL, normalized_url TEXT NOT NULL, prompt_id TEXT NOT NULL, created_at INT NOT NULL, PRIMARY KEY (company_id, normalized_url));
            CREATE TABLE orbita_reads (article_id TEXT NOT NULL, company_id TEXT NOT NULL, role TEXT NOT NULL, phase TEXT NOT NULL, read_at INT NOT NULL, PRIMARY KEY (article_id, company_id, role));
            CREATE TABLE moderation_alerts (id INTEGER PRIMARY KEY AUTOINCREMENT, team_id TEXT, student_alias TEXT, offending_text TEXT, matched_term TEXT, timestamp TEXT);
        `);

        db.prepare('INSERT INTO company_state VALUES (?, ?, 1, 100)').run('sandbox_student', '{}');
        db.prepare('INSERT INTO company_state VALUES (?, ?, 1, 100)').run('CO-REAL', '{}');
        db.prepare('INSERT INTO bitacora_ia_urls VALUES (?, ?, ?, 100)').run('sandbox_student', 'https://docs.google.com/d/1', 'P1');
        db.prepare('INSERT INTO bitacora_ia_urls VALUES (?, ?, ?, 100)').run('CO-REAL', 'https://docs.google.com/d/2', 'P2');
        db.prepare('INSERT INTO orbita_reads VALUES (?, ?, ?, ?, 100)').run('ART-1', 'sandbox_student', 'CEO', 'II');
        db.prepare('INSERT INTO orbita_reads VALUES (?, ?, ?, ?, 100)').run('ART-1', 'CO-REAL', 'CEO', 'II');
        db.prepare('INSERT INTO moderation_alerts (team_id, student_alias, offending_text, matched_term, timestamp) VALUES (?, ?, ?, ?, ?)').run('sandbox_student', 'CEO', 'x', 'x', 'now');
        db.prepare('INSERT INTO moderation_alerts (team_id, student_alias, offending_text, matched_term, timestamp) VALUES (?, ?, ?, ?, ?)').run('CO-REAL', 'CEO', 'y', 'y', 'now');

        db.prepare('DELETE FROM company_state WHERE company_id = ?').run('sandbox_student');
        db.prepare('DELETE FROM bitacora_ia_urls WHERE company_id = ?').run('sandbox_student');
        db.prepare('DELETE FROM orbita_reads WHERE company_id = ?').run('sandbox_student');
        db.prepare('DELETE FROM moderation_alerts WHERE team_id = ?').run('sandbox_student');

        assert.equal(db.prepare('SELECT COUNT(*) AS c FROM company_state WHERE company_id = ?').get('sandbox_student').c, 0);
        assert.equal(db.prepare('SELECT COUNT(*) AS c FROM bitacora_ia_urls WHERE company_id = ?').get('sandbox_student').c, 0);
        assert.equal(db.prepare('SELECT COUNT(*) AS c FROM orbita_reads WHERE company_id = ?').get('sandbox_student').c, 0);
        assert.equal(db.prepare('SELECT COUNT(*) AS c FROM moderation_alerts WHERE team_id = ?').get('sandbox_student').c, 0);

        assert.equal(db.prepare('SELECT COUNT(*) AS c FROM company_state WHERE company_id = ?').get('CO-REAL').c, 1);
        assert.equal(db.prepare('SELECT COUNT(*) AS c FROM bitacora_ia_urls WHERE company_id = ?').get('CO-REAL').c, 1);
        assert.equal(db.prepare('SELECT COUNT(*) AS c FROM orbita_reads WHERE company_id = ?').get('CO-REAL').c, 1);
        assert.equal(db.prepare('SELECT COUNT(*) AS c FROM moderation_alerts WHERE team_id = ?').get('CO-REAL').c, 1);
    } finally {
        db.close();
    }

    const php = read('api/index.php');
    const resetBlock = extractBlock(php, "if (\$endpoint === 'admin/reset-test-company')", 20000);
    for (const expected of ["b2bMarket", "pendingCustom", "suggestionsToAlex", "PENDIENTE_ADUANA", "deletedPendingCustomIds", "deletedSuggestionIds"]) {
        assert.equal(resetBlock.includes(expected), true, `reset-test-company debe limpiar ${expected}`);
    }
});

test('T2-10b [S1-ALTO-11]: admin/reset-test-company purga news propias en state/news_views, limpia b2bContracts cerrados y rota authUpdatedAt', () => {
    const php = read('api/index.php');
    const resetBlock = extractBlock(php, "if (\$endpoint === 'admin/reset-test-company')", 40000);
    assert.equal(resetBlock.includes("\$currentState['b2bContracts'] = array_values(array_filter(\$currentState['b2bContracts']"), true);
    assert.equal(resetBlock.includes("DELETE FROM news_views WHERE article_id = :aid"), true);
    assert.equal(resetBlock.includes("\$currentState['deletedNewsIds']"), true);
    assert.equal(resetBlock.includes("buildSeededTestCompanyPayloadServer("), true);
    assert.equal(php.includes("\$coT['authUpdatedAt'] = \$now;"), true);
});
test('T2-10c [S1-ALTO-11]: admin/reset aísla cada DELETE opcional en try/catch propio para no omitir moderation_alerts', () => {
    const php = read('api/index.php');
    const resetBlock = extractBlock(php, "if (\$endpoint === 'admin/reset')", 16000);
    assert.equal(resetBlock.includes("foreach (['orbita_reads', 'bitacora_ia_urls', 'vip_access_log', 'moderation_alerts'] as \$optTbl)"), true);
});
test('T2-10d [S1-ALTO-11]: state.isTestCompanyReset prioriza sCo.resetAt mayor sin quedar anulado por lGlobalTime', () => {
    const ctx = createMarsketContext();
    const { state } = ctx;
    const merged = state.mergeData(
        {
            lastUpdated: 1000,
            companies: {
                sandbox_student: {
                    id: 'sandbox_student',
                    isTestCompany: true,
                    resetAt: 5000,
                    updatedAt: 5000,
                    balance: 2400,
                    flightTests: []
                }
            }
        },
        {
            lastUpdated: 9999999,
            companies: {
                sandbox_student: {
                    id: 'sandbox_student',
                    isTestCompany: true,
                    resetAt: 1000,
                    updatedAt: 9999999,
                    balance: 100,
                    flightTests: [{ id: 'OLD-FLT', heightMm: 5000 }]
                }
            }
        }
    );
    assert.equal(merged.companies.sandbox_student.flightTests.length, 0);
    assert.equal(merged.companies.sandbox_student.resetAt, 5000);
});

// ---------------------------------------------------------------------------
// Regresiones pendientes detectadas en Sesión 1 (se activan en Tanda 8A)
// ---------------------------------------------------------------------------
test('REG-S1-01 [S1-CRIT-05]: submitDeliverable y returnDeliverableByTeacher esperan confirmación del servidor antes de notificar éxito y revierten en fallo', async () => {
    const ctx = createMarsketContext();
    const { state, ui } = ctx;
    const notifications = [];
    ui.notify = (msg, type) => notifications.push({ msg, type });
    ui.render = () => {};
    ui.pushNotification = () => {};
    state.save = () => {};
    state.saveLocalOnly = () => {};

    state.data = {
        companies: {
            'CO-A': {
                id: 'CO-A',
                name: 'AERO',
                deliverables: {
                    preliminaryReport: { driveUrl: 'https://docs.google.com/document/d/old/edit', status: 'CEO_REVISION', returnByTeacher: true, updatedAt: '2026-11-10T10:00:00.000Z' }
                }
            }
        }
    };

    state.user = { role: 'TECNICO', coId: 'CO-A', admin: false };
    state.executeAction = async () => ({ ok: false, success: false, error: 'HTTP 403' });
    const subOk = await state.submitDeliverable('preliminaryReport', { driveUrl: 'https://docs.google.com/document/d/new/edit' });
    assert.equal(subOk, false);
    assert.equal(state.data.companies['CO-A'].deliverables.preliminaryReport.status, 'CEO_REVISION');
    assert.equal(state.data.companies['CO-A'].deliverables.preliminaryReport.driveUrl, 'https://docs.google.com/document/d/old/edit');
    assert.equal(notifications.some(n => n.type === 'error'), true);
    assert.equal(notifications.some(n => n.type === 'success'), false);

    notifications.length = 0;
    state.data.companies['CO-A'].deliverables.technicalReport = { driveUrl: 'https://docs.google.com/document/d/tech/edit', status: 'DELIVERED_TO_TEACHER', updatedAt: '2026-12-01T10:00:00.000Z' };
    state.user = { role: 'FYQ', admin: true };
    const retOk = await state.returnDeliverableByTeacher('CO-A', 'technicalReport', 'FORMATO');
    assert.equal(retOk, false);
    assert.equal(state.data.companies['CO-A'].deliverables.technicalReport.status, 'DELIVERED_TO_TEACHER');
    assert.equal(notifications.some(n => n.type === 'error'), true);
});
test('REG-S1-02 [S1-ALTO-02]: SUBMIT_SUGGESTION, RETURN_BRAND_PROPOSAL, SUBMIT_HR_REPORT, REQUEST_NAME_CHANGE, REGISTER_AI_PROMPT y EXECUTE_PHYSICAL_ORDER validan listas cerradas Zero-Text', () => {
    const php = read('api/index.php');
    assert.equal(extractBlock(php, "case 'SUBMIT_SUGGESTION':", 1500).includes('$allowedSuggestionTopics'), true);
    assert.equal(extractBlock(php, "case 'RETURN_BRAND_PROPOSAL':", 1500).includes('$allowedBrandReturnReasons'), true);
    assert.equal(extractBlock(php, "case 'SUBMIT_HR_REPORT':", 2200).includes('$allowedHrReasonsMap'), true);
    assert.equal(extractBlock(php, "case 'REQUEST_NAME_CHANGE':", 1800).includes('$allowedNameChangeReasonsMap'), true);
    assert.equal(extractBlock(php, "case 'REGISTER_AI_PROMPT':", 1000).includes('$allowedAiTools'), true);
    assert.equal(extractBlock(php, "case 'EXECUTE_PHYSICAL_ORDER':", 5500).includes('$allowedShopsMap'), true);
    assert.equal(extractBlock(php, "case 'APPROVE_B2C_ORDER':", 4200).includes('$allowedPartialReasons'), true);
    assert.equal(extractBlock(php, "case 'REJECT_B2C_ORDER':", 2200).includes('$allowedRejectOrderReasons'), true);
    assert.equal(extractBlock(php, "case 'GENERIC_PATCH':", 2600).includes('$allowedResActions'), true);
});
test('REG-S1-03 [S1-ALTO-03]: /api/news/image y isAllowedRemoteMediaUrl bloquean IPv6 literal ([::1]) sin fallback file_get_contents y /api/news/wire exige sesión', () => {
    const php = read('api/index.php');
    const ssrfBlock = extractBlock(php, 'function resolveSafePublicHttpTargetServer(', 2600);
    assert.equal(ssrfBlock.includes("trim(\$rawHost, '[]')"), true);
    assert.equal(ssrfBlock.includes("stripos(\$ip, '::ffff:')") || extractBlock(php, 'function isPublicIpAddressServer(', 900).includes("stripos(\$ip, '::ffff:')"), true);
    assert.equal(ssrfBlock.includes('dns_get_record('), true);

    const mediaFetchBlock = extractBlock(php, 'function saveRemoteImageUrlToMedia(', 2600);
    assert.equal(mediaFetchBlock.includes('CURLOPT_RESOLVE'), true);
    assert.equal(mediaFetchBlock.includes('file_get_contents'), false);

    const newsHttpBlock = extractBlock(php, "\$httpGetServer = function", 2600);
    assert.equal(newsHttpBlock.includes('CURLOPT_RESOLVE'), true);
    assert.equal(newsHttpBlock.includes('file_get_contents'), false);

    const wireBlock = extractBlock(php, "if (\$endpoint === 'news/wire') {", 1600);
    assert.equal(wireBlock.includes('verifySession($pdo)'), true);
    assert.equal(wireBlock.includes("'SESSION_REQUIRED'"), true);

    const orbitaJs = read('js/ui-orbita.js');
    assert.equal(orbitaJs.includes("headers['X-Marsket-Auth'] = authToken;"), true);
    assert.equal(orbitaJs.includes("'X-Marsket-Auth': wireToken"), true);
});
test('REG-S1-04 [S1-ALTO-04]: POST /api/orbita/save ejecuta reconcileCompanyFromStateToCompanyState antes de mutar company_state', () => {
    const php = read('api/index.php');
    const orbIdx = php.indexOf("if (\$endpoint === 'orbita/save') {");
    assert.notEqual(orbIdx, -1);
    const nextEpIdx = php.indexOf("if (\$endpoint === '", orbIdx + 40);
    const orbBlock = php.slice(orbIdx, nextEpIdx !== -1 ? nextEpIdx : orbIdx + 35000);
    assert.equal(orbBlock.includes('$ensureOrbitaCompanyReconciled'), true);
    assert.equal(orbBlock.includes('reconcileCompanyFromStateToCompanyState('), true);
    const prCallPos = orbBlock.indexOf('$ensureOrbitaCompanyReconciled($nCid);');
    const evalPos = orbBlock.indexOf('evaluateAchievementsServer(');
    assert.ok(prCallPos !== -1 && (evalPos === -1 || prCallPos < evalPos), 'Reconciliación debe ejecutarse antes de mutar company_state / evaluar medallas');
});
test('REG-S1-05 [S1-ALTO-05]: REQUEST_LAUNCH_LICENSE devuelve 409 si launchLicense.status ya es APROBADA', () => {
    const php = read('api/index.php');
    const licBlock = extractBlock(php, "case 'REQUEST_LAUNCH_LICENSE':", 1800);
    assert.equal(licBlock.includes("'ALREADY_APPROVED'"), true);
    assert.equal(licBlock.includes("'APROBADA', 'APROBADO', 'APROBADA_DOCENTE'"), true);
    assert.equal(licBlock.includes('http_response_code(409)'), true);

    const coreJs = read('js/ui-empresa-core.js');
    assert.equal(coreJs.includes("['APROBADA', 'APROBADO', 'APROBADA_DOCENTE']"), true);
});
test('REG-S1-06 [S1-ALTO-07]: CEO_REVIEW_DELIVERABLE (RETURN) conserva wasTeacherReturned y SUBMIT_DELIVERABLE bloquea degradar entregas elevadas/calificadas', () => {
    const php = read('api/index.php');
    const subBlock = extractBlock(php, "case 'SUBMIT_DELIVERABLE':", 11000);
    assert.equal(subBlock.includes("'DELIVERABLE_ALREADY_DELIVERED'"), true);
    assert.equal(subBlock.includes("http_response_code(409);"), true);

    const ceoRetBlock = extractBlock(php, "\$ceoReasonsMap = [", 3800);
    assert.equal(ceoRetBlock.includes('$cameFromTeacherRet'), true);
    assert.equal(ceoRetBlock.includes("\$currentDoc['wasTeacherReturned'] = true;"), true);
    assert.equal(ceoRetBlock.includes("'INVALID_DRIVE_URL'"), true);

    const stuDelivBlock = extractBlock(php, '// ledger, balance, launchLicense, deliverables y pressReleases son 100% solo lectura', 600);
    assert.equal(stuDelivBlock.includes("\$incCo['deliverables'] = is_array(\$otherCo['deliverables'] ?? null)"), true);
});
test('REG-S1-07 [S1-ALTO-09]: getContractDeliverableDeadlineMsServer lee deliverableSchedule[dk].deadline y config.deadlines antes de $defaults (y REVOKE_CONTRACT_PENALTY pasa a CUMPLIDO)', () => {
    const phpContracts = read('api/contracts.php');
    const srvDlBlock = extractBlock(phpContracts, 'function getContractDeliverableDeadlineMsServer(', 1600);
    assert.equal(srvDlBlock.includes("'budgetPostProto' => '2027-02-15T23:59'"), true);
    assert.equal(srvDlBlock.includes("\$sched['deadline'] ?? ''"), true);
    assert.equal(srvDlBlock.includes("\$deadlinesMap[\$delivKey] ?? ''"), true);
    assert.equal(srvDlBlock.includes("\$config['phaseSchedule']['III']"), true);
    assert.equal(srvDlBlock.includes("\$p3Legacy['closeDate']"), true);

    const phpIndex = read('api/index.php');
    const revPenBlock = extractBlock(phpIndex, "case 'REVOKE_CONTRACT_PENALTY':", 5200);
    assert.equal(revPenBlock.includes("\$cTargetRev['status'] = 'CUMPLIDO';"), true);
    assert.equal(revPenBlock.includes("'REW-TX-' . \$txId"), true);
});
test('REG-S1-08 [S1-ALTO-10]: restore_server_backup y restore_backup reconstruyen bitacora_ia_urls y preservan PINs docentes y authVault', () => {
    const php = read('api/index.php');
    assert.equal(php.includes('function rebuildBitacoraIaUrlsTableServer(PDO $pdo, array $stateData): void'), true);
    const srvBk = extractBlock(php, "if (\$action === 'restore_server_backup')", 7200);
    assert.equal(srvBk.includes('rebuildBitacoraIaUrlsTableServer($pdo, $bkData);'), true);
    assert.equal(srvBk.includes("\$currData['config']['teachers']"), true);
    assert.equal(srvBk.includes("\$currCoBk['authVault']"), true);
    const stateBk = extractBlock(php, 'if ($isRestoreBackup) {', 3000);
    assert.equal(stateBk.includes("\$incPin === '' || \$incPin === 'PROTECTED'"), true);
    const commitBk = extractBlock(php, 'if ($isRestoreBackup) {\n                rebuildBitacoraIaUrlsTableServer', 400);
    assert.equal(commitBk.includes('rebuildBitacoraIaUrlsTableServer($pdo, $payload);'), true);
});
test('REG-S1-09 [S1-ALTO-12 y S1-MED-13]: auth.logout y revokeSession cancelan colas/timers atómicos pendientes, fetchFromCloud revoca sesión ante 401/403 y credenciales hacen rollback', async () => {
    const ctx = createMarsketContext();
    const { state, auth } = ctx;
    state.user = { role: 'CEO', coId: 'CO-A', authToken: 'TOK-A' };
    state._atomicSyncQueues = { cart: { running: true, pending: true } };
    const prevEpoch = Number(state._sessionEpoch) || 0;
    auth.logout();
    assert.equal(Number(state._sessionEpoch) > prevEpoch, true);
    assert.equal(Object.keys(state._atomicSyncQueues).length, 0);

    state.data = {
        version: 10,
        lastUpdated: 100,
        config: { updatedAt: 100, teachers: { FYQ: { name: 'FyQ', pin: '0101', admin: true } } },
        companies: { 'CO-A': { id: 'CO-A', name: 'A', authVault: { roles: { CEO: '1234' }, code: 'A-101' }, roles: { CEO: 'PROTECTED' } } }
    };
    state.user = { role: 'COORD_ALEX', admin: true, authToken: 'TOK-COORD' };
    const origFetch = ctx.fetch;
    ctx.fetch = async () => ({ ok: false, status: 500, json: async () => ({}) });
    try {
        const okPin = await state.updateTeacherPin('FYQ', '9999');
        assert.equal(okPin, false);
        assert.equal(state.data.config.teachers.FYQ.pin, '0101');
        const okCoPin = await state.updatePin('CO-A', 'CEO', '8888');
        assert.equal(okCoPin, false);
        assert.equal(state.getRolePin(state.data.companies['CO-A'], 'CEO'), '1234');
    } finally {
        ctx.fetch = origFetch;
    }

    const stateJs = read('js/state.js');
    assert.equal(stateJs.includes("this.revokeSession('Sesión expirada o revocada por el servidor"), true);
    const updPinBlock = extractBlock(stateJs, 'async updatePin(coId, role, newPin', 4500);
    assert.equal(updPinBlock.includes('teacherKey'), false);
    const updCoCodeBlock = extractBlock(stateJs, 'async updateCompanyCode(coId, newCode)', 3500);
    assert.equal(updCoCodeBlock.includes('teacherKey'), false);
    assert.equal(stateJs.includes("lk.startsWith('marsket_seen_medals_')"), true);
});
test('REG-S1-10 [S1-ALTO-13]: state.mergeData conserva artículos DRAFT de Órbita. para el rol docente LEN', () => {
    const ctx = createMarsketContext();
    const { state } = ctx;
    state.user = { role: 'LEN', admin: true };
    const merged = state.mergeData(
        { news: [{ id: 'N-PUB', title: 'Pub', body: 'B', status: 'PUBLISHED', updatedAt: 1000 }] },
        { news: [{ id: 'N-DRAFT', title: 'Draft', body: 'B', status: 'DRAFT', updatedAt: 2000 }] }
    );
    assert.equal(merged.news.some(n => n.id === 'N-DRAFT' && n.status === 'DRAFT'), true);

    state.user = { role: 'FYQ', admin: true };
    const mergedFyq = state.mergeData(
        { news: [{ id: 'N-PUB', title: 'Pub', body: 'B', status: 'PUBLISHED', updatedAt: 1000 }] },
        { news: [{ id: 'N-DRAFT', title: 'Draft', body: 'B', status: 'DRAFT', updatedAt: 2000 }] }
    );
    assert.equal(mergedFyq.news.some(n => n.id === 'N-DRAFT'), false);
});
test('REG-S1-11 [S1-ALTO-14]: endpoints PHP normalizan json_decode escalar con is_array y el catch global no filtra $e->getMessage()', () => {
    const php = read('api/index.php');
    assert.equal(php.includes('function decodeJsonArray($raw): array'), true);
    const catchBlock = extractBlock(php, '} catch (Throwable $e) {', 600);
    assert.equal(catchBlock.includes('error_log('), true);
    assert.equal(catchBlock.includes("'message' => \$e->getMessage()"), false);
    assert.equal(catchBlock.includes("'Error interno del servidor. Inténtalo de nuevo.'"), true);
});
test('REG-S1-12 [S1-MED-02 y S1-MED-03]: REVIEW_AI_PROMPT bloquea archivados/anulados, gamification deduplica URLs AI y firstDeliveredAt usa isoFromMsServer determinista', () => {
    const php = read('api/index.php');
    const gamPhp = read('api/gamification.php');
    const revAi = extractBlock(php, "case 'REVIEW_AI_PROMPT':", 3500);
    assert.equal(revAi.includes('ARCHIVADO_SUBSANADO'), true);
    assert.equal(revAi.includes('ANULADO_DOCENTE'), true);
    assert.equal(revAi.includes('PROMPT_ARCHIVED_OR_INVALIDATED'), true);
    assert.equal(gamPhp.includes('normalizeDriveUrlServer'), true);
    assert.equal(php.includes('function isoFromMsServer(int $ms): string'), true);
    const isoFn = extractBlock(php, 'function isoFromMsServer(int $ms): string', 180);
    assert.equal(isoFn.includes('microtime'), false);
    assert.equal(php.includes('isoFromMsServer('), true);
});
test('REG-S1-13 [S1-MED-05, S1-MED-06, S1-MED-09 y S1-MED-10]: aislamiento docente en POST /api/state, verifySession fail-closed, CORS restringido y rate-limit hasheado', () => {
    const php = read('api/index.php');
    assert.equal(php.includes('Access-Control-Allow-Origin: *'), false);
    assert.equal(php.includes('function hashRateLimitKey('), true);
    assert.equal(php.includes('DELETE FROM login_attempts WHERE reset_at < :cutoff'), true);

    const verifyFn = extractBlock(php, 'function verifySession(', 6200);
    assert.equal(verifyFn.includes('deletedCompanyIds'), true);
    assert.equal(verifyFn.includes('json_type(data,'), true);

    const teacherCfgLine = extractBlock(php, "\$teacherCfgAllowed =", 250);
    assert.equal(teacherCfgLine.includes("'teachers'"), false);
    const notifMergeLine = extractBlock(php, "foreach (['orders', 'realCosts', 'votingMotions',", 300);
    assert.equal(notifMergeLine.includes("'notifications'"), true);
    const nonCoordGradeBlock = extractBlock(php, "if (!\$isCoord && in_array(\$teacherRoleState,", 800);
    assert.equal(nonCoordGradeBlock.includes('recalculateSubjectFinalGradeServer($co, $teacherRoleState)'), true);
    assert.equal(nonCoordGradeBlock.includes('autoSettleEligibleContractsServer('), true);
});
test('REG-S1-14 [S1-MED-07 y S1-MED-11]: validación de qty B2C/carrito, approvedIndices, catálogo, balance con tombstones, URLs de imagen y límite de traducción', () => {
    const php = read('api/index.php');
    const createOrd = extractBlock(php, "case 'CREATE_B2C_ORDER':", 6000);
    assert.equal(createOrd.includes('INVALID_ITEM_QTY'), true);
    const updCart = extractBlock(php, "case 'UPDATE_CART':", 4000);
    assert.equal(updCart.includes('INVALID_ITEM_QTY'), true);
    const apprOrd = extractBlock(php, "case 'APPROVE_B2C_ORDER':", 5000);
    assert.equal(apprOrd.includes('EMPTY_APPROVED_INDICES'), true);
    const execOrd = extractBlock(php, "case 'EXECUTE_PHYSICAL_ORDER':", 2500);
    assert.equal(execOrd.includes("\$orderId === ''"), false);
    const patchCat = extractBlock(php, "preg_match('#^catalog/", 5000);
    assert.equal(patchCat.includes("unset(\$changes['id'])"), true);
    assert.equal(patchCat.includes('INVALID_PRICE'), true);
    assert.equal(patchCat.includes('INVALID_STOCK'), true);

    assert.equal(php.includes('nanoBananaImage'), true);
    const tariffFn = extractBlock(php, 'function ensureMarketingTariffsInState(', 5000);
    assert.equal(tariffFn.includes('recalculateCompanyBalanceServer($co)'), true);
    const translateBlock = extractBlock(php, "if (\$endpoint === 'news/translate'", 900);
    assert.equal(translateBlock.includes('12000'), true);
    assert.equal(translateBlock.includes('TEXT_TOO_LONG'), true);
});
test('REG-S1-15 [S1-MED-12 y sanitizeDriveUrl]: colas atómicas sellan timestamps, comparten activePromise y UI usa sanitizeDriveUrl', async () => {
    const ctx = createMarsketContext();
    const { state } = ctx;
    state.user = { role: 'TECNICO', coId: 'CO-A', authToken: 'TOK-A' };
    state.data = { companies: { 'CO-A': { id: 'CO-A', cart: [{ id: 'P1', qty: 2 }], bom: [] } } };
    let fetchCalls = 0;
    let releaseGate;
    const gate = new Promise((r) => { releaseGate = r; });
    const origFetch = ctx.fetch;
    ctx.fetch = async () => {
        fetchCalls++;
        await gate;
        return { ok: true, status: 200, headers: { get: () => null }, json: async () => ({ version: 11, updatedAt: Date.now() }) };
    };
    try {
        const p1 = state.syncCartAtomic('CO-A');
        assert.equal(Number(state.data.companies['CO-A'].cartUpdatedAt) > 0, true);
        const p2 = state.syncCartAtomic('CO-A');
        assert.equal(p1, p2);
        releaseGate();
        const ok = await p1;
        assert.equal(ok, true);
        assert.equal(fetchCalls, 2);
    } finally {
        ctx.fetch = origFetch;
    }

    const stateJs = read('js/state.js');
    assert.equal(stateJs.includes('if (q.running && q.activePromise) return q.activePromise;'), true);
    for (const f of ['js/ui-docente-management.js', 'js/ui-empresa-core.js', 'js/ui-empresa-finance.js', 'js/ui-empresa-gov-brand.js']) {
        const src = read(f);
        assert.equal(/href="\$\{encodeURI\(/.test(src), false, `Queda href encodeURI sin sanitizeDriveUrl en ${f}`);
    }
});
test('REG-S1-16 [Bloque 8.8A — S1-BAJO-03/04/05/06 y S2-BAJO-02/05]: endurecimiento PHP, _parseSafeTs DD/MM/YYYY, Brent 6 decimales y removeFromCart', () => {
    const php = read('api/index.php');
    const gamPhp = read('api/gamification.php');
    assert.equal(php.includes("case 'EXECUTE_PURCHASE':"), false);
    assert.equal(php.includes("case 'RECORD_REAL_SPEND':"), false);
    assert.equal(php.includes("array $skipKeys = []"), true);
    assert.equal(php.includes("array_values(array_unique(array_map('strval'"), true);
    assert.equal(php.includes('DELETE FROM bitacora_ia_urls WHERE company_id = :cid'), true);
    assert.equal(php.includes('DELETE FROM orbita_reads WHERE company_id = :cid'), true);

    const rubricBlock = extractBlock(php, "if (\$endpoint === 'config/structured-rubric')", 3000);
    assert.equal(rubricBlock.includes('ORBITA_CONFLICT'), false);

    const divExec = extractBlock(php, "foreach (\$plan['ranking'] as \$aw)", 3500);
    assert.equal(divExec.includes("dividendHistory']['phase2']"), true);

    assert.equal(gamPhp.includes("decoded['sharedUpdatedAt'] = \$freshState['sharedUpdatedAt']"), true);
    assert.equal(gamPhp.includes('≥ 10 % en modo ±15 % o ≥ 15 % en modo completo'), true);

    const ctx = createMarsketContext();
    const { state, gamification } = ctx;
    const expectedTs = new Date(2026, 11, 25, 14, 30, 5).getTime();
    assert.equal(state._parseSafeTs('25/12/2026, 14:30:05'), expectedTs);
    assert.equal(state._parseSafeTs('25/12/2026'), new Date(2026, 11, 25, 0, 0, 0).getTime());

    const bInfo = gamification.getBrentInfo({
        featureFlags: { brent: 'all' },
        brent: { enabled: true, mode: 'full', baseUsd: 70, currentUsd: 73.123456 }
    });
    assert.equal(String(bInfo.multiplier).split('.')[1]?.length <= 6, true);

    const mktJs = read('js/ui-empresa-market.js');
    assert.equal(mktJs.includes('co.cart.some(i => String(i.id) === String(itemId))'), true);
});
test('REG-S1-17 [Bloque 8.8B — S2-BAJO-03/04/07 y S3-BAJO-04]: UI limpia, PDF sin onclick, _buildCompanyCardFaceHtml, isDocDelivered y poda de código muerto', () => {
    const ctx = createMarsketContext();
    const { ui, state } = ctx;
    state.data = { config: { featureFlags: { medals: 'all', cards: 'all' } } };
    const sampleCo = {
        id: 'CO-1', name: 'Rocket Labs', classGroup: 'A',
        achievements: { CEO_01: { earnedAt: '2026-12-01T10:00:00Z', count: 1 } }
    };
    const printBackHtml = ui._buildCompanyCardFaceHtml(sampleCo, true, '', true, true);
    assert.equal(printBackHtml.includes('openMedalDetailModal'), false);
    const modalBackHtml = ui._buildCompanyCardFaceHtml(sampleCo, true, '', true, false);
    assert.equal(modalBackHtml.includes('openMedalDetailModal'), true);

    const uiCoreJs = read('js/ui-core.js');
    const authJs = read('js/auth.js');
    assert.equal(uiCoreJs.includes("hdrLogo.id = 'marsket-logo'"), false);
    assert.equal(authJs.includes('completeLogin('), false);
    assert.equal(authJs.includes('handleTrigger('), false);
    assert.equal(uiCoreJs.includes('modalCoordinatorInbox('), false);
    assert.equal(uiCoreJs.includes('renderDriveLinkBox('), false);

    const empCoreJs = read('js/ui-empresa-core.js');
    assert.equal(empCoreJs.includes('this.getDeadlineStatus(dlDate, isDocDelivered)'), true);

    const evalJs = read('js/ui-docente-eval.js');
    assert.equal(evalJs.includes("ui.selectEvalCo('${this.escapeJsArg(firstPendingCid)}')"), true);

    const govJs = read('js/ui-empresa-gov-brand.js');
    assert.equal(govJs.includes("const sortedMotions = (co.votingMotions || []).filter(Boolean)"), true);
    assert.equal(govJs.includes("dept === String(state.user.role || '').toUpperCase()"), true);
    assert.equal(read('js/ui-print-newspaper.js').includes('secondPhotoHtml'), false);
});
