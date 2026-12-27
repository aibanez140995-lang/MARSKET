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

function makeFakeElement(id) {
    const classes = new Set(['hidden']);
    return {
        id,
        innerText: '',
        innerHTML: '',
        children: [],
        appendChild(child) { this.children.push(child); },
        classList: {
            add(...names) { names.forEach(n => classes.add(n)); },
            remove(...names) { names.forEach(n => classes.delete(n)); },
            contains(name) { return classes.has(name); }
        }
    };
}

test('T16-BUG-01: TEST simulatedPhase desbloquea pestaña de fase y bloquea fases sin catálogo o cerradas', () => {
    const ctx = createMarsketContext();
    const { state } = ctx;
    state.data.config = {
        currentPhase: 'I',
        contractWindows: {
            I: { openDate: isoPlusDays(-10), closeDate: isoPlusDays(-5) },
            II: { openDate: isoPlusDays(-5), closeDate: isoPlusDays(-1) },
            III: { openDate: isoPlusDays(30), closeDate: isoPlusDays(60) },
            IV: { openDate: isoPlusDays(90), closeDate: isoPlusDays(120) }
        }
    };
    const testCo = {
        id: 'sandbox_phase3',
        classGroup: 'TEST',
        isTestCompany: true,
        simulatedPhase: 'III',
        deliverables: {},
        contracts: {}
    };
    state.user = { admin: false, coId: 'sandbox_phase3', role: 'CEO' };
    state.data.companies = { sandbox_phase3: testCo };

    assert.equal(state.isContractPhaseUnlocked('I', testCo), true);
    assert.equal(state.isContractPhaseUnlocked('II', testCo), true);
    assert.equal(state.isContractPhaseUnlocked('III', testCo), true);
    assert.equal(state.isContractPhaseUnlocked('IV', testCo), false);
    assert.deepEqual(Array.from(state.getOpenContractWindowPhases(testCo)), ['III']);
    assert.equal(state.isContractSelectionWindowOpen('III', testCo), true);
    assert.equal(state.isContractSelectionWindowOpen('V', testCo), false);

    // Empresa real en Fase I con ventana cerrada no tiene fases abiertas
    const realCo = {
        id: 'real_co',
        classGroup: 'A',
        deliverables: {},
        contracts: {}
    };
    assert.equal(state.isContractSelectionWindowOpen('III', realCo), false);
    assert.deepEqual(Array.from(state.getOpenContractWindowPhases(realCo)), []);
});

test('T16-BUG-02 y T16-BUG-03: sin DOC_4 no hay globo rojo ni banner CEO; roles NO-CEO no ven #badge-contracts', () => {
    const ctx = createMarsketContext();
    const { state, ui } = ctx;
    state.data.config = {
        currentPhase: 'I',
        contractWindows: {
            I: { openDate: isoPlusDays(-1), closeDate: isoPlusDays(5) },
            II: { openDate: isoPlusDays(30), closeDate: isoPlusDays(60) },
            III: { openDate: isoPlusDays(60), closeDate: isoPlusDays(90) },
            IV: { openDate: isoPlusDays(90), closeDate: isoPlusDays(120) }
        }
    };
    const co = {
        id: 'co_b2',
        classGroup: 'A',
        deliverables: {},
        contracts: {},
        orders: [],
        marketingCampaigns: [],
        votingMotions: []
    };
    state.data.companies = { co_b2: co };

    const badgeContracts = makeFakeElement('badge-contracts');
    ctx.document.getElementById = (id) => (id === 'badge-contracts' ? badgeContracts : null);

    // CEO sin DOC_4 en Fase I -> no se muestra globo rojo
    state.user = { admin: false, coId: 'co_b2', role: 'CEO' };
    ui.updateBadges();
    assert.equal(badgeContracts.classList.contains('hidden'), true);
    const toolsNoDoc4 = ui.getStudentHomeTools(co, 'CEO');
    const ctrCardNoDoc4 = toolsNoDoc4.find(t => t.id === 'contracts');
    assert.ok(ctrCardNoDoc4);
    assert.equal(ctrCardNoDoc4.badge, 'Falta Presupuesto');
    assert.equal(ctrCardNoDoc4.alertCount, 0);

    // Con DOC_4 entregado -> CEO sí ve globo rojo 1; TECNICO no
    co.deliverables.budgetInitial = { status: 'DELIVERED_TO_TEACHER', driveUrl: 'https://docs.google.com/document/d/1ok' };
    ui.updateBadges();
    assert.equal(badgeContracts.classList.contains('hidden'), false);
    assert.equal(String(badgeContracts.innerText), '1');

    state.user = { admin: false, coId: 'co_b2', role: 'TECNICO' };
    ui.updateBadges();
    assert.equal(badgeContracts.classList.contains('hidden'), true);
});

