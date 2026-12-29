// tests/unit/tanda3-alumnos-paridad.test.mjs
// Tanda T3 (Plan de Auditoría de Bugs post v2.1.00 — Sesión 2: Vistas de Alumnos y Paridad):
// T3-01..T3-07 + regresiones pendientes de Sesión 2 (test.todo hasta su corrección en Tanda 8B).

import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { createMarsketContext, ROOT_DIR } from '../helpers/marsket-vm.mjs';

const read = (rel) => fs.readFileSync(path.join(ROOT_DIR, rel), 'utf8');

function extractBlock(source, marker, length = 3500) {
    const idx = source.indexOf(marker);
    assert.notEqual(idx, -1, `No se encontró el marcador ${marker}`);
    return source.slice(idx, idx + length);
}

// ---------------------------------------------------------------------------
// T3-01: Corte Brent 72 h (L/X/V 08:00 Europe/Madrid) y expiración en pedidos B2C
// ---------------------------------------------------------------------------
test('T3-01: Corte Brent 72h (L/X/V 08:00 Europe/Madrid) congela precio vigente y recalcula al expirar excluyendo CUST-', () => {
    const phpGamif = read('api/gamification.php');
    const brentSessBlock = extractBlock(phpGamif, 'function getBrentSessionKeyServer(', 900);
    assert.equal(brentSessBlock.includes('getMadridDateTime('), true);
    assert.equal(brentSessBlock.includes('[1, 3, 5]'), true);
    assert.equal(brentSessBlock.includes('$hour < 8'), true);

    const phpIndex = read('api/index.php');
    const createB2cBlock = extractBlock(phpIndex, "case 'CREATE_B2C_ORDER':", 8000);
    assert.equal(createB2cBlock.includes('72 * 3600 * 1000'), true);
    const approveB2cBlock = extractBlock(phpIndex, "case 'APPROVE_B2C_ORDER':", 6000);
    assert.equal(approveB2cBlock.includes('$now > $lockUntilApp'), true);

    const ctx = createMarsketContext();
    const { state, ui } = ctx;
    state.user = { admin: false, coId: 'CO-T301', role: 'FINANZAS' };
    state.data.config = {
        ...state.data.config,
        featureFlags: { brent: 'all', medals: 'off', cards: 'off', league: 'off' },
        brent: { enabled: true, baseUsd: 80, currentUsd: 88, mode: 'capped15' }
    };
    state.data.catalog = [
        { id: 'O03', name: 'Punta PET', price: 100, category: 'Estructural' },
        { id: 'CUST-1', name: '[ESP] Tobera', price: 50, category: 'I+D Local' }
    ];
    const co = { id: 'CO-T301', classGroup: 'A', isTestCompany: false };
    const items = [
        { id: 'O03', name: 'Punta PET', price: 100, qty: 1 },
        { id: 'CUST-1', name: '[ESP] Tobera', price: 50, qty: 1 }
    ];

    const activeLock = ui._getEffectiveB2COrderPricing(
        { id: '001', type: 'B2C_ORDER', total: 150, priceLockUntil: Date.now() + 3600000, items },
        co
    );
    assert.equal(activeLock.expired, false);
    assert.equal(activeLock.effectiveTotal, 150);

    const expiredLock = ui._getEffectiveB2COrderPricing(
        { id: '002', type: 'B2C_ORDER', total: 150, priceLockUntil: Date.now() - 1000, items },
        co
    );
    assert.equal(expiredLock.expired, true);
    // O03 sube +10% (100 -> 110); CUST-1 queda excluido en 50 -> total 160
    assert.equal(expiredLock.effectiveTotal, 160);
});

test('T3-01b [S2-MED-06]: gamification.getNextBrentSessionLabel calcula próximo corte L/X/V 08:00 en Europe/Madrid sin desfase DST de 86400000 ms ni huso local', () => {
    const gJs = read('js/gamification.js');
    const fnBlock = extractBlock(gJs, 'getNextBrentSessionLabel()', 900);
    assert.equal(fnBlock.includes("timeZone: 'Europe/Madrid'"), true);
    assert.equal(fnBlock.includes('86400000'), false);

    const ctx = createMarsketContext();
    const label = ctx.gamification.getNextBrentSessionLabel();
    assert.match(label, /^(Lun|Mié|Vie) 08:00$/);
});
test('T3-01c [S2-MED-07 / Ola 2]: ui.modalCheckout bloquea siempre por límite de 2 pedidos B2C pendientes en Finanzas (con o sin Brent)', () => {
    const finJs = read('js/ui-empresa-finance.js');
    assert.equal(finJs.includes("o.type === 'B2C_ORDER' && o.status === 'PENDIENTE_FINANZAS'"), true);
    assert.equal(finJs.includes('const maxPendingB2CReached = pendingB2CCount >= 2;'), true);
    const mktJs = read('js/ui-empresa-market.js');
    assert.equal(mktJs.includes('fb > 0 &&'), false);
    assert.equal(mktJs.includes('freeBalMkt > 0'), false);
    assert.equal(finJs.includes("state.executeB2BAction('CLAIM_B2B_OFFER'"), true);
});

