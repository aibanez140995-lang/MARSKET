import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { createMarsketContext, ROOT_DIR } from '../helpers/marsket-vm.mjs';

const read = (rel) => fs.readFileSync(path.join(ROOT_DIR, rel), 'utf8');

function extractBlock(src, marker, len = 4500) {
    const idx = src.indexOf(marker);
    assert.notEqual(idx, -1, `No se encontró el marcador: ${marker}`);
    return src.slice(idx, idx + len);
}

test('OLA2-01: POST /api/state protege ledger, flightTests, tombstones financieros, dividendHistory y deletedCatalogAt frente a docentes no-COORD', () => {
    const php = read('api/index.php');

    const globalCoordBlock = extractBlock(php, "'deletedCatalogAt', 'deletedCompanyIds', 'dividendHistory'", 600);
    assert.equal(globalCoordBlock.includes('$coordOnlyGlobalKey'), true);

    const teacherCompanyBlock = extractBlock(php, "if (\$isTeacher && \$sCo) {", 34000);
    assert.equal(teacherCompanyBlock.includes("'deletedLedgerTxIds'"), true);
    assert.equal(teacherCompanyBlock.includes("'revokedSanctionIds'"), true);
    assert.equal(teacherCompanyBlock.includes("// Ledger y balance: 100% solo lectura para docentes no-COORD"), true);
    assert.equal(teacherCompanyBlock.includes("\$co['ledger'] = \$sLedger;"), true);
    assert.equal(teacherCompanyBlock.includes("\$co['flightTests'] = \$sCo['flightTests'];"), true);
    assert.equal(teacherCompanyBlock.includes("\$co['deletedFlightTestIds'] = \$sCo['deletedFlightTestIds'];"), true);

    // sanitizeStateForClient: realCost oculto a no-COORD y $pubFt con hasVideo + costVerifiedEurV sin filtrar videoUrl
    const sanOrdersBlock = extractBlock(php, "unset(\$ordSan['realCost']);", 550);
    assert.equal(sanOrdersBlock.includes("unset(\$itSan['realEur']);"), true);

    const pubFtBlock = extractBlock(php, '$pubFt[] = [', 800);
    assert.equal(pubFtBlock.includes("'costVerifiedEurV' =>"), true);
    assert.equal(pubFtBlock.includes("'hasVideo' => true,"), true);
    assert.equal(pubFtBlock.includes("'videoUrl'"), false);
});

test('OLA2-02: POST /api/state endurece orders (solo lectura), specialItemRequests/pendingCustom (Zero-Text + Drive) y flightTests (TECNICO + AESA + BOM) para alumnos', () => {
    const php = read('api/index.php');

    const ordersBlock = extractBlock(php, '// orders es 100% solo lectura para alumnos en POST /api/state', 350);
    assert.equal(ordersBlock.includes("\$incCo['orders'] = is_array(\$otherCo['orders'] ?? null) ? \$otherCo['orders'] : [];"), true);

    const pendingCustomBlock = extractBlock(php, '$specialCatsPcAllowed = [', 3600);
    assert.equal(pendingCustomBlock.includes('Propulsión / Reactivo'), true);
    assert.equal(pendingCustomBlock.includes('$srvSpIdsForPc[$pid]'), true);
    assert.equal(pendingCustomBlock.includes('Solicitud Material Especial I+D'), true);

    const specialReqBlock = extractBlock(php, '$ceoSpecialReasonsAllowed = [', 4600);
    assert.equal(specialReqBlock.includes("'PENDIENTE_CEO'"), true);
    assert.equal(specialReqBlock.includes("'PENDIENTE_COORDINACION'"), true);
    assert.equal(specialReqBlock.includes("'DEVUELTO_CEO'"), true);
    assert.equal(specialReqBlock.includes('Propulsión / Reactivo'), true);
    assert.equal(specialReqBlock.includes('isValidDriveUrlServer($spUrl)'), true);

    const flightBlock = extractBlock(php, '// Inmutabilidad total de vuelos verificados, RBAC TECNICO/AESA/BOM en no verificados', 8500);
    assert.equal(flightBlock.includes("if (\$stuEffRole !== 'TECNICO')"), true);
    assert.equal(flightBlock.includes('calculateBomCostServer($otherCo)'), true);
    assert.equal(flightBlock.includes("'APROBADA_DOCENTE'"), true);
    assert.equal(flightBlock.includes("empty(\$sFt['trigValidated'])"), true);
    assert.equal(flightBlock.includes('$allowedBottlesFt'), true);
    assert.equal(flightBlock.includes('round(max($cDeclaredFt, $bomFloorStuFt), 2)'), true);
});

