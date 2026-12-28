// tests/unit/contracts-auto.test.mjs
// Pruebas unitarias exhaustivas de los 24 contratos (15 AUTO, 2 PARTIAL, 7 MANUAL) y widgets de Órbita.

import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { createMarsketContext, ROOT_DIR } from '../helpers/marsket-vm.mjs';

function makeCompany(phase, contractId, overrides = {}) {
    return {
        id: 'co-test',
        name: 'NovaRocket',
        classGroup: 'A',
        balance: 500,
        contracts: {
            [phase]: {
                contractId,
                status: 'EN_CURSO',
                company: 'Test Corp',
                title: 'Contrato Test'
            }
        },
        grades: {},
        deliverables: {},
        aiPrompts: [],
        flightTests: [],
        marketingCampaigns: [],
        ledger: [],
        bom: [],
        ...overrides
    };
}

test('Órbita: subtítulo MARS-KET 2.0 sin (DOC_15) y renderBrentChartSvg tema claro', () => {
    const ctx = createMarsketContext();
    const marsketSec = ctx.ORBITA_SECTIONS.find(s => s.id === 'marsket');
    assert.ok(marsketSec, 'Debe existir la sección marsket en ORBITA_SECTIONS');
    assert.equal(marsketSec.subtitleEs.includes('DOC_15'), false, 'subtitleEs no debe incluir DOC_15');
    assert.equal(marsketSec.subtitleEn.includes('DOC_15'), false, 'subtitleEn no debe incluir DOC_15');

    const svgLight = ctx.gamification.renderBrentChartSvg(
        [{ usd: 91.6, sessionKey: '2026-12-07' }, { usd: 88.49, sessionKey: '2026-12-09' }],
        91.6,
        144,
        [{ date: '2026-12-01', usd: 93.2 }],
        { theme: 'light', deltaPct: -3.4 }
    );
    assert.equal(svgLight.includes('viewBox="0 0 340 144"'), true);
    assert.equal(svgLight.includes('88.49'), true);
    assert.equal(svgLight.includes('#047857'), true, 'En bajada la curva clara debe ir en verde esmeralda');
});

