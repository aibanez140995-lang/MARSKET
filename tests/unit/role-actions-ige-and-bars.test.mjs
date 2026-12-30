import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

const ROOT = process.cwd();
const read = (rel) => fs.readFileSync(path.join(ROOT, rel), 'utf8');

function extractComputeFn(phpSrc) {
    const start = phpSrc.indexOf('function computeAllCardMetricsServer(');
    assert.notEqual(start, -1, 'computeAllCardMetricsServer debe existir en api/gamification.php');
    return phpSrc.slice(start);
}

// Simulador matemático fiel de las fórmulas de computeAllCardMetricsServer() en api/gamification.php
function evalMetricsMirror({
    balance = 500,
    orders = [],
    campaigns = [],
    contracts = {},
    flights = [],
    bomFloor = 0,
    hasPrelim = false,
    hojaHistoryLen = 0,
    hojaDelivered = false,
    hojaHasDrive = false,
    sponsorTier = '',
    aiCount = 0,
    medalsRatio = 0,
    punctualityRatio = 0,
    b2bOps = 0,
    prPubCount = 0,
    orbitaReads = 0,
    brandReady = 0,
    acadBySubject = {},
    promoMaxH = 30000,
    promoMaxE = 100,
    penaltyPts = 0,
    roleMedals = { CEO: 0, TEC: 0, FIN: 0, OPS: 0, MKT: 0 }
} = {}) {
    let verifiedVideoCount = 0;
    let pendingVideoCount = 0;
    let maxH = 0;
    let bestE = 0;
    for (const ft of flights) {
        if (!ft.videoUrl) continue;
        if (!ft.verified) {
            pendingVideoCount++;
            continue;
        }
        verifiedVideoCount++;
        const h = Number(ft.heightVerifiedMm || ft.heightMm || 0);
        const c = Number(ft.costVerifiedEurV || Math.max(Number(ft.costEurV || 0), bomFloor));
        const e = c > 0 ? h / c : 0;
        if (h > maxH) maxH = h;
        if (e > bestE) bestE = e;
    }
    const hRatio = promoMaxH > 0 ? Math.min(1, maxH / promoMaxH) : 0;
    const eRatio = promoMaxE > 0 ? Math.min(1, bestE / promoMaxE) : 0;
    const hasHojaOrBom = bomFloor > 0 || hojaHistoryLen > 0 || hojaDelivered;
    const hasAnyVideoFlight = (verifiedVideoCount + pendingVideoCount) > 0;
    const tecEarlyRatio = Math.min(1, (hasPrelim ? 0.35 : 0) + (hasHojaOrBom ? 0.35 : 0) + (hasAnyVideoFlight ? 0.30 : 0));
    const tecVideoRatio = Math.min(1, (verifiedVideoCount + 0.35 * pendingVideoCount) / 3);
    const techRatio = Math.min(1, 0.48 * hRatio + 0.27 * eRatio + 0.15 * tecVideoRatio + 0.10 * tecEarlyRatio);

    let completedContracts = 0;
    let signedContracts = 0;
    for (const c of Object.values(contracts)) {
        const st = String(c?.status || '').toUpperCase();
        if (st === 'CUMPLIDO') completedContracts++;
        else if (st === 'EN_CURSO') signedContracts++;
    }
    const contractsRatio = Math.min(1, (completedContracts + 0.35 * signedContracts) / 4);
    const sponsorMap = { ORO: 1, PLATA: 0.8, BRONCE: 0.55, COBRE: 0.35, COLABORADOR: 0.2 };
    const sponsorRatio = sponsorMap[String(sponsorTier || '').toUpperCase()] || 0;

    let approvedPurchasesCount = 0;
    let approvedSpendEurV = 0;
    let ordersTotal = 0;
    let ordersClean = 0;
    let ordersApprovedPending = 0;
    for (const ord of orders) {
        const st = String(ord.status || '').toUpperCase();
        ordersTotal++;
        if (st === 'EJECUTADO' || st === 'ENTREGADO') ordersClean++;
        else if (st === 'APROBADO_FINANZAS' || st === 'APROBADO_DOCENTE') ordersApprovedPending++;

        if (String(ord.type || '').toUpperCase() !== 'B2B_BUY_REQUEST' &&
            ['APROBADO_FINANZAS', 'EJECUTADO', 'ENTREGADO', 'APROBADO', 'COMPLETADO'].includes(st)) {
            approvedPurchasesCount++;
            approvedSpendEurV += Math.max(0, Number(ord.total || ord.totalEurV || ord.cost || 0));
        }
    }

    let activeMktCampaigns = 0;
    let mktSubmittedCnt = 0;
    let mktSum = 0;
    let mktCnt = 0;
    for (const mc of campaigns) {
        const mcSt = String(mc.status || '').toUpperCase();
        if (mcSt === 'ACTIVO') {
            activeMktCampaigns++;
            approvedPurchasesCount++;
            approvedSpendEurV += Math.max(0, Number(mc.price || mc.cost || 0));
        }
        for (const act of (mc.executedActions || [])) {
            const actSt = String(act.status || 'VALIDADO_CEO').toUpperCase();
            if (!['VALIDADO_CEO', 'APROBADO_DOCENTE'].includes(actSt)) continue;
            mktSubmittedCnt++;
            if (act.teacherScore !== undefined && act.teacherScore !== null && !Number.isNaN(Number(act.teacherScore))) {
                mktSum += Math.max(0, Math.min(10, Number(act.teacherScore)));
                mktCnt++;
            }
        }
    }

    const hasFirstPurchase = approvedPurchasesCount > 0;
    const purchaseActivityFactor = Math.min(1, 0.50 * Math.min(1, approvedPurchasesCount / 4) + 0.50 * Math.min(1, approvedSpendEurV / 600));
    const effectiveCapital = balance > 0 ? balance + 0.60 * Math.min(600, approvedSpendEurV) : 0;
    const liquidityRatio = (hasFirstPurchase && balance > 0)
        ? Math.min(1, effectiveCapital / 1000) * purchaseActivityFactor
        : 0;
    const econRatio = Math.min(1, 0.40 * contractsRatio + 0.35 * sponsorRatio + 0.25 * liquidityRatio);

    const mktCampStep = activeMktCampaigns >= 2 ? 0.20 : (activeMktCampaigns === 1 ? 0.15 : 0);
    const mktExecStep = 0.25 * Math.min(1, mktSubmittedCnt / 4);
    const mktGradeStep = mktCnt > 0 ? 0.55 * ((mktSum / mktCnt) / 10) * Math.min(1, mktCnt / 4) : 0;
    const mktActionRatio = Math.min(1, mktCampStep + mktExecStep + mktGradeStep);
    const orbitaPubRatio = Math.min(1, prPubCount / 4);
    const orbitaReadsRatio = Math.min(1, orbitaReads / 25);
    const brandRatio = Math.min(1, (7 / 15) * mktActionRatio + (3.5 / 15) * orbitaPubRatio + (2.5 / 15) * orbitaReadsRatio + (2 / 15) * brandReady);

    const ordersWeighted = ordersClean + 0.5 * ordersApprovedPending;
    const rawOrdersClean = ordersTotal > 0 ? ordersWeighted / ordersTotal : 0;
    const ordersRatio = Math.min(1, rawOrdersClean * Math.min(1, ordersWeighted / 6));
    const workshopRatio = (hojaDelivered || hojaHistoryLen >= 2) ? 1.0 : ((hojaHistoryLen >= 1 || hojaHasDrive) ? 0.50 : 0.0);
    const opsWorkshopRatio = Math.min(1, 0.65 * ordersRatio + 0.35 * workshopRatio);
    const aiRatio = Math.min(1, aiCount / 10);
    const b2bCurve = [0, 0.5, 0.8, 1];
    const b2bRatio = b2bCurve[Math.min(3, b2bOps)];
    const cultureRatio = Math.min(1, 0.35 * medalsRatio + 0.22 * punctualityRatio + 0.18 * aiRatio + 0.15 * opsWorkshopRatio + 0.10 * b2bRatio);

    const acadVals = Object.values(acadBySubject).map((v) => Math.max(0, Math.min(10, Number(v))));
    const acadRatio = acadVals.length > 0 ? (acadVals.reduce((a, b) => a + b, 0) / acadVals.length) / 10 : 0;

    const rawIge = (25 * techRatio + 20 * econRatio + 20 * acadRatio + 15 * brandRatio + 20 * cultureRatio);
    const ige = Number(Math.max(0, Math.min(100, rawIge - penaltyPts)).toFixed(1));

    const ceoCleanProgress = Math.min(1, (completedContracts + 0.5 * signedContracts) / 10);
    const ceoCleanBonus = 0.20 * Math.max(0, 1 - penaltyPts / 15) * ceoCleanProgress;
    const opMerits = {
        CEO: Math.min(1, 0.40 * punctualityRatio + 0.40 * contractsRatio + ceoCleanBonus),
        TEC: Math.min(1, 0.45 * hRatio + 0.25 * eRatio + 0.15 * tecVideoRatio + 0.15 * tecEarlyRatio),
        FIN: Math.min(1, 0.25 * sponsorRatio + 0.25 * contractsRatio + 0.25 * liquidityRatio + 0.25 * ordersRatio),
        OPS: Math.min(1, 0.40 * aiRatio + 0.30 * ordersRatio + 0.15 * workshopRatio + 0.15 * b2bRatio),
        MKT: Math.min(1, 0.50 * mktActionRatio + 0.25 * orbitaPubRatio + 0.15 * orbitaReadsRatio + 0.10 * brandReady)
    };
    const bars = {};
    for (const rk of ['CEO', 'TEC', 'FIN', 'OPS', 'MKT']) {
        const raw = Math.round(30 + 69 * (0.75 * opMerits[rk]) + 3 * (roleMedals[rk] || 0));
        bars[rk] = Math.min(99, Math.max(30, raw));
    }
    return { ige, bars, liquidityRatio, mktActionRatio, ordersRatio, workshopRatio, techRatio, contractsRatio };
}