// ---------------------------------------------------------------------------
// T3-02: Ventanas de contratos (config.contractWindows) y prórroga individual atómica
// ---------------------------------------------------------------------------
test('T3-02: Ventanas de contratos (config.contractWindows) y prórroga individual SET_CONTRACT_WINDOW_OVERRIDE en cliente y servidor', () => {
    const ctx = createMarsketContext();
    const { state } = ctx;
    state.data.config = {
        ...state.data.config,
        contractWindows: {
            I: { openDate: '2020-01-01T00:00', closeDate: '2020-01-02T23:59', bypassBudget: false }
        }
    };
    const co = { id: 'CO-T302', deliverables: {}, contractWindowOverrides: {} };

    // Ventana cerrada sin prórroga
    assert.equal(state.isContractSelectionWindowOpen('I', co), false);

    // Prórroga activa pero sin Presupuesto Inicial ni bypassBudget
    co.contractWindowOverrides = { I: { until: Date.now() + 3600000, bypassBudget: false } };
    assert.equal(state.isContractSelectionWindowOpen('I', co), false);

    // Prórroga con bypassBudget: true
    co.contractWindowOverrides.I.bypassBudget = true;
    assert.equal(state.isContractSelectionWindowOpen('I', co), true);

    // Prórroga sin bypassBudget pero con Presupuesto Inicial entregado al docente
    co.contractWindowOverrides.I.bypassBudget = false;
    co.deliverables.budgetInitial = {
        status: 'DELIVERED_TO_TEACHER',
        driveUrl: 'https://docs.google.com/document/d/1AbCdEfGhIjKlMnOpQr/edit'
    };
    assert.equal(state.isContractSelectionWindowOpen('I', co), true);

    // Al revocar prórroga (until: 0) vuelve a cerrarse
    co.contractWindowOverrides.I.until = 0;
    assert.equal(state.isContractSelectionWindowOpen('I', co), false);

    // Ventana global abierta con bypassBudget: true sin Presupuesto Inicial
    const coNoBudget = { id: 'CO-T302B', deliverables: {}, contractWindowOverrides: {} };
    state.data.config.contractWindows.I = {
        openDate: new Date(Date.now() - 3600000).toISOString(),
        closeDate: new Date(Date.now() + 3600000).toISOString(),
        bypassBudget: true
    };
    assert.equal(state.isContractSelectionWindowOpen('I', coNoBudget), true);

    const phpIndex = read('api/index.php');
    const overrideBlock = extractBlock(phpIndex, "case 'SET_CONTRACT_WINDOW_OVERRIDE':", 1800);
    assert.equal(overrideBlock.includes('!$isCoord'), true);
    assert.equal(overrideBlock.includes("'COORD_ONLY'"), true);
    const signWinBlock = extractBlock(phpIndex, 'function checkContractSignWindowServer(', 3200);
    assert.equal(signWinBlock.includes('contractWindowOverrides'), true);
    assert.equal(signWinBlock.includes('bypassBudget'), true);
});

// ---------------------------------------------------------------------------
// T3-03: Cierre de plazo a medianoche Europe/Madrid sin desfase UTC (CET/CEST)
// ---------------------------------------------------------------------------
test('T3-03: _getContractDeadlineMs cierra a 23:59:59.999 Europe/Madrid tanto en invierno (CET) como en verano (CEST)', () => {
    const ctx = createMarsketContext();
    const { gamification } = ctx;

    const winterMs = gamification._getContractDeadlineMs('brandIdentity_dec', {
        deliverableSchedule: { brandIdentity_dec: { dueDate: '2026-12-15' } }
    });
    assert.equal(winterMs, Date.UTC(2026, 11, 15, 22, 59, 59, 999));

    const summerMs = gamification._getContractDeadlineMs('businessModelCanvas', {
        deliverableSchedule: { businessModelCanvas: { dueDate: '2027-04-23' } }
    });
    assert.equal(summerMs, Date.UTC(2027, 3, 23, 21, 59, 59, 999));

    const phpContracts = read('api/contracts.php');
    const srvDlBlock = extractBlock(phpContracts, 'function getContractDeliverableDeadlineMsServer(', 2200);
    assert.equal(srvDlBlock.includes("new \\DateTimeZone('Europe/Madrid')"), true);
    assert.equal(srvDlBlock.includes("T23:59:59"), true);
    assert.equal(srvDlBlock.includes('* 1000 + 999'), true);
});

test('T3-03b [S2-MED-06]: ui.getDeliverableDeadlineTs, ui.getDeadlineStatus e isContractSelectionWindowOpen interpretan YYYY-MM-DD al cierre 23:59:59 Europe/Madrid sin caer en 00:00 UTC', () => {
    const ctx = createMarsketContext();
    const { state, ui } = ctx;
    state.data = { config: { deliverableSchedule: { brandIdentity_dec: { deadline: '2026-12-15' } } } };
    const tsWinter = ui.getDeliverableDeadlineTs({ key: 'brandIdentity_dec', defaultDate: '2026-12-15' });
    // 2026-12-15 23:59:59.999 Europe/Madrid (UTC+1) === 22:59:59.999 UTC
    assert.equal(tsWinter, Date.UTC(2026, 11, 15, 22, 59, 59, 999));

    const tsSummer = state._parseMadridDateMs('2027-04-23', true);
    // 2027-04-23 23:59:59.999 Europe/Madrid (UTC+2 CEST) === 21:59:59.999 UTC
    assert.equal(tsSummer, Date.UTC(2027, 3, 23, 21, 59, 59, 999));

    const coreJs = read('js/ui-core.js');
    const dlStBlock = extractBlock(coreJs, 'getDeadlineStatus(', 800);
    assert.equal(dlStBlock.includes('_parseMadridDateMs'), true);
});
test('T3-03c [S1-ALTO-09 / S2-MED-03]: _getContractDeadlineMs y getContractDeliverableDeadlineMsServer leen deliverableSchedule[dk].deadline y config.deadlines[dk] además de cierre Fase III en F3-C05 y F4-C05 sin ponderada', () => {
    const ctx = createMarsketContext();
    const { gamification, CONTRACTS_CATALOG_DEF } = ctx;

    const msSched = gamification._getContractDeadlineMs('budgetPostProto', {
        deliverableSchedule: { budgetPostProto: { deadline: '2027-02-20' } }
    });
    assert.equal(msSched, Date.UTC(2027, 1, 20, 22, 59, 59, 999));

    const msDeadlines = gamification._getContractDeadlineMs('brandIdentity_dec', {
        deadlines: { brandIdentity_dec: '2026-12-18' }
    });
    assert.equal(msDeadlines, Date.UTC(2026, 11, 18, 22, 59, 59, 999));

    const msPhase3 = gamification._getContractDeadlineMs('phase3Close', {
        phaseDeadlines: { III: { closeDate: '2027-04-02T23:59' } }
    });
    assert.equal(msPhase3, Date.UTC(2027, 3, 2, 21, 59, 59, 999));

    // F4-C05 filtra solo acciones APROBADO_DOCENTE y retira "ponderada" del texto
    const f4c05 = CONTRACTS_CATALOG_DEF.find(c => c.id === 'F4-C05');
    assert.equal(f4c05.requirements.toLowerCase().includes('ponderada'), false);

    const coF4 = {
        id: 'CO-F4C05',
        contracts: { IV: { contractId: 'F4-C05', status: 'EN_CURSO' } },
        marketingCampaigns: [{
            packageId: 'MK-SAT',
            status: 'APROBADO',
            executedActions: [
                { status: 'APROBADO_DOCENTE', teacherScore: 9 },
                { status: 'APROBADO_DOCENTE', teacherScore: 9 },
                { status: 'APROBADO_DOCENTE', teacherScore: 9 },
                { status: 'RECHAZADO_DOCENTE', teacherScore: 2 }
            ]
        }]
    };
    const resF4 = gamification.evaluateContractProgress(coF4, 'CO-F4C05', 'IV', { config: {} });
    assert.equal(resF4.met, true);
});