test('OLA2-03: Anti-resurrección de catálogo (deletedCatalogAt), deleteStartup integral y reset-test-company liberan B2B y CUST-*', () => {
    const php = read('api/index.php');

    const catTombBlock = extractBlock(php, '$currDelCatAt = is_array($currentState[\'deletedCatalogAt\'] ?? null)', 2200);
    assert.equal(catTombBlock.includes('$recTs > $delTs'), true);

    const delCoBlock = extractBlock(php, 'if (!empty($allDeletedCompanyIds)) {', 15000);
    assert.equal(delCoBlock.includes("\$pc['company']"), true);
    assert.equal(delCoBlock.includes("'exclusiveFor'"), true);
    assert.equal(delCoBlock.includes('Reembolso B2B (vendedor eliminado'), true);
    assert.equal(delCoBlock.includes("\$bcDeadSeller['buyerOrderId']"), true);
    assert.equal(delCoBlock.includes("\$bCoArr['ledger'][0]['final'] = \$bCoArr['balance'];"), true);
    assert.equal(delCoBlock.includes("if (\$isCoord) {"), true);

    const resetBlock = extractBlock(php, "if (\$endpoint === 'admin/reset-test-company')", 24000);
    assert.equal(resetBlock.includes("deletedCatalogAt"), true);
    assert.equal(resetBlock.includes("buyerCoId") && resetBlock.includes("EN_ADUANA"), true);

    const mgmtJs = read('js/ui-docente-management.js');
    assert.equal(mgmtJs.includes('const refundTxId = `REFUND-DELCO-${c.id}`;'), true);
    assert.equal(mgmtJs.includes('String(catIt.exclusiveFor || \'\') === String(cid)'), true);
    assert.equal(mgmtJs.includes('state.data.deletedCatalogAt[catId] = now;'), true);
    assert.equal(mgmtJs.includes("state.data.companies[req.company || req.coId]?.name"), true);
});

test('OLA2-04: B2B divide realEur proporcionalmente, no reutiliza ofertas CANCELADO y el límite de 2 pedidos B2C pendientes aplica siempre (Brent ON/OFF)', () => {
    const php = read('api/index.php');

    const splitBlock = extractBlock(php, "} elseif (\$action === 'SPLIT_ORDER_ITEM') {", 7500);
    assert.equal(splitBlock.includes("\$origRealSplit"), true);
    assert.equal(splitBlock.includes("\$splitReal"), true);

    const proposeBlock = extractBlock(php, "} elseif (\$action === 'PROPOSE_B2B_OFFER') {", 15000);
    assert.equal(proposeBlock.includes("\$origRealProp"), true);
    assert.equal(proposeBlock.includes("if (\$mOffSt === 'CANCELADO')"), true);
    assert.equal(proposeBlock.includes("unset(\$b2bState['b2bMarket'][\$foundOfferIdx]['buyerCoId'], \$b2bState['b2bMarket'][\$foundOfferIdx]['buyerName'])"), true);

    const createB2cBlock = extractBlock(php, "case 'CREATE_B2C_ORDER':", 5500);
    assert.equal(createB2cBlock.includes("'MAX_LOCKED_ORDERS'"), true);
    assert.equal(createB2cBlock.includes('if ($pendingB2cCount >= 2)'), true);
    assert.equal(createB2cBlock.includes('$isBrentActiveForCap'), false);

    const finJs = read('js/ui-empresa-finance.js');
    const modalCheckoutBlk = extractBlock(finJs, 'const pendingB2CCount =', 400);
    assert.equal(modalCheckoutBlk.includes('isBrentActiveCart'), false);
    assert.equal(modalCheckoutBlk.includes('pendingB2CCount >= 2'), true);
});