test('Evaluador automático de contratos: los 15 AUTO (negativo, límite y positivo)', () => {
    const ctx = createMarsketContext();
    const g = ctx.gamification;
    const baseState = { config: {}, b2bContracts: [] };

    // F1-C02: PLD Space (ORO o PLATA)
    assert.equal(g.evaluateContractProgress(makeCompany('I', 'F1-C02', { sponsorAwarded: 'BRONCE' }), 'co-test', 'I', baseState).met, false);
    assert.equal(g.evaluateContractProgress(makeCompany('I', 'F1-C02', { sponsorAwarded: 'PLATA' }), 'co-test', 'I', baseState).met, true);
    assert.equal(g.evaluateContractProgress(makeCompany('I', 'F1-C02', { sponsorData: { tier: 'ORO' } }), 'co-test', 'I', baseState).met, true);

    // F1-C03: Airbus (>= 48h antes del 15/12/2026 23:59 -> <= 13/12/2026 23:59)
    assert.equal(g.evaluateContractProgress(makeCompany('I', 'F1-C03', {
        deliverables: { brandIdentity_dec: { driveUrl: 'https://docs.google.com/document/d/abc1234567890', status: 'DELIVERED_TO_TEACHER', firstDeliveredAt: '2026-12-14T10:00:00+01:00' } }
    }), 'co-test', 'I', baseState).met, false);
    assert.equal(g.evaluateContractProgress(makeCompany('I', 'F1-C03', {
        deliverables: { brandIdentity_dec: { driveUrl: 'https://docs.google.com/document/d/abc1234567890', status: 'DELIVERED_TO_TEACHER', firstDeliveredAt: '2026-12-12T18:00:00+01:00' } }
    }), 'co-test', 'I', baseState).met, true);

    // F1-C04: Azure AI (>= 4 aiPrompts APROBADOS con URL única)
    assert.equal(g.evaluateContractProgress(makeCompany('I', 'F1-C04', {
        aiPrompts: [
            { status: 'APROBADO', bitacoraUrl: 'https://docs.google.com/document/d/p1_1234567890' },
            { status: 'APROBADO', bitacoraUrl: 'https://docs.google.com/document/d/p2_1234567890' },
            { status: 'APROBADO', bitacoraUrl: 'https://docs.google.com/document/d/p2_1234567890' },
            { status: 'ANULADO_DOCENTE', bitacoraUrl: 'https://docs.google.com/document/d/p3_1234567890' },
            { status: 'APROBADO', bitacoraUrl: 'https://docs.google.com/document/d/p4_1234567890' }
        ]
    }), 'co-test', 'I', baseState).met, false);
    assert.equal(g.evaluateContractProgress(makeCompany('I', 'F1-C04', {
        aiPrompts: [1, 2, 3, 4].map(i => ({ status: 'APROBADO', bitacoraUrl: `https://docs.google.com/document/d/prompt_${i}_1234567890` }))
    }), 'co-test', 'I', baseState).met, true);

    // F2-C01: Hispasat (>= 8000 mm verificado F2 con vídeo Drive)
    assert.equal(g.evaluateContractProgress(makeCompany('II', 'F2-C01', {
        flightTests: [{ phase: 'II', verified: true, heightVerifiedMm: 7999, videoUrl: 'https://drive.google.com/file/d/vid1_1234567890/view' }]
    }), 'co-test', 'II', baseState).met, false);
    assert.equal(g.evaluateContractProgress(makeCompany('II', 'F2-C01', {
        flightTests: [{ phase: 'II', verified: true, heightVerifiedMm: 8000, videoUrl: 'https://drive.google.com/file/d/vid1_1234567890/view' }]
    }), 'co-test', 'II', baseState).met, true);

    // F2-C02: GMV (>= 3 vuelos F2 verificados con 2 estaciones)
    assert.equal(g.evaluateContractProgress(makeCompany('II', 'F2-C02', {
        flightTests: [
            { phase: 'II', verified: true, trigH1Mm: 5000, trigH2Mm: 5100 },
            { phase: 'II', verified: true, trigH1Mm: 6000, trigH2Mm: 0 },
            { phase: 'II', verified: true, trigH1Mm: 7000, trigH2Mm: 7100 }
        ]
    }), 'co-test', 'II', baseState).met, false);
    assert.equal(g.evaluateContractProgress(makeCompany('II', 'F2-C02', {
        flightTests: [1, 2, 3].map(() => ({ phase: 'II', verified: true, trigH1Mm: 5000, trigH2Mm: 5100 }))
    }), 'co-test', 'II', baseState).met, true);

    // F2-C03: DJI (>= 2 vuelos F2 verificados con vídeos Drive distintos)
    assert.equal(g.evaluateContractProgress(makeCompany('II', 'F2-C03', {
        flightTests: [
            { phase: 'II', verified: true, videoUrl: 'https://drive.google.com/file/d/same_1234567890/view' },
            { phase: 'II', verified: true, videoUrl: 'https://drive.google.com/file/d/same_1234567890/edit' }
        ]
    }), 'co-test', 'II', baseState).met, false);
    assert.equal(g.evaluateContractProgress(makeCompany('II', 'F2-C03', {
        flightTests: [
            { phase: 'II', verified: true, videoUrl: 'https://drive.google.com/file/d/vidA_1234567890/view' },
            { phase: 'II', verified: true, videoUrl: 'https://drive.google.com/file/d/vidB_1234567890/view' }
        ]
    }), 'co-test', 'II', baseState).met, true);

    // F2-C04: SAP Enterprise (entrega budgetPostProto <= 15/02/2027 23:59 y nota ECO c4 >= 5.0)
    assert.equal(g.evaluateContractProgress(makeCompany('II', 'F2-C04', {
        deliverables: { budgetPostProto: { driveUrl: 'https://docs.google.com/spreadsheets/d/eco_1234567890', status: 'DELIVERED_TO_TEACHER', firstDeliveredAt: '2027-02-15T20:00:00+01:00' } },
        grades: { ECO: { scores: { c4: 4.9 } } }
    }), 'co-test', 'II', baseState).met, false);
    assert.equal(g.evaluateContractProgress(makeCompany('II', 'F2-C04', {
        deliverables: { budgetPostProto: { driveUrl: 'https://docs.google.com/spreadsheets/d/eco_1234567890', status: 'DELIVERED_TO_TEACHER', firstDeliveredAt: '2027-02-16T10:00:00+01:00' } },
        grades: { ECO: { scores: { c4: 9.0 } } }
    }), 'co-test', 'II', baseState).met, false);
    assert.equal(g.evaluateContractProgress(makeCompany('II', 'F2-C04', {
        deliverables: { budgetPostProto: { driveUrl: 'https://docs.google.com/spreadsheets/d/eco_1234567890', status: 'DELIVERED_TO_TEACHER', firstDeliveredAt: '2027-02-15T20:00:00+01:00' } },
        grades: { ECO: { scores: { c4: 5.0 } } }
    }), 'co-test', 'II', baseState).met, true);

    // F3-C01: Aernnova (nota FYQ c_ws >= 8.0 y 0 devoluciones)
    assert.equal(g.evaluateContractProgress(makeCompany('III', 'F3-C01', {
        deliverables: { hoja_taller_fyq: { driveUrl: 'https://docs.google.com/document/d/ws_1234567890', status: 'DELIVERED_TO_TEACHER', returnCount: 1 } },
        grades: { FYQ: { scores: { c_ws: 9.0 } } }
    }), 'co-test', 'III', baseState).met, false);
    assert.equal(g.evaluateContractProgress(makeCompany('III', 'F3-C01', {
        deliverables: { hoja_taller_fyq: { driveUrl: 'https://docs.google.com/document/d/ws_1234567890', status: 'DELIVERED_TO_TEACHER', returnCount: 0 } },
        grades: { FYQ: { scores: { c_ws: 8.0 } } }
    }), 'co-test', 'III', baseState).met, true);

    // F3-C03: Wallapop PRO (>= 90 €v ventas B2B aprobadas)
    assert.equal(g.evaluateContractProgress(makeCompany('III', 'F3-C03'), 'co-test', 'III', {
        config: {},
        b2bContracts: [{ sellerCoId: 'co-test', status: 'APROBADO', price: 89 }]
    }).met, false);
    assert.equal(g.evaluateContractProgress(makeCompany('III', 'F3-C03'), 'co-test', 'III', {
        config: {},
        b2bContracts: [{ sellerCoId: 'co-test', status: 'APROBADO', price: 90 }]
    }).met, true);

    // F3-C05: Meta / Google MKT (MK-TRA o MK-HYB 100% acciones aprobadas antes del 31/03/2027)
    assert.equal(g.evaluateContractProgress(makeCompany('III', 'F3-C05', {
        marketingCampaigns: [{
            packageId: 'MK-SAT',
            status: 'APROBADO_FINANZAS',
            executedActions: [1, 2, 3].map(() => ({ status: 'APROBADO_DOCENTE', approvedByCoordAt: '2027-03-10T10:00:00+01:00' }))
        }]
    }), 'co-test', 'III', baseState).met, false);
    assert.equal(g.evaluateContractProgress(makeCompany('III', 'F3-C05', {
        marketingCampaigns: [{
            packageId: 'MK-TRA',
            status: 'APROBADO_FINANZAS',
            executedActions: [1, 2, 3].map(() => ({ status: 'APROBADO_DOCENTE', approvedByCoordAt: '2027-03-10T10:00:00+01:00' }))
        }]
    }), 'co-test', 'III', baseState).met, true);

    // F4-C01, F4-C02, F4-C03
    assert.equal(g.evaluateContractProgress(makeCompany('IV', 'F4-C01', { grades: { FYQ: { scores: { c2: 8.5 } } } }), 'co-test', 'IV', baseState).met, false);
    assert.equal(g.evaluateContractProgress(makeCompany('IV', 'F4-C01', { grades: { FYQ: { scores: { c2: 8.6 } } } }), 'co-test', 'IV', baseState).met, true);
    assert.equal(g.evaluateContractProgress(makeCompany('IV', 'F4-C02', { grades: { ECO: { scores: { c5: 8.5 } } } }), 'co-test', 'IV', baseState).met, false);
    assert.equal(g.evaluateContractProgress(makeCompany('IV', 'F4-C02', { grades: { ECO: { scores: { c5: 8.7 } } } }), 'co-test', 'IV', baseState).met, true);
    assert.equal(g.evaluateContractProgress(makeCompany('IV', 'F4-C03', { grades: { LEN: { scores: { c2: 8.4 } } } }), 'co-test', 'IV', baseState).met, false);
    assert.equal(g.evaluateContractProgress(makeCompany('IV', 'F4-C03', { grades: { LEN: { scores: { c2: 8.5 } } } }), 'co-test', 'IV', baseState).met, true);

    // F4-C04: AWS (businessModelCanvas en plazo y LYE c4 >= 8.5)
    assert.equal(g.evaluateContractProgress(makeCompany('IV', 'F4-C04', {
        deliverables: { businessModelCanvas: { driveUrl: 'https://docs.google.com/presentation/d/canv_1234567890', status: 'DELIVERED_TO_TEACHER', firstDeliveredAt: '2027-04-20T12:00:00+02:00' } },
        grades: { LYE: { scores: { c4: 8.4 } } }
    }), 'co-test', 'IV', baseState).met, false);
    assert.equal(g.evaluateContractProgress(makeCompany('IV', 'F4-C04', {
        deliverables: { businessModelCanvas: { driveUrl: 'https://docs.google.com/presentation/d/canv_1234567890', status: 'DELIVERED_TO_TEACHER', firstDeliveredAt: '2027-04-20T12:00:00+02:00' } },
        grades: { LYE: { scores: { c4: 8.5 } } }
    }), 'co-test', 'IV', baseState).met, true);

    // F4-C05: Apple Enterprise (campaña completa y media > 8.5)
    assert.equal(g.evaluateContractProgress(makeCompany('IV', 'F4-C05', {
        marketingCampaigns: [{
            packageId: 'MK-SAT',
            status: 'APROBADO_FINANZAS',
            executedActions: [
                { status: 'APROBADO_DOCENTE', teacherScore: 8 },
                { status: 'APROBADO_DOCENTE', teacherScore: 8 },
                { status: 'APROBADO_DOCENTE', teacherScore: 8 }
            ]
        }]
    }), 'co-test', 'IV', baseState).met, false);
    assert.equal(g.evaluateContractProgress(makeCompany('IV', 'F4-C05', {
        marketingCampaigns: [{
            packageId: 'MK-SAT',
            status: 'APROBADO_FINANZAS',
            executedActions: [
                { status: 'APROBADO_DOCENTE', teacherScore: 10 },
                { status: 'APROBADO_DOCENTE', teacherScore: 8 },
                { status: 'APROBADO_DOCENTE', teacherScore: 10 }
            ]
        }]
    }), 'co-test', 'IV', baseState).met, true);
});