test('T16-BUG-04: prórroga individual en fase anterior aparece en getStudentNextStep del CEO', () => {
    const ctx = createMarsketContext();
    const { state, ui, DELIVERABLES_DEF } = ctx;
    state.data.config = {
        currentPhase: 'II',
        contractWindows: {
            I: { openDate: isoPlusDays(-30), closeDate: isoPlusDays(-20) },
            II: { openDate: isoPlusDays(-10), closeDate: isoPlusDays(-5) },
            III: { openDate: isoPlusDays(30), closeDate: isoPlusDays(60) },
            IV: { openDate: isoPlusDays(90), closeDate: isoPlusDays(120) }
        }
    };
    const co = {
        id: 'co_ov',
        classGroup: 'A',
        deliverables: makeAllDelivered(DELIVERABLES_DEF),
        contracts: {},
        contractWindowOverrides: {
            I: { until: Date.now() + 86400000 * 2, bypassBudget: true }
        }
    };
    state.data.companies = { co_ov: co };
    state.user = { admin: false, coId: 'co_ov', role: 'CEO' };

    const step = ui.getStudentNextStep(co);
    assert.equal(step.missionLabel, 'Contrato Fase I');
    assert.equal(step.directActionView, 'contracts');
});

test('T16-BUG-05: RETURNED_BY_TEACHER se detecta en getCeoPendingSummary y #badge-deliverables del CEO', () => {
    const ctx = createMarsketContext();
    const { state, ui, DELIVERABLES_DEF } = ctx;
    state.data.config = { currentPhase: 'I' };
    const ceoDef = DELIVERABLES_DEF.find(d => d.role === 'CEO');
    assert.ok(ceoDef);

    const co = {
        id: 'co_ret',
        classGroup: 'A',
        deliverables: {
            ...makeAllDelivered(DELIVERABLES_DEF, [ceoDef.key]),
            [ceoDef.key]: { status: 'RETURNED_BY_TEACHER', driveUrl: 'https://docs.google.com/document/d/1ret' }
        },
        orders: [],
        marketingCampaigns: [],
        votingMotions: []
    };
    state.data.companies = { co_ret: co };
    state.user = { admin: false, coId: 'co_ret', role: 'CEO' };

    const sum = ui.getCeoPendingSummary(co);
    assert.equal(sum.teacherReturnedDefs.some(d => d.key === ceoDef.key), true);
    assert.ok(sum.badgeCount >= 1);

    const badgeDeliv = makeFakeElement('badge-deliverables');
    ctx.document.getElementById = (id) => (id === 'badge-deliverables' ? badgeDeliv : null);
    ui.updateBadges();
    assert.equal(badgeDeliv.classList.contains('hidden'), false);
    assert.equal(String(badgeDeliv.innerText), '1');
});