// ---------------------------------------------------------------------------
// T3-04: Medalla SEC_02 (>= 8 vuelos verificados F2+F3) rechazando URLs repetidas
// ---------------------------------------------------------------------------
test('T3-04: SEC_02 exige >= 8 vuelos verificados F2+F3 con vídeo Drive único y rechaza variantes repetidas', () => {
    const ctx = createMarsketContext();
    const { gamification } = ctx;

    const sameVariants = [
        'https://drive.google.com/file/d/1VidAlpha1234567/view',
        'https://drive.google.com/file/d/1VidAlpha1234567/edit?usp=sharing',
        'https://drive.google.com/open?id=1VidAlpha1234567',
        'https://drive.google.com/file/d/1vidalpha1234567/preview'
    ];
    const normSet = new Set(sameVariants.map((u) => gamification.normalizeDriveUrl(u)));
    assert.equal(normSet.size, 1);
    assert.equal(Array.from(normSet)[0], 'drive:1vidalpha1234567');

    // 10 vuelos con solo 7 IDs únicos -> no alcanza 8
    const sevenIds = [1, 2, 3, 4, 5, 6, 7, 1, 2, 3].map(
        (i) => `https://drive.google.com/file/d/1VidUnique000000${i}/view`
    );
    assert.equal(new Set(sevenIds.map((u) => gamification.normalizeDriveUrl(u))).size, 7);

    // 8 IDs únicos -> cumple >= 8
    const eightIds = [1, 2, 3, 4, 5, 6, 7, 8].map(
        (i) => `https://drive.google.com/file/d/1VidUnique000000${i}/view`
    );
    assert.equal(new Set(eightIds.map((u) => gamification.normalizeDriveUrl(u))).size, 8);

    const phpGamif = read('api/gamification.php');
    const sec02Block = extractBlock(phpGamif, '$uniqueVerifiedVideosF23 = [];', 1200);
    assert.equal(sec02Block.includes('normalizeDriveUrlServer('), true);
    assert.equal(sec02Block.includes("\$ftPh === 'II' || \$ftPh === 'III'"), true);
    assert.equal(phpGamif.includes("count(\$uniqueVerifiedVideosF23) >= 8"), true);
});

test('T3-04b [S2-MED-03]: gamification.evaluateContractProgress (F1-C04 y F2-C03) reutiliza normalizeDriveUrl para no colapsar enlaces open?id= distintos a 1', () => {
    const ctx = createMarsketContext();
    const { gamification } = ctx;
    const co = {
        id: 'CO-T304B',
        contracts: { II: { contractId: 'F2-C03', status: 'EN_CURSO' } },
        flightTests: [
            { verified: true, phase: 'II', videoUrl: 'https://drive.google.com/open?id=1VideoAlpha000001' },
            { verified: true, phase: 'II', videoUrl: 'https://drive.google.com/open?id=1VideoBeta0000002' }
        ]
    };
    const res = gamification.evaluateContractProgress(co, 'CO-T304B', 'II', { config: {} });
    assert.equal(res.met, true);
    assert.equal(res.progressText.includes('2/2'), true);
    assert.equal(gamification._isValidDriveUrl('https://slides.google.com/presentation/d/abc/edit'), false);
});