test('Evaluador de contratos: los 2 PARTIAL y los 7 MANUAL devuelven met=null', () => {
    const ctx = createMarsketContext();
    const g = ctx.gamification;
    const baseState = { config: {}, b2bContracts: [] };

    const p1 = g.evaluateContractProgress(makeCompany('I', 'F1-C01', {
        bom: ['001-0'],
        orders: [{ id: '001', status: 'EJECUTADO', items: [{ qty: 2, price: 120 }] }]
    }), 'co-test', 'I', baseState);
    assert.equal(p1.mode, 'PARTIAL');
    assert.equal(p1.met, null);
    assert.equal(p1.progressText.includes('240,00 €v'), true);

    const p2 = g.evaluateContractProgress(makeCompany('III', 'F3-C02', { balance: 710 }), 'co-test', 'III', baseState);
    assert.equal(p2.mode, 'PARTIAL');
    assert.equal(p2.met, null);
    assert.equal(p2.progressText.includes('710,00 €v'), true);

    for (const [ph, cid] of [['I', 'F1-C05'], ['I', 'F1-C06'], ['II', 'F2-C05'], ['II', 'F2-C06'], ['III', 'F3-C04'], ['III', 'F3-C06'], ['IV', 'F4-C06']]) {
        const res = g.evaluateContractProgress(makeCompany(ph, cid), 'co-test', ph, baseState);
        assert.equal(res.mode, 'MANUAL', `${cid} debe ser MANUAL`);
        assert.equal(res.met, null);
    }
});