test('T16-BUG-06: #badge-orders para TECNICO no se enciende por pedidos en turno de otro rol', () => {
    const ctx = createMarsketContext();
    const { state, ui } = ctx;
    state.data.config = { currentPhase: 'II' };
    const co = {
        id: 'co_ord',
        classGroup: 'A',
        deliverables: {},
        orders: [
            { id: '1', status: 'PENDIENTE_FINANZAS' },
            { id: '2', status: 'PENDIENTE_DOCENTE' },
            { id: '3', status: 'APROBADO_FINANZAS' },
            { id: '4', status: 'APROBADO_DOCENTE' }
        ]
    };
    state.data.companies = { co_ord: co };
    state.user = { admin: false, coId: 'co_ord', role: 'TECNICO' };

    const badgeOrders = makeFakeElement('badge-orders');
    const badgeMore = makeFakeElement('badge-student-more');
    ctx.document.getElementById = (id) => (id === 'badge-orders' ? badgeOrders : (id === 'badge-student-more' ? badgeMore : null));
    ui.updateBadges();
    assert.equal(badgeOrders.classList.contains('hidden'), true);
    assert.equal(badgeMore.classList.contains('hidden'), true);
});

test('T16-BUG-07: Anuncio de Lengua Fase II (lenAd) devuelto aparece en CEO y Marketing', () => {
    const ctx = createMarsketContext();
    const { state, ui, DELIVERABLES_DEF } = ctx;
    state.data.config = { currentPhase: 'II' };
    const co = {
        id: 'co_len2',
        classGroup: 'A',
        deliverables: makeAllDelivered(DELIVERABLES_DEF),
        pressReleases: {
            II: { status: 'RETURNED', subsanacionDeadline: isoPlusDays(3) }
        },
        brandApproval: { status: 'APROBADO', driveUrl: 'https://docs.google.com/document/d/1brand' }
    };
    state.data.companies = { co_len2: co };

    state.user = { admin: false, coId: 'co_len2', role: 'CEO' };
    const sum = ui.getCeoPendingSummary(co);
    assert.equal(sum.returnedPress.length, 1);

    state.user = { admin: false, coId: 'co_len2', role: 'MARKETING' };
    const mktStep = ui.getStudentNextStep(co);
    assert.equal(mktStep.missionLabel, 'Subsanación docente');
    assert.ok(mktStep.missionValue.includes('Fase II'));
});

test('T16-BUG-08: tarjetas de Inicio muestran estado real de Duelos y "Sin vuelos" en Fase III/IV', () => {
    const ctx = createMarsketContext();
    const { state, ui } = ctx;
    state.data.config = {
        currentPhase: 'III',
        featureFlags: { duels: 'all', league: 'all' },
        contractWindows: {}
    };
    const co = {
        id: 'co_d8',
        classGroup: 'A',
        launchLicense: { status: 'APROBADA' },
        deliverables: {},
        flightTests: [],
        orders: [],
        contracts: {}
    };
    state.data.companies = { co_d8: co };

    // Sin ventanas de Duelos -> "Próximamente"
    state.data.duels = { scopes: { promo: { windows: [] } } };
    state.user = { admin: false, coId: 'co_d8', role: 'CEO' };
    let duelCard = ui.getStudentHomeTools(co, 'CEO').find(t => t.id === 'duels');
    assert.equal(duelCard?.badge, 'Próximamente');

    // Con ventana cerrada -> "Cerrado"
    state.data.duels = { scopes: { promo: { windows: [{ id: 'w1', status: 'SETTLED', effectiveStatus: 'SETTLED' }] } } };
    duelCard = ui.getStudentHomeTools(co, 'CEO').find(t => t.id === 'duels');
    assert.equal(duelCard?.badge, 'Cerrado');

    // Con ventana OPEN -> "En curso"
    state.data.duels = { scopes: { promo: { windows: [{ id: 'w2', status: 'OPEN', effectiveStatus: 'OPEN' }] } } };
    duelCard = ui.getStudentHomeTools(co, 'CEO').find(t => t.id === 'duels');
    assert.equal(duelCard?.badge, 'En curso');

    // Técnico en Fase III con 0 vuelos -> "Sin vuelos"
    state.user = { admin: false, coId: 'co_d8', role: 'TECNICO' };
    const techCard = ui.getStudentHomeTools(co, 'TECNICO').find(t => t.id === 'tech');
    assert.equal(techCard?.badge, 'Sin vuelos');
});