// ---------------------------------------------------------------------------
// T3-05: Suelo de coste max(costEurV, bomCost) y congelación tras VERIFY_FLIGHT
// ---------------------------------------------------------------------------
test('T3-05: Banco de Pruebas exige costEurV >= bomCost y congela vuelo verificado en Banco I+D frente a subidas posteriores del BOM', () => {
    const ctx = createMarsketContext();
    const { state, ui } = ctx;
    state.user = { admin: false, coId: 'CO-T305', role: 'TECNICO' };

    const co = {
        id: 'CO-T305',
        name: 'AeroTest',
        classGroup: 'A',
        launchLicense: { status: 'APROBADA' },
        bom: ['001-0'],
        orders: [
            {
                id: '001',
                status: 'EJECUTADO',
                items: [
                    { id: 'O03', name: 'Punta PET', price: 60, qty: 1, executed: true },
                    { id: 'E01', name: 'Válvula', price: 50, qty: 1, executed: true }
                ]
            }
        ],
        flightTests: []
    };
    state.data.companies = { 'CO-T305': co };
    assert.equal(state.calculateBomCost(co), 60);

    const fields = {
        'ft-bottle': { value: 'PET 1.5L Lisa Cilíndrica' },
        'ft-nahco3': { value: '10' },
        'ft-vinegar': { value: '150' },
        'ft-cost': { value: '40' },
        'ft-height-mm': { value: '9000' },
        'ft-video-url': { value: '' },
        'ft-acid-conc': { value: '5' },
        'ft-trig-h1': { value: '' },
        'ft-trig-h2': { value: '' },
        'ft-video-perm-check': { checked: false }
    };
    ctx.document.getElementById = (id) => fields[id] || null;
    const notes = [];
    ui.notify = (msg, type) => notes.push({ msg: String(msg), type: String(type || 'info') });
    ui.confirmAction = (_t, _m, cb) => { if (typeof cb === 'function') cb(); };
    ui.render = () => {};
    state.save = () => {};
    state.pushToCloud = async () => true;

    // Rechaza coste inferior al BOM (40 < 60)
    ui.submitFlightTest();
    assert.equal(co.flightTests.length, 0);
    assert.equal(notes.some((n) => n.msg.includes('60.00')), true);

    // Acepta coste igual al BOM (60) -> E = 9000 / 60 = 150
    fields['ft-cost'].value = '60';
    ui.submitFlightTest();
    assert.equal(co.flightTests.length, 1);
    assert.equal(co.flightTests[0].costEurV, 60);
    assert.equal(co.flightTests[0].efficiency, 150);

    // Docente verifica el vuelo y luego el equipo añade otra pieza al BOM (60 -> 110 €v)
    const flId = co.flightTests[0].id;
    co.flightTests[0].verified = true;
    co.flightTests[0].heightVerifiedMm = 9000;
    co.flightTests[0].costVerifiedEurV = 60;
    co.bom.push('001-1');
    assert.equal(state.calculateBomCost(co), 110);

    // Vuelo verificado es inmutable para el alumno en editar, vídeo y borrar
    ui.saveEditedFlightTest(flId);
    ui.saveFlightVideo(flId);
    ui.deleteFlightTest(flId);
    assert.equal(co.flightTests.length, 1);

    // El Banco I+D del alumno sigue mostrando 60.00 y 150.00 congelados
    let techHtml = '';
    const vp = {
        innerHTML: '',
        appendChild: (node) => { techHtml += String(node?.innerHTML || ''); }
    };
    ui.viewTech(vp);
    assert.equal(techHtml.includes('60.00'), true);
    assert.equal(techHtml.includes('150.00'), true);
});

test('T3-05b [S2-ALTO-02]: computeAllCardMetricsServer, evaluateAchievementsServer, vipStartups, ui-docente-eval y ui-orbita respetan costVerifiedEurV congelado sin sobreescribirlo con ampliaciones posteriores del BOM', () => {
    const phpGamif = read('api/gamification.php');
    const achBlock = extractBlock(phpGamif, '$bomFloor = calculateBomCostServer($co);', 1200);
    assert.equal(achBlock.includes('$c = ($verC > 0.0) ? $verC : max((float)($ft[\'costEurV\'] ?? 0), $bomFloor);'), true);

    const cardBlock = extractBlock(phpGamif, '$bomFloor = calculateBomCostServer($co);', 900);
    assert.equal(cardBlock.includes('costVerifiedEurV'), true);
    const secondCardIdx = phpGamif.indexOf('$flightStatsByCo = [];');
    assert.notEqual(secondCardIdx, -1);
    const cardSlice = phpGamif.slice(secondCardIdx, secondCardIdx + 1200);
    assert.equal(cardSlice.includes('$c = ($verC > 0.0) ? $verC : max((float)($ft[\'costEurV\'] ?? 0), $bomFloor);'), true);

    const phpIndex = read('api/index.php');
    const vipBlock = extractBlock(phpIndex, '$bomFloorVip = calculateBomCostServer($vCo);', 900);
    assert.equal(vipBlock.includes('$c = ($verC > 0.0) ? $verC : max((float)($ft[\'costEurV\'] ?? 0), $bomFloorVip);'), true);
    const vfPreserve = extractBlock(phpIndex, 'if ($wasAlreadyVerified && $verifyFlag', 500);
    assert.equal(vfPreserve.includes('!$hasExplicitHVer'), false);

    const evalJs = read('js/ui-docente-eval.js');
    assert.equal(evalJs.includes('const cEff = f.verified ? (verCost > 0 ? verCost : Math.max(cDecl, bomCost))'), true);
    assert.equal(evalJs.includes('const cVal = f.verified ? (verCost > 0 ? verCost : Math.max(cDecl, bomCostEv))'), true);

    const orbJs = read('js/ui-orbita.js');
    assert.equal(orbJs.includes('const c = verC > 0 ? verC : Math.max('), true);
});