test('v2.1.27 Servidor: api/gamification.php implementa escalones de los 5 roles con sumas de pesos = 1.00 y topes 99/100', () => {
    const fnSrc = extractComputeFn(read('api/gamification.php'));

    // Técnico: pendingVideoCount, tecEarlyRatio y Opción B (0.48 + 0.27 + 0.15 + 0.10 = 1.00) con fallback legacy v1/v2
    assert.match(fnSrc, /\$pendingVideoCount\s*=\s*0;/);
    assert.match(fnSrc, /\$tecEarlyRatio\s*=\s*min\(1\.0,/);
    assert.match(fnSrc, /min\(1\.0,\s*\(0\.48\s*\*\s*\$hRatio\)\s*\+\s*\(0\.27\s*\*\s*\$eRatio\)\s*\+\s*\(0\.15\s*\*\s*\$tecVideoRatio\)\s*\+\s*\(0\.10\s*\*\s*\$tecEarlyRatio\)\)/);
    assert.match(fnSrc, /min\(1\.0,\s*\(0\.58\s*\*\s*\$hRatio\)\s*\+\s*\(0\.32\s*\*\s*\$eRatio\)\s*\+\s*\(0\.10\s*\*\s*\$tecEarlyRatio\)\)/);

    // Económico: contratos EN_CURSO (0.35), campañas MKT ACTIVO como inversión productiva y liquidez con escudo balance > 0
    assert.match(fnSrc, /elseif\s*\(\$cSt\s*===\s*'EN_CURSO'\)\s*\$signedContracts\+\+;/);
    assert.match(fnSrc, /\$contractsRatio\s*=\s*min\(1\.0,\s*\(\$completedContracts\s*\+\s*\(0\.35\s*\*\s*\$signedContracts\)\)\s*\/\s*4\.0\)/);
    assert.match(fnSrc, /if\s*\(\$mcSt\s*===\s*'ACTIVO'\)/);
    assert.match(fnSrc, /\$effectiveCapital\s*=\s*\(\$bal\s*>\s*0\.0\)\s*\?\s*\(\$bal\s*\+\s*\(0\.60\s*\*\s*min\(600\.0,\s*\$approvedSpendEurV\)\)\)\s*:\s*0\.0;/);
    assert.match(fnSrc, /\$purchaseActivityFactor\s*=\s*\(\$effFormula\s*===\s*'v3_floor_p90'\)/);
    assert.match(fnSrc, /min\(1\.0,\s*\(0\.50\s*\*\s*min\(1\.0,\s*\$approvedPurchasesCount\s*\/\s*4\.0\)\)\s*\+\s*\(0\.50\s*\*\s*min\(1\.0,\s*\$approvedSpendEurV\s*\/\s*600\.0\)\)\)/);
    assert.match(fnSrc, /min\(1\.0,\s*max\(\$approvedPurchasesCount\s*\/\s*3\.0,\s*\$approvedSpendEurV\s*\/\s*300\.0\)\)/);
    assert.match(fnSrc, /\$liquidityRatio\s*=\s*\(\$hasFirstPurchase\s*&&\s*\$bal\s*>\s*0\.0\)/);

    // Marca: 3 escalones (0.20 + 0.25 + 0.55 = 1.00) con cobertura /4.0 y reequilibrio Propuesta A (v2.1.54)
    assert.match(fnSrc, /\$mktCampStep\s*=\s*\$activeMktCampaigns\s*>=\s*2\s*\?\s*0\.20/);
    assert.match(fnSrc, /\$mktExecStep\s*=\s*0\.25\s*\*\s*min\(1\.0,\s*\$mktSubmittedCnt\s*\/\s*4\.0\)/);
    assert.match(fnSrc, /\$mktGradeStep\s*=\s*\$mktCnt\s*>\s*0\s*\?\s*\(0\.55\s*\*.*min\(1\.0,\s*\$mktCnt\s*\/\s*4\.0\)/);
    assert.match(fnSrc, /'MKT'\s*=>\s*min\(1\.0,\s*\(0\.50\s*\*\s*\$mktActionRatio\)\s*\+\s*\(0\.25\s*\*\s*\$orbitaPubRatio\)\s*\+\s*\(0\.15\s*\*\s*\$orbitaReadsRatio\)\s*\+\s*\(0\.10\s*\*\s*\$mktBrandReady\)\)/);

    // Operaciones + Hoja de Taller en Cultura (0.35 + 0.22 + 0.18 + 0.15 + 0.10 = 1.00)
    assert.match(fnSrc, /\$ordersWeighted\s*=\s*\$ordersClean\s*\+\s*\(0\.50\s*\*\s*\$ordersApprovedPending\)/);
    assert.match(fnSrc, /\$workshopRatio\s*=/);
    assert.match(fnSrc, /\$opsWorkshopRatio\s*=\s*min\(1\.0,\s*\(0\.65\s*\*\s*\$ordersRatio\)\s*\+\s*\(0\.35\s*\*\s*\$workshopRatio\)\)/);
    assert.match(fnSrc, /\$cultureRatio\s*=\s*min\(1\.0,\s*\(0\.35\s*\*\s*\$medalsRatio\)\s*\+\s*\(0\.22\s*\*\s*\$punctualityRatio\)\s*\+\s*\(0\.18\s*\*\s*\$aiRatio\)\s*\+\s*\(0\.15\s*\*\s*\$opsWorkshopRatio\)\s*\+\s*\(0\.10\s*\*\s*\$b2bRatio\)\)/);

    // Clamps duros mantenidos
    assert.match(fnSrc, /min\(99,\s*max\(30,\s*\$rawScorePriv\)\)/);
    assert.match(fnSrc, /max\(0\.0,\s*min\(100\.0,\s*\$rawIgePrivate\s*-\s*\$penaltyPts\)\)/);
});

test('v2.1.27 UI Coordinación: openIgeBreakdownModal muestra campañas, contratos en curso, hitos y taller/órdenes', () => {
    const js = read('js/ui-docente-management.js');
    assert.match(js, /pendingVideoFlights/);
    assert.match(js, /tecEarlyRatio/);
    assert.match(js, /signedContracts/);
    assert.match(js, /activeMktCampaigns/);
    assert.match(js, /opsWorkshopRatio/);
});

test('v2.1.27 Regresión funcional: las acciones de los 5 roles suben su barra e IGE sin superar 99/100 y respetan números rojos', () => {
    const base = evalMetricsMirror({ balance: 1000 });

    // 1. FIN: aprobar compra (baja saldo a 850, pero orden APROBADO_FINANZAS de 150 €v)
    const finApproved = evalMetricsMirror({
        balance: 850,
        orders: [{ status: 'APROBADO_FINANZAS', total: 150 }]
    });
    assert.ok(finApproved.bars.FIN > base.bars.FIN, 'Aprobar compra debe subir la barra de FIN');
    assert.ok(finApproved.ige > base.ige, 'Aprobar compra debe subir el IGE');

    // 2. MKT + FIN: comprar campaña ACTIVO -> ejecutar acción -> calificar acción
    const mktBought = evalMetricsMirror({
        balance: 625,
        campaigns: [{ status: 'ACTIVO', price: 375, executedActions: [] }]
    });
    assert.ok(mktBought.bars.MKT > base.bars.MKT, 'Comprar campaña ACTIVO debe subir la barra de MKT');
    assert.ok(mktBought.bars.FIN > base.bars.FIN, 'Aprobar campaña ACTIVO debe subir la barra de FIN');
    assert.ok(mktBought.ige > base.ige, 'Comprar campaña ACTIVO debe subir el IGE');

    const mktExecuted = evalMetricsMirror({
        balance: 625,
        campaigns: [{ status: 'ACTIVO', price: 375, executedActions: [{ status: 'VALIDADO_CEO' }] }]
    });
    assert.ok(mktExecuted.bars.MKT > mktBought.bars.MKT, 'Ejecutar acción MKT debe subir la barra de MKT');
    assert.ok(mktExecuted.ige > mktBought.ige, 'Ejecutar acción MKT debe subir el IGE');

    const mktGraded = evalMetricsMirror({
        balance: 625,
        campaigns: [{ status: 'ACTIVO', price: 375, executedActions: [{ status: 'APROBADO_DOCENTE', teacherScore: 9 }] }]
    });
    assert.ok(mktGraded.bars.MKT > mktExecuted.bars.MKT, 'Calificar acción MKT debe subir la barra de MKT');
    assert.ok(mktGraded.ige > mktExecuted.ige, 'Calificar acción MKT debe subir el IGE');

    // 3. CEO: firmar contrato -> cumplir contrato -> incumplir contrato
    const ceoSigned = evalMetricsMirror({
        balance: 1000,
        contracts: { I: { status: 'EN_CURSO' } }
    });
    assert.ok(ceoSigned.bars.CEO > base.bars.CEO, 'Firmar contrato debe subir la barra de CEO');
    assert.ok(ceoSigned.bars.FIN > base.bars.FIN, 'Firmar contrato debe subir la barra de FIN');
    assert.ok(ceoSigned.ige > base.ige, 'Firmar contrato debe subir el IGE');

    const ceoDone = evalMetricsMirror({
        balance: 1000,
        contracts: { I: { status: 'CUMPLIDO' } }
    });
    assert.ok(ceoDone.bars.CEO > ceoSigned.bars.CEO, 'Cumplir contrato debe subir aún más la barra de CEO');
    assert.ok(ceoDone.ige > ceoSigned.ige, 'Cumplir contrato debe subir aún más el IGE');

    const ceoFailed = evalMetricsMirror({
        balance: 1000,
        contracts: { I: { status: 'NO_CUMPLIDO' } },
        penaltyPts: 3
    });
    assert.ok(ceoFailed.ige < ceoSigned.ige, 'Incumplir contrato debe retirar el avance y aplicar penalización');

    // 4. TEC: BOM + preliminar + vuelo pendiente con vídeo Drive válido
    const tecActive = evalMetricsMirror({
        balance: 850,
        bomFloor: 150,
        hasPrelim: true,
        flights: [{ verified: false, videoUrl: 'https://drive.google.com/file/d/1AbCdEfGhIjKlMnOpQr/view' }]
    });
    assert.ok(tecActive.bars.TEC > base.bars.TEC, 'Hitos y vuelo con vídeo pendiente deben subir la barra de TEC');
    assert.ok(tecActive.ige > base.ige, 'Hitos y vuelo con vídeo pendiente deben subir el IGE');

    // 5. OPS: recepción de orden + iteración de Hoja de Taller
    const opsStep1 = evalMetricsMirror({
        balance: 850,
        orders: [{ status: 'APROBADO_FINANZAS', total: 150 }]
    });
    const opsStep2 = evalMetricsMirror({
        balance: 850,
        orders: [{ status: 'EJECUTADO', total: 150 }],
        hojaHistoryLen: 2
    });
    assert.ok(opsStep2.bars.OPS > opsStep1.bars.OPS, 'Recepcionar orden e iterar Hoja de Taller debe subir la barra de OPS');
    assert.ok(opsStep2.ige > opsStep1.ige, 'Recepcionar orden e iterar Hoja de Taller debe subir el IGE');

    // 6. Números rojos: balance <= 0 -> liquidityRatio = 0
    const redZero = evalMetricsMirror({
        balance: 0,
        orders: [{ status: 'EJECUTADO', total: 400 }],
        campaigns: [{ status: 'ACTIVO', price: 375 }]
    });
    assert.equal(redZero.liquidityRatio, 0, 'Con saldo 0 la liquidez debe ser 0');
    const redNeg = evalMetricsMirror({
        balance: -50,
        orders: [{ status: 'EJECUTADO', total: 400 }]
    });
    assert.equal(redNeg.liquidityRatio, 0, 'Con saldo negativo la liquidez debe ser 0');

    // 7. Topes duros y anti-spam bajo saturación extrema
    const saturated = evalMetricsMirror({
        balance: 50000,
        orders: Array.from({ length: 25 }, () => ({ status: 'EJECUTADO', total: 500 })),
        campaigns: Array.from({ length: 10 }, () => ({
            status: 'ACTIVO',
            price: 550,
            executedActions: Array.from({ length: 5 }, () => ({ status: 'APROBADO_DOCENTE', teacherScore: 10 }))
        })),
        contracts: { I: { status: 'CUMPLIDO' }, II: { status: 'CUMPLIDO' }, III: { status: 'CUMPLIDO' }, IV: { status: 'CUMPLIDO' } },
        flights: Array.from({ length: 10 }, () => ({
            verified: true,
            videoUrl: 'https://drive.google.com/file/d/1AbCdEfGhIjKlMnOpQr/view',
            heightVerifiedMm: 60000,
            costVerifiedEurV: 100
        })),
        bomFloor: 200,
        hasPrelim: true,
        hojaHistoryLen: 5,
        hojaDelivered: true,
        sponsorTier: 'ORO',
        aiCount: 30,
        medalsRatio: 1,
        punctualityRatio: 1,
        b2bOps: 10,
        prPubCount: 5,
        orbitaReads: 50,
        brandReady: 1,
        acadBySubject: { FYQ: 10, ECO: 10, LYE: 10, LEN: 10, MAT: 10, ING: 10 },
        roleMedals: { CEO: 5, TEC: 5, FIN: 5, OPS: 5, MKT: 5 }
    });
    assert.ok(saturated.ige >= 0 && saturated.ige <= 100, `IGE saturado (${saturated.ige}) no puede superar 100`);
    for (const [rk, val] of Object.entries(saturated.bars)) {
        assert.ok(val >= 30 && val <= 99, `Barra ${rk} (${val}) debe estar en [30, 99]`);
    }

    // Regresión v2.1.54 (Propuesta A): alumno de MKT muy activo en Fase I sin campaña queda en Cian (< 65), no Oro
    const mktPhase1NoCamp = evalMetricsMirror({
        balance: 2400,
        brandReady: 1,
        orbitaReads: 10,
        prPubCount: 1,
        roleMedals: { MKT: 2 }
    });
    assert.ok(mktPhase1NoCamp.bars.MKT < 65, `MKT en Fase I sin campaña debe quedar < 65 (Cian), obtenido: ${mktPhase1NoCamp.bars.MKT}`);
});
