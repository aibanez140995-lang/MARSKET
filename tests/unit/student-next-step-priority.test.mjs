import test from 'node:test';
import assert from 'node:assert/strict';
import { createMarsketContext } from '../helpers/marsket-vm.mjs';

function isoPlusDays(days) {
    return new Date(Date.now() + days * 86400000).toISOString();
}

function makeAllDelivered(defs, exceptKeys = []) {
    const skip = new Set(exceptKeys);
    const out = {};
    for (const d of defs) {
        if (skip.has(d.key)) continue;
        out[d.key] = { status: 'DELIVERED_TO_TEACHER', driveUrl: 'https://docs.google.com/document/d/1xyz' };
    }
    return out;
}

test('NEXTSTEP-01: Nota de Prensa LEN devuelta avisa a CEO (F-I) y Anuncio (F-II) a Marketing con subsanacionDeadline real', () => {
    const ctx = createMarsketContext();
    const { state, ui, DELIVERABLES_DEF } = ctx;
    const subDl = isoPlusDays(4);

    state.data.config = { currentPhase: 'I' };
    const co = {
        id: 'co_len',
        name: 'LenTech',
        deliverables: makeAllDelivered(DELIVERABLES_DEF),
        pressReleases: {
            I: { status: 'RETURNED', subsanacionDeadline: subDl }
        },
        brandApproval: { status: 'APROBADO', driveUrl: 'https://docs.google.com/document/d/1brand' }
    };

    state.user = { admin: false, coId: 'co_len', role: 'CEO' };
    const ceoStep = ui.getStudentNextStep(co);
    assert.equal(ceoStep.missionLabel, 'Subsanación docente');
    assert.equal(ceoStep.directActionView, 'dashboard');
    assert.equal(ceoStep.anchorId, 'ceo-executive-tray');
    assert.ok(ceoStep.dlBadge, 'CEO debe mostrar badge de plazo real sin bug .p');

    // MB2-#2: Marketing NO debe recibir subsanación de Fase I (propiedad de CEO)
    state.user = { admin: false, coId: 'co_len', role: 'MARKETING' };
    const mktIgnoredStep = ui.getStudentNextStep(co);
    assert.notEqual(mktIgnoredStep.missionLabel, 'Subsanación docente');

    // Marketing SÍ recibe subsanación cuando se devuelve el Anuncio publicitario (Fase II, rol MARKETING)
    const coMkt = {
        ...co,
        pressReleases: {
            II: { status: 'RETURNED', subsanacionDeadline: subDl }
        }
    };
    const mktStep = ui.getStudentNextStep(coMkt);
    assert.equal(mktStep.missionLabel, 'Subsanación docente');
    assert.equal(mktStep.directActionView, 'role_deliverables');
    assert.equal(mktStep.phase, 'II');
    assert.ok(mktStep.missionValue.includes('Anuncio publicitario'));
    assert.ok(mktStep.dlBadge, 'Marketing debe mostrar badge de subsanacionDeadline');
});