// ---------------------------------------------------------------------------
// T3-06: Privacidad Opción A en Cartas Oficiales (propia vs rival vs VIP-0000)
// ---------------------------------------------------------------------------
test('T3-06: Privacidad Opción A en Cartas muestra reverso y exacto a la propia empresa y los oculta a rivales y VIP-0000', () => {
    const phpGamif = read('api/gamification.php');
    assert.equal(phpGamif.includes("\$canShowAcadPublic = true;"), true);
    assert.equal(phpGamif.includes('round($valPubRaw / 5.0) * 5'), true);

    const ctx = createMarsketContext();
    const { state, ui } = ctx;
    state.data.config = {
        ...state.data.config,
        featureFlags: { cards: 'all', medals: 'all', league: 'all', brent: 'off' }
    };
    state.data.companies = {
        'CO-OWN': {
            id: 'CO-OWN',
            name: 'NovaRocket',
            classGroup: 'A',
            achievements: { CEO_01: { earnedAt: Date.now(), count: 1 } },
            achievementsRadar: [{ dept: 'FIN', near: true }],
            cardMetrics: {
                tier: 3,
                ige: 74.3,
                igePublic: 68.5,
                medalsCount: 4,
                activeMedalsTotal: 32,
                bars: { CEO: 62, TEC: 71, FIN: 59, OPS: 64, MKT: 60 },
                blockedByDept: { targetTier: 'ÉLITE', requiredBar: 72, depts: ['FIN'] }
            }
        },
        'CO-RIVAL': { id: 'CO-RIVAL', name: 'Rival', classGroup: 'A' }
    };

    let lastModalHtml = '';
    ui.showModal = (_title, html) => { lastModalHtml = String(html || ''); };
    ui.notify = () => {};

    // 1. Propia empresa: ve IGE exacto (74.3), reverso VITRINA, blockedByDept y radar
    state.user = { admin: false, isVip: false, coId: 'CO-OWN', role: 'CEO' };
    ui.openCompanyCardModal('CO-OWN', true);
    assert.equal(ui._cardModalAllowBack, true);
    assert.equal(lastModalHtml.includes('74.3'), true);
    assert.equal(lastModalHtml.includes('VITRINA'), true);
    assert.equal(lastModalHtml.includes('retenido: sube'), true);
    assert.equal(lastModalHtml.includes('Medalla cerca de desbloquear'), true);

    // 2. Rival y VIP-0000 intentando forzar allowBack=true: solo igePublic (68.5), sin VITRINA/radar ni PDF
    let openCalled = 0;
    ctx.window.open = () => { openCalled++; return null; };
    for (const viewer of [
        { admin: false, isVip: false, coId: 'CO-RIVAL', role: 'CEO' },
        { admin: false, isVip: true, coId: null, role: 'VIP' }
    ]) {
        state.user = viewer;
        lastModalHtml = '';
        ui.openCompanyCardModal('CO-OWN', true);
        assert.equal(ui._cardModalAllowBack, false);
        assert.equal(lastModalHtml.includes('68.5'), true);
        assert.equal(lastModalHtml.includes('74.3'), false);
        assert.equal(lastModalHtml.includes('VITRINA'), false);
        assert.equal(lastModalHtml.includes('retenido: sube'), false);
        assert.equal(lastModalHtml.includes('Señal (&gt;=70%)'), false);
        ui.exportCompanyCardPDF('CO-OWN');
    }
    assert.equal(openCalled, 0);
});

test('T3-06b [S2-MED-02]: computeAllCardMetricsServer calcula $tierPub sobre barras sin redondear ($valPubRaw) para no degradar barra 72 a ORO ni promover 43-44 a CIAN', () => {
    const phpGamif = read('api/gamification.php');
    const tierBlock = extractBlock(phpGamif, '$barsPubRaw = [];', 1100);
    assert.equal(tierBlock.includes('$barsPubRaw[$rk] = (int)$valPubRaw;'), true);
    assert.equal(tierBlock.includes('$tierPub = computeTierFromIgeAndBarsServer($igePublic, $barsPubRaw);'), true);

    const coreJs = read('js/ui-empresa-core.js');
    assert.equal(coreJs.includes('cm.tierPublic ?? cm.tier ?? 1'), true);
    assert.equal(coreJs.includes('IGE Púb.'), true);

    const mgmtJs = read('js/ui-docente-management.js');
    assert.equal(mgmtJs.includes('const ige = Number(cm.ige ?? cm.igePublic ?? 0);'), true);
});