test('Hotfix v2.0.141: Brent visible para docentes en modo test/all, oculto en off/alumnos test, y SW sin bucle', () => {
    const ctx = createMarsketContext();
    ctx.state.data = {
        config: {
            featureFlags: { brent: 'test' },
            brent: {
                enabled: true,
                baseUsd: 91.6,
                currentUsd: 88.49,
                history: [{ usd: 91.6, sessionKey: '2026-12-07' }, { usd: 88.49, sessionKey: '2026-12-09' }]
            }
        },
        companies: {
            a1: { id: 'a1', classGroup: 'A', isTestCompany: false }
        }
    };

    // Docente en modo test: SÍ ve el bloque Brent
    ctx.state.user = { admin: true, role: 'COORD_GENERAL' };
    const teacherTestHtml = ctx.ui.renderOrbitaBrentBlock('ES');
    assert.equal(teacherTestHtml.includes('88.49'), true, 'El docente debe ver la gráfica Brent en modo test');

    // Alumno real clase A en modo test: NO ve el bloque Brent
    ctx.state.user = { admin: false, role: 'CEO', coId: 'a1' };
    assert.equal(ctx.ui.renderOrbitaBrentBlock('ES'), '', 'Un alumno de clase A no debe ver Brent en modo test');

    // Modo off: tampoco lo ve el docente
    ctx.state.data.config.featureFlags.brent = 'off';
    ctx.state.user = { admin: true, role: 'FYQ' };
    assert.equal(ctx.ui.renderOrbitaBrentBlock('ES'), '', 'En modo off el docente no debe ver Brent');

    // Modo all: tanto docente como alumno real lo ven
    ctx.state.data.config.featureFlags.brent = 'all';
    assert.equal(ctx.ui.renderOrbitaBrentBlock('ES').includes('88.49'), true);
    ctx.state.user = { admin: false, role: 'CEO', coId: 'a1' };
    assert.equal(ctx.ui.renderOrbitaBrentBlock('ES').includes('88.49'), true);

    // SW en index.html sin query ?v= y con cooldown marsket_sw_reload_at
    const indexHtml = fs.readFileSync(path.join(ROOT_DIR, 'index.html'), 'utf8');
    assert.equal(indexHtml.includes("navigator.serviceWorker.register('sw.js', { updateViaCache: 'none' })"), true);
    assert.equal(indexHtml.includes('marsket_sw_reload_at'), true);
    assert.equal(/serviceWorker\.register\(['"]sw\.js\?v=/.test(indexHtml), false);
});