test('NEXTSTEP-02: Coevaluacion y Votaciones de Asamblea aparecen en Escalon 2 para todos los roles (incl. Auxiliar vinculado)', () => {
    const ctx = createMarsketContext();
    const { state, ui, DELIVERABLES_DEF } = ctx;

    state.data.config = {
        currentPhase: 'II',
        peerEvalPhase: 'II',
        deliverableSchedule: {
            preliminaryReport: { phase: 'II', openDate: isoPlusDays(-10), deadline: isoPlusDays(5) },
            budgetInitial: { phase: 'II', openDate: isoPlusDays(-10), deadline: isoPlusDays(5) },
            brandIdentity_dec: { phase: 'II', openDate: isoPlusDays(-10), deadline: isoPlusDays(5) },
            decisionDiary_dec: { phase: 'II', openDate: isoPlusDays(-10), deadline: isoPlusDays(5) },
            goniometerEvidence: { phase: 'II', openDate: isoPlusDays(-10), deadline: isoPlusDays(5) }
        }
    };

    const co = {
        id: 'co_peer',
        name: 'PeerCo',
        deliverables: makeAllDelivered(DELIVERABLES_DEF, ['preliminaryReport', 'budgetInitial', 'brandIdentity_dec', 'decisionDiary_dec', 'goniometerEvidence']),
        brandApproval: { status: 'APROBADO', driveUrl: 'https://docs.google.com/document/d/1brand' },
        votingMotions: [{ id: 'M1', status: 'ABIERTA', votes: {} }],
        myPeerEvalSubmittedPhases: [],
        auxRoleDept: 'TECNICO'
    };

    for (const role of ['CEO', 'TECNICO', 'OPERACIONES_IA', 'FINANZAS', 'MARKETING', 'AUXILIAR']) {
        state.user = { admin: false, coId: 'co_peer', role };
        const sPeer = ui.getStudentNextStep(co);
        assert.equal(sPeer.directActionView, 'resolutions', `${role}: coevaluación debe ir a resolutions`);
        assert.equal(sPeer.subTab, 'normas', `${role}: coevaluación debe abrir tab normas`);
        assert.equal(sPeer.anchorId, 'peer-eval-card', `${role}: coevaluación debe anclar peer-eval-card`);
    }

    // Al completar coevaluación de la fase II, debe pasar a Votaciones de Asamblea en todos los roles
    co.myPeerEvalSubmittedPhases = ['II'];
    for (const role of ['CEO', 'TECNICO', 'OPERACIONES_IA', 'FINANZAS', 'MARKETING', 'AUXILIAR']) {
        state.user = { admin: false, coId: 'co_peer', role };
        const sVote = ui.getStudentNextStep(co);
        assert.equal(sVote.directActionView, 'resolutions', `${role}: votación debe ir a resolutions`);
        assert.equal(sVote.subTab, 'decisiones', `${role}: votación debe abrir tab decisiones`);
        assert.equal(sVote.anchorId, 'resolutions-motions-panel', `${role}: votación debe anclar resolutions-motions-panel`);
    }

    // Si Auxiliar ya votó pero TECNICO no, el Auxiliar vinculado NO debe quedarse bloqueado en votación
    co.votingMotions[0].votes.AUXILIAR = 'SI';
    state.user = { admin: false, coId: 'co_peer', role: 'AUXILIAR' };
    const auxAfterVote = ui.getStudentNextStep(co);
    assert.notEqual(auxAfterVote.anchorId, 'resolutions-motions-panel');
});

test('NEXTSTEP-03: Seguro Fase V prioriza <3d en Escalon 1, >=3d en Escalon 2, y excluye TEST o con poliza', () => {
    const ctx = createMarsketContext();
    const { state, ui, DELIVERABLES_DEF } = ctx;

    const soonClose = isoPlusDays(2);
    const laterClose = isoPlusDays(10);

    state.data.config = {
        currentPhase: 'V',
        deliverableSchedule: {
            decisionDiary_dec: { phase: 'V', openDate: isoPlusDays(-10), deadline: isoPlusDays(5) },
            budgetInitial: { phase: 'V', openDate: isoPlusDays(-10), deadline: isoPlusDays(5) }
        }
    };
    state.data.finalContest = {
        published: false,
        finalists: { A: 'co_fin' },
        launches: {},
        insuranceConfig: {
            override: 'force_open',
            purchaseOpenDate: isoPlusDays(-2),
            purchaseCloseDate: soonClose,
            standardPrice: 500,
            premiumPrice: 900
        }
    };

    const co = {
        id: 'co_fin',
        name: 'FinalistCo',
        classGroup: 'A',
        balance: 1500,
        deliverables: makeAllDelivered(DELIVERABLES_DEF, ['decisionDiary_dec', 'budgetInitial']),
        orders: [{ id: 'ORD-1', status: 'PENDIENTE_FINANZAS', total: 100, items: [] }],
        brandApproval: { status: 'PENDIENTE_CEO', driveUrl: 'https://docs.google.com/document/d/1brand' }
    };

    // < 3 días -> vence sobre visado CEO y orden Finanzas (Escalón 1)
    state.user = { admin: false, coId: 'co_fin', role: 'CEO' };
    let step = ui.getStudentNextStep(co);
    assert.equal(step.anchorId, 'contest-insurance-card');
    assert.ok(step.missionLabel.includes('< 3 días'));

    state.user = { admin: false, coId: 'co_fin', role: 'FINANZAS' };
    step = ui.getStudentNextStep(co);
    assert.equal(step.anchorId, 'contest-insurance-card');
    assert.ok(step.missionLabel.includes('< 3 días'));

    // >= 3 días -> queda por detrás de visado CEO / autorización Finanzas (Escalón 2), pero por delante de entregable 3-7d
    state.data.finalContest.insuranceConfig.purchaseCloseDate = laterClose;
    state.user = { admin: false, coId: 'co_fin', role: 'FINANZAS' };
    step = ui.getStudentNextStep(co);
    assert.equal(step.anchorId, 'finance-pending-inbox');

    co.orders = [];
    step = ui.getStudentNextStep(co);
    assert.equal(step.anchorId, 'contest-insurance-card');
    assert.equal(step.missionLabel.includes('< 3 días'), false);

    // Con póliza contratada -> deja de aparecer
    co.contestInsurance = { tier: 'STANDARD', paidEurV: 500 };
    step = ui.getStudentNextStep(co);
    assert.notEqual(step.anchorId, 'contest-insurance-card');

    // Empresa TEST -> excluida
    delete co.contestInsurance;
    co.isTestCompany = true;
    state.data.finalContest.finalists = { TEST: 'TEST-1111' };
    co.id = 'TEST-1111';
    state.user = { admin: false, coId: 'TEST-1111', role: 'CEO' };
    step = ui.getStudentNextStep(co);
    assert.notEqual(step.anchorId, 'contest-insurance-card');
});