// ---------------------------------------------------------------------------
// T3-07: Auto-escalado ⚡ Elevado por plazo (< 24 h) y micro-recordatorios en «Hoy te toca»
// ---------------------------------------------------------------------------
test('T3-07: Auto-escalado ⚡ Elevado por plazo (< 24 h en SUBMITTED_TO_CEO con Drive válido) y preservación LWW/UI', () => {
    const phpIndex = read('api/index.php');
    const autoFn = extractBlock(phpIndex, 'function autoEscalateCompanyDeliverablesServer(', 6000);
    assert.equal(autoFn.includes("!== 'SUBMITTED_TO_CEO'"), true);
    assert.equal(autoFn.includes('isValidDriveUrlServer($driveUrl)'), true);
    assert.equal(autoFn.includes('isDeliverableUnlockedServer($docKey, $co, $config, $nowMs)'), true);
    assert.equal(autoFn.includes('parseMadridDeadlineMsServer($schedDl)'), true);
    assert.equal(autoFn.includes('($dlMs - $nowMs) >= 86400000'), true);
    assert.equal(autoFn.includes("'DELIVERED_TO_TEACHER'"), true);
    assert.equal(autoFn.includes("'autoEscalatedByDeadline'] = true"), true);
    assert.equal(autoFn.includes('AUTO-ESC-'), true);
    assert.equal(autoFn.includes('syncCompanyLenDeliverablesServer('), true);

    const maybeFn = extractBlock(phpIndex, 'function maybeAutoEscalateDeliverablesServer(', 9500);
    assert.equal(maybeFn.includes('beginImmediateTx($pdo)'), true);
    assert.equal(maybeFn.includes('autoEscalateCompanyDeliverablesServer('), true);
    assert.equal(maybeFn.includes('autoSettleEligibleContractsServer('), true);
    assert.equal(maybeFn.includes('evaluateAchievementsServer('), true);
    assert.equal(maybeFn.includes('commitTx($pdo)'), true);

    const postStuDelivBlock = extractBlock(phpIndex, '// ledger, balance, launchLicense, deliverables y pressReleases son 100% solo lectura', 600);
    assert.equal(postStuDelivBlock.includes("\$incCo['deliverables'] = is_array(\$otherCo['deliverables'] ?? null)"), true);
    assert.equal(postStuDelivBlock.includes("\$incCo['pressReleases'] = is_array(\$otherCo['pressReleases'] ?? null)"), true);

    const getStateBlock = extractBlock(phpIndex, 'if (maybeAutoRefreshBrentServer($pdo, $decoded)) {', 500);
    assert.equal(getStateBlock.includes('maybeAutoEscalateDeliverablesServer($pdo, $decoded)'), true);

    const ctx = createMarsketContext();
    const { state, ui } = ctx;
    state.user = { admin: false, coId: 'CO-T307', role: 'TECNICO' };
    const badgeHtml = ui.renderDocBadge('Preliminar FYQ', {
        driveUrl: 'https://docs.google.com/document/d/abc123/edit',
        status: 'DELIVERED_TO_TEACHER',
        autoEscalatedByDeadline: true
    });
    assert.equal(badgeHtml.includes('ELEVADO POR PLAZO'), true);

    // Fusión LWW en state.mergeData: el auto-escalado del servidor prevalece sobre SUBMITTED_TO_CEO local
    const merged = state.mergeData(
        {
            version: 2,
            companies: {
                'CO-T307': {
                    deliverables: {
                        preliminaryReport: {
                            driveUrl: 'https://docs.google.com/document/d/abc123/edit',
                            status: 'DELIVERED_TO_TEACHER',
                            autoEscalatedByDeadline: true,
                            updatedAt: '2026-12-15T10:00:00.000Z'
                        }
                    }
                }
            }
        },
        {
            version: 1,
            companies: {
                'CO-T307': {
                    deliverables: {
                        preliminaryReport: {
                            driveUrl: 'https://docs.google.com/document/d/abc123/edit',
                            status: 'SUBMITTED_TO_CEO',
                            updatedAt: '2026-12-15T11:00:00.000Z'
                        }
                    }
                }
            }
        }
    );
    assert.equal(merged.companies['CO-T307'].deliverables.preliminaryReport.status, 'DELIVERED_TO_TEACHER');
    assert.equal(merged.companies['CO-T307'].deliverables.preliminaryReport.autoEscalatedByDeadline, true);
});

test('T3-07b: Micro-recordatorios prácticos (tip) en Hoy te toca y maquetación móvil de modalChangelog', () => {
    const ctx = createMarsketContext();
    const { state, ui } = ctx;
    state.user = { admin: false, coId: 'CO-TIP', role: 'TECNICO' };
    state.data.config = { ...state.data.config, currentPhase: 'I' };
    const co = {
        id: 'CO-TIP',
        name: 'Tip Rocket',
        balance: 500,
        deliverables: {
            preliminaryReport: {
                driveUrl: 'https://docs.google.com/document/d/xyz/edit',
                status: 'SUBMITTED_TO_CEO',
                updatedAt: '2026-12-10T10:00:00.000Z'
            }
        },
        orders: [{ id: 'O-1', status: 'PENDIENTE_FINANZAS', type: 'B2C' }]
    };
    state.data.companies = { 'CO-TIP': co };
    const step = ui.getStudentNextStep(co);
    assert.equal(typeof step.tip, 'string');
    assert.equal(step.tip.length > 10, true);
    const compassHtml = ui.renderNextStepCompass(co);
    assert.equal(compassHtml.includes('<svg '), true);
    assert.equal(compassHtml.includes(step.tip), true);
    assert.equal(compassHtml.includes('💡'), false);

    const uiCoreSrc = read('js/ui-core.js');
    assert.equal(uiCoreSrc.includes('flex flex-col sm:flex-row items-start gap-1.5 sm:gap-2.5'), true);
});