test('OLA2-05: Paridad de BOM (lineTotal, EN_ADUANA, PARCIAL_EJECUTADO), suelo BOM en radar servidor y redondeo chargeNowEurV', () => {
    const gamifPhp = read('api/gamification.php');
    const bomPhp = extractBlock(gamifPhp, 'function calculateBomCostServer(', 1200);
    assert.equal(bomPhp.includes("'EN_ADUANA' => true"), true);
    assert.equal(bomPhp.includes("PARCIAL_EJECUTADO"), true);

    const radarPhp = extractBlock(gamifPhp, '$bomFloorRadar = calculateBomCostServer($co);', 1200);
    assert.equal(radarPhp.includes('max((float)($ft[\'costEurV\'] ?? 0), $bomFloorRadar)'), true);

    const ctx = createMarsketContext();
    const { state } = ctx;
    const co = {
        id: 'CO-BOM',
        bom: ['O1-0', 'O1-1', 'O2-0'],
        orders: [
            {
                id: 'O1',
                status: 'PARCIAL_EJECUTADO',
                items: [
                    { id: 'A', name: 'Tubo', qty: 3, price: 3.333333, lineTotal: 10.00, executed: true },
                    { id: 'B', name: 'Aleta', qty: 1, price: 5.00, executed: true, b2bStatus: 'EN_ADUANA' }
                ]
            },
            {
                id: 'O2',
                status: 'EJECUTADO',
                items: [{ id: 'C', name: 'Cono', qty: 2, price: 1.50, lineTotal: 3.01, executed: true }]
            }
        ]
    };
    assert.equal(state.calculateBomCost(co), 13.01);

    const techJs = read('js/ui-empresa-tech.js');
    assert.equal(techJs.includes("const isInCustoms = item.b2bStatus === 'EN_ADUANA';"), true);
    assert.equal(techJs.includes("o.status === 'PARCIAL_EJECUTADO'"), true);
    assert.equal(techJs.includes('getLineAmount(item)'), true);

    const opsJs = read('js/ui-empresa-ops.js');
    assert.equal(opsJs.includes('chargeNowEurV = Math.round((chargeNowEurV + Number.EPSILON) * 100) / 100;'), true);
});

test('OLA2-06: Paridad de vuelos verificados en Órbita, Evaluación docente (💾 Altura sin revocar), Radar, Operaciones y Marketing', () => {
    const orbJs = read('js/ui-orbita.js');
    assert.equal(orbJs.includes('if (!vUrl) return ft.hasVideo === true;'), true);

    const evalJs = read('js/ui-docente-eval.js');
    assert.equal(evalJs.includes("marsIcon('save', 'w-4 h-4 shrink-0')") && evalJs.includes(' Altura</button>'), true);
    assert.equal(evalJs.includes("${f.verified ? 'disabled' : ''}"), false);
    assert.equal(evalJs.includes("${isVer ? 'disabled' : ''}"), false);

    const docCoreJs = read('js/ui-docente-core.js');
    assert.equal(docCoreJs.includes('if (needVid || needTrig) return cnt + 1;'), true);

    const opsJs = read('js/ui-empresa-ops.js');
    assert.equal(opsJs.includes('ft.verified && ft.heightVerifiedMm != null'), true);
    assert.equal(opsJs.includes('ft.verified && ft.costVerifiedEurV != null'), true);

    const govJs = read('js/ui-empresa-gov-brand.js');
    assert.equal(govJs.includes('ft.verified && ft.heightVerifiedMm != null'), true);
    assert.equal(govJs.includes('ft.verified && ft.costVerifiedEurV != null'), true);

    const stateJs = read('js/state.js');
    const delFtBlk = extractBlock(stateJs, 'deleteFlightTest(coId, flightId', 750);
    assert.equal(delFtBlk.includes('this.pushToCloud(false)'), false);
});

test('OLA2-07: Exportación TSV neutraliza inyección de fórmulas, realCost restringido a COORD y textos de Saldo Libre vs Números Rojos', () => {
    const finJs = read('js/ui-empresa-finance.js');
    const cleanCellBlk = extractBlock(finJs, 'const cleanCell = (v) => {', 250);
    assert.equal(cleanCellBlk.includes("if (/^[=+\\-@\\t\\r]/.test(s)) s = `'${s}`;"), true);
    assert.equal(cleanCellBlk.includes("mode === 'csv' &&") || cleanCellBlk.includes("&& mode === 'csv'"), false);
    assert.equal(finJs.includes('Saldo Libre Agotado (Reservado)'), true);
    assert.equal(finJs.includes('Empresa en Números Rojos (Saldo real ≤ 0 €v)'), true);

    const coreJs = read('js/ui-core.js');
    const drawerBlk = extractBlock(coreJs, 'const isCoordDrawer =', 550);
    assert.equal(drawerBlk.includes('isCoordinator'), true);
    assert.equal(drawerBlk.includes('Coste Físico:'), true);
});