test('NEXTSTEP-04: Banco de Vuelos en Tecnico aparece en Escalon 4 (F-II..F-IV, AESA + BOM > 0 + 0 vuelos en fase)', () => {
    const ctx = createMarsketContext();
    const { state, ui, DELIVERABLES_DEF } = ctx;

    const techDocDef = DELIVERABLES_DEF.find(d => d.role === 'TECNICO');
    assert.ok(techDocDef, 'Debe existir al menos un entregable de TECNICO');

    state.data.config = {
        currentPhase: 'II',
        deliverableSchedule: {
            [techDocDef.key]: { phase: 'II', openDate: isoPlusDays(-10), deadline: isoPlusDays(15) }
        }
    };
    state.calculateBomCost = (c) => Number(c._testBom || 0);

    const co = {
        id: 'co_fly',
        name: 'FlyTech',
        launchLicense: { status: 'APROBADA' },
        _testBom: 120,
        flightTests: [],
        orders: [{ id: 'ORD-1', status: 'ENTREGADO', total: 120, items: [] }],
        deliverables: makeAllDelivered(DELIVERABLES_DEF, [techDocDef.key])
    };

    state.user = { admin: false, coId: 'co_fly', role: 'TECNICO' };
    let step = ui.getStudentNextStep(co);
    assert.equal(step.directActionView, 'tech');
    assert.ok(step.missionLabel.includes('Banco de Vuelos'));

    // Al registrar un vuelo en fase II -> desaparece y vuelve al entregable > 7d
    co.flightTests.push({ id: 'FT-1', phase: 'II', heightMm: 5000 });
    step = ui.getStudentNextStep(co);
    assert.equal(step.directActionView, 'role_deliverables');

    // En Fase I no debe activarse
    state.data.config.currentPhase = 'I';
    co.flightTests = [];
    step = ui.getStudentNextStep(co);
    assert.notEqual(step.directActionView, 'tech');
});

test('NEXTSTEP-05: Duelos Fase III aparece en Escalon 4 con subTab=league, leagueSubTab=duels cuando hay desafios pendientes', () => {
    const ctx = createMarsketContext();
    const { state, ui, DELIVERABLES_DEF } = ctx;

    state.data.config = {
        currentPhase: 'III',
        featureFlags: { duels: 'all', league: 'all' }
    };
    state.data.duels = {
        scopes: {
            promo: {
                activeWindowId: 'D1',
                windows: [{
                    id: 'D1',
                    label: 'Jornada 1',
                    status: 'OPEN',
                    opensAt: isoPlusDays(-2),
                    endsAt: isoPlusDays(5),
                    groupSize: 8,
                    bonusChallengeIds: ['f3_flights', 'ai_prompts'],
                    groups: [{ division: 1, memberIds: ['co_duel', 'co_other'] }],
                    results: {
                        co_duel: {
                            bonusPts: 2,
                            bonusBreakdown: { byChallenge: { f3_flights: 2, ai_prompts: 0 } }
                        }
                    }
                }]
            }
        }
    };

    const co = {
        id: 'co_duel',
        name: 'DuelCo',
        classGroup: 'A',
        deliverables: makeAllDelivered(DELIVERABLES_DEF),
        orders: [{ id: 'ORD-1', status: 'ENTREGADO', total: 100, items: [] }],
        brandApproval: { status: 'APROBADO', driveUrl: 'https://docs.google.com/document/d/1brand' }
    };

    state.user = { admin: false, coId: 'co_duel', role: 'OPERACIONES_IA' };
    let step = ui.getStudentNextStep(co);
    assert.equal(step.directActionView, 'contracts');
    assert.equal(step.subTab, 'league');
    assert.equal(step.leagueSubTab, 'duels');
    assert.equal(step.anchorId, 'student-duels-panel');
    assert.ok(step.missionValue.includes('1 desafío'));

    // Al completar ambos desafíos (2/2) -> desaparece
    state.data.duels.scopes.promo.windows[0].results.co_duel.bonusBreakdown.byChallenge.ai_prompts = 2;
    step = ui.getStudentNextStep(co);
    assert.notEqual(step.anchorId, 'student-duels-panel');
});