// ---------------------------------------------------------------------------
// Regresiones pendientes detectadas en Sesión 2 (se activan en Tanda 8B)
// ---------------------------------------------------------------------------
test('REG-S2-01 [S2-CRIT-01]: escape seguro de literales JS en onclick (o data-*) y validación regex de id en servidor (pendingCustom, b2bMarket, flightTests, votingMotions, specialItemRequests)', () => {
    const ctx = createMarsketContext();
    const { ui } = ctx;
    const payload = "LST-1');fetch('/api');//\\";
    const escaped = ui.escapeJsArg(payload);
    assert.equal(escaped.includes("'"), false);
    assert.equal(escaped.includes('"'), false);
    assert.equal(escaped.includes('&#39;'), false);
    assert.equal(escaped.includes('<'), false);
    assert.equal(escaped.includes('>'), false);
    const roundTrip = new Function(`return '${escaped}';`)();
    assert.equal(roundTrip, payload);

    for (const file of fs.readdirSync(path.join(ROOT_DIR, 'js')).filter(f => f.startsWith('ui-') && f.endsWith('.js'))) {
        const src = read(path.join('js', file));
        const badMatch = src.match(/on(?:click|change|input|submit)\s*=\s*"[^"]*(?:this|ui)\.escape(?:HTML|Attr)\(/);
        assert.equal(badMatch, null, `${file} no debe usar escapeHTML/escapeAttr dentro de manejadores inline`);
    }

    const php = read('api/index.php');
    assert.equal(php.includes('function isValidEntityIdServer(string $id): bool'), true);
    const studentBlock = extractBlock(php, 'if (!$isTeacher && !$isRestoreBackup) {', 32000);
    assert.equal(studentBlock.includes('isValidEntityIdServer('), true);
});
test('REG-S2-02 [S2-ALTO-01]: ui.viewDossier renderiza sin TypeError para docentes cuando companies[0] es sandbox_master (TEST) o al cambiar #dossier-class-select', () => {
    const ctx = createMarsketContext();
    const { state, ui } = ctx;
    state.user = { role: 'FYQ', admin: true };
    state.data = {
        ...state.data,
        companies: {
            sandbox_master: { id: 'sandbox_master', name: 'TEST-0000', classGroup: 'TEST', isTestCompany: true, grades: {}, deliverables: {}, contracts: {}, orders: [], ledger: [], flightTests: [] },
            co_a: { id: 'co_a', name: 'Astra', classGroup: 'A', grades: {}, deliverables: {}, contracts: {}, orders: [], ledger: [], flightTests: [] }
        }
    };
    ui.dossierSelectedCo = '';
    ui.currentClassFilter = 'ALL';
    const el = { innerHTML: '', appendChild() {} };
    assert.doesNotThrow(() => ui.viewDossier(el));
    assert.equal(ui.dossierSelectedCo, 'co_a');
});
test('REG-S2-03 [S2-ALTO-03]: excedentes RECHAZADO_FINANZAS permiten re-edición (total o parcial sin atrapar unidades sobrantes) y devolución a stock, y B2B_BUY_REQUEST admite partición de lotes con await/rollback', () => {
    const php = read('api/index.php');
    const splitBlock = extractBlock(php, "} elseif (\$action === 'SPLIT_ORDER_ITEM') {", 3500);
    assert.equal(splitBlock.includes("'ITEM_NOT_IN_WORKSHOP'"), true);
    assert.equal(splitBlock.includes("'RECHAZADO_FINANZAS'"), true);

    const propBlock = extractBlock(php, "} elseif (\$action === 'PROPOSE_B2B_OFFER') {", 8000);
    assert.equal(propBlock.includes('$wasRejectedFin'), true);
    assert.equal(propBlock.includes("unset(\$origItem['b2bStatus']"), true);

    const cancelBlock = extractBlock(php, "} elseif (\$action === 'CANCEL_REJECTED_B2B_OFFER') {", 6000);
    assert.equal(cancelBlock.includes("'ITEM_NOT_REJECTED'"), true);
    assert.equal(cancelBlock.includes("\$mOffCan['status'] = 'RETIRADO';"), true);

    const techJs = read('js/ui-empresa-tech.js');
    assert.equal(techJs.includes("state.executeB2BAction('CANCEL_REJECTED_B2B_OFFER'"), true);
});
test('REG-S2-04 [S2-ALTO-04 y S2-MED-09]: submitFlightTest, saveEditedFlightTest, deleteFlightTest, saveFlightVideo y voteMotion esperan confirmación del servidor y hacen rollback ante fallo o 409', async () => {
    const ctx = createMarsketContext();
    const { state, ui } = ctx;
    const notifications = [];
    ui.notify = (msg, type) => notifications.push({ msg, type });
    ui.render = () => {};
    state.user = { role: 'TECNICO', coId: 'CO-FT' };
    state.data = {
        companies: {
            'CO-FT': {
                id: 'CO-FT',
                flightTests: [{ id: 'F-1', bottle: 'V1', naHCO3: 5, vinegar: 50, costEurV: 10, heightMm: 5000, efficiency: 500, videoUrl: '' }],
                votingMotions: [{ id: 'M-1', status: 'ABIERTA', votes: { CEO: 'A_FAVOR' } }],
                orders: []
            }
        }
    };
    state.pushToCloud = async () => false;
    state.executeAction = async () => ({ success: false, status: 409, error: 'MOTION_CLOSED' });

    await ui.saveFlightVideo('F-1');
    const techJs = read('js/ui-empresa-tech.js');
    assert.equal(techJs.includes('async submitFlightTest()'), true);
    assert.equal(techJs.includes('async saveEditedFlightTest(flightId)'), true);
    assert.equal(techJs.includes('async saveFlightVideo(flightId)'), true);
    assert.equal(techJs.includes('const doDelete = async () =>'), true);

    await ui.voteMotion('M-1', 'EN_CONTRA', true);
    assert.equal(state.data.companies['CO-FT'].votingMotions[0].votes.TECNICO, undefined);
    assert.equal(notifications.some(n => n.type === 'error'), true);

    const empCoreJs = read('js/ui-empresa-core.js');
    assert.equal(empCoreJs.includes('finally {\n            if (submitBtn)'), true);
    const uiCoreJs = read('js/ui-core.js');
    assert.equal(uiCoreJs.includes("ui.closeDrawer(); ui.approveDeliverableByCEO("), true);
});
test('REG-S2-05 [S2-ALTO-05]: confirmBuyB2B usa prefijo/acción atómica que impide colisión de id secuencial con CREATE_B2C_ORDER', () => {
    const php = read('api/index.php');
    const reqB2bBlock = extractBlock(php, "} elseif (\$action === 'REQUEST_B2B_PURCHASE') {", 8000);
    assert.equal(reqB2bBlock.includes("'B2B-' . str_pad"), true);
    assert.equal(reqB2bBlock.includes('computeCommittedB2CServer($buyerCo)'), true);

    const stateBlock = extractBlock(php, "// orders es 100% solo lectura para alumnos en POST /api/state", 450);
    assert.equal(stateBlock.includes("\$incCo['orders'] = is_array(\$otherCo['orders'] ?? null) ? \$otherCo['orders'] : [];"), true);

    const mktJs = read('js/ui-empresa-market.js');
    assert.equal(mktJs.includes("state.executeB2BAction('REQUEST_B2B_PURCHASE'"), true);
    assert.equal(mktJs.includes('getFreeVirtualBalance'), true);
});
test('REG-S2-06 [S2-MED-01]: PHP mantiene brandSummary con totalPts y trim mientras viewBrand oculta el desglose IGE y el radar anónimo a Marketing', () => {
    const phpGamif = read('api/gamification.php');
    assert.equal(phpGamif.includes("'totalPts'"), true);
    assert.equal(phpGamif.includes('brandSummary'), true);
    assert.equal(phpGamif.includes("trim((string)(\$co['slogan']"), true);

    const govJs = read('js/ui-empresa-gov-brand.js');
    assert.equal(govJs.includes('Bloque Marca del IGE'), false);
    assert.equal(govJs.includes('Radar Anónimo de Mercado'), false);
});
test('REG-S2-07 [S2-MED-04]: renderDocBadge, inspectDeliverableDrawer y renderCronogramaSection distinguen DRAFT_TECNICO, EN_TALLER_OPERARIO y DEVUELTO_A_TECNICO sin marcarlos como entregados al docente', () => {
    const ctx = createMarsketContext();
    const { state, ui } = ctx;
    state.user = { role: 'FYQ', admin: true };
    const draftHtml = ui.renderDocBadge('Hoja Taller', { status: 'DRAFT_TECNICO', driveUrl: 'https://docs.google.com/document/d/abc/edit' }, false, 'CO-1', 'hoja_taller_fyq');
    assert.equal(draftHtml.includes('BORRADOR TÉCNICO'), true);
    assert.equal(draftHtml.includes('ENTREGADO A DOCENTE'), false);
    assert.equal(draftHtml.includes('modalTeacherReturnDeliverable'), false);

    const opsHtml = ui.renderDocBadge('Hoja Taller', { status: 'EN_TALLER_OPERARIO', driveUrl: 'https://docs.google.com/document/d/abc/edit' }, false, 'CO-1', 'hoja_taller_fyq');
    assert.equal(opsHtml.includes('EN TALLER OPERACIONES'), true);
    assert.equal(opsHtml.includes('ENTREGADO A DOCENTE'), false);

    const devHtml = ui.renderDocBadge('Hoja Taller', { status: 'DEVUELTO_A_TECNICO', driveUrl: 'https://docs.google.com/document/d/abc/edit' }, false, 'CO-1', 'hoja_taller_fyq');
    assert.equal(devHtml.includes('DEVUELTO EN TALLER'), true);
    assert.equal(devHtml.includes('ENTREGADO A DOCENTE'), false);

    const coreJs = read('js/ui-core.js');
    const cronBlock = extractBlock(coreJs, 'isDeliveredToTeacher =', 900);
    assert.equal(cronBlock.includes('isWorkshopWork'), true);
});
test('REG-S2-08 [S2-MED-08]: modalLaunchLicense/submitLaunchLicense (DOC_14) y modalStatutoryNameChange/executeStatutoryNameChange (DOC_1) validan state.getFreeVirtualBalance(co) y liquidityRatio no duplica compras B2B recepcionadas', () => {
    const phpGamif = read('api/gamification.php');
    const liqBlock = extractBlock(phpGamif, '$approvedPurchasesCount = (int)($b2bBuyerCountByCo[$cidStr] ?? 0);', 900);
    assert.equal(liqBlock.includes("strtoupper(trim((string)(\$ordCheck['type'] ?? ''))) === 'B2B_BUY_REQUEST'"), true);

    const coreJs = read('js/ui-empresa-core.js');
    assert.equal(coreJs.includes('const freeBalAesa = typeof state.getFreeVirtualBalance === \'function\' ? state.getFreeVirtualBalance(co)'), true);

    const govJs = read('js/ui-empresa-gov-brand.js');
    assert.equal(govJs.includes('const freeBalStat = typeof state.getFreeVirtualBalance === \'function\' ? state.getFreeVirtualBalance(co)'), true);
});
test('REG-S2-09 [S2-MED-14]: ui.resolveNotificationTarget lee notif.target || notif.action para dirigir avisos de recepción parcial de Finanzas a finance', () => {
    const ctx = createMarsketContext();
    const { state, ui } = ctx;
    state.user = { role: 'FINANZAS', coId: 'CO-1', admin: false };
    state.data = { companies: { 'CO-1': { id: 'CO-1', name: 'AERO' } } };
    const tAction = ui.resolveNotificationTarget({
        role: 'FINANZAS',
        message: 'Recepción parcial completada',
        action: { view: 'finance' }
    });
    assert.equal(tAction.view, 'finance');

    const php = read('api/index.php');
    const b2cBlock = extractBlock(php, "case 'EXECUTE_PHYSICAL_ORDER':", 5000);
    assert.equal(b2cBlock.includes("'action' => ['view' =>"), false);
});
test('REG-S2-10 [S2-MED-15 y S2-MED-16]: guardia controllerchange del Service Worker usa IDs reales de login y seedInitialState en api/db.php alinea los 24 entregables', () => {
    const html = read('index.html');
    assert.equal(html.includes("'login-company-code', 'login-role', 'teacher-master-code-input'"), true);
    assert.equal(html.includes('state.pin.length > 0'), true);

    const dbPhp = read('api/db.php');
    assert.equal(dbPhp.includes('oralPresentation'), false);
    assert.equal(dbPhp.includes('writtenEssays'), false);
    for (const k of ['hoja_taller_fyq', 'flightDiary_f2', 'flightDiary_f3', 'lenPressRelease', 'lenAd', 'lenReportage', 'lenNews']) {
        assert.equal(dbPhp.includes(`'${k}' =>`), true, `api/db.php debe incluir ${k}`);
    }
});
