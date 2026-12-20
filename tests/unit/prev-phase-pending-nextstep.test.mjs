import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import path from 'node:path';

const uiCorePath = path.resolve(process.cwd(), 'js/ui-core.js');
const gamPath = path.resolve(process.cwd(), 'js/gamification.js');
const uiCoreSrc = fs.readFileSync(uiCorePath, 'utf8');
const gamSrc = fs.readFileSync(gamPath, 'utf8');

function loadCtx(role) {
    const defs = [
        { key: 'brandIdentity_dec', role: 'MARKETING', phase: 'I', shortName: 'Identidad Dic', name: 'Identidad Dic', defaultDate: '2026-12-15' },
        { key: 'budgetInit', role: 'FINANZAS', phase: 'I', shortName: 'Presupuesto Inicial', name: 'Presupuesto Inicial', defaultDate: '2026-12-10' },
        { key: 'goniometer_mat', role: 'OPERACIONES_IA', phase: 'II', shortName: 'Goniómetro (MAT)', name: 'Goniómetro (MAT)', defaultDate: '2027-01-20' }
    ];
    const sandbox = {
        console, Intl, Date, Math, Number, String, Boolean, Array, Object, Set, Map, RegExp,
        DELIVERABLES_DEF: defs,
        document: { getElementById: () => null, querySelector: () => null, querySelectorAll: () => [] },
        window: {},
        state: {
            user: { role, coId: 'CO_1', admin: false },
            data: { config: { currentPhase: 'II', deliverableSchedule: {}, deadlines: {} }, companies: {} },
            isContractSelectionWindowOpen: () => false
        }
    };
    vm.createContext(sandbox);
    vm.runInContext(gamSrc + '\nthis.gamification = gamification;', sandbox);
    vm.runInContext(uiCoreSrc + '\nthis.ui = ui;', sandbox);
    sandbox.ui.getCurrentPhaseKey = () => 'II';
    sandbox.ui.getDeliverablePhase = (k) => (defs.find(d => d.key === k)?.phase || 'I');
    sandbox.ui.isDeliverableLocked = () => false;
    sandbox.ui.isLaunchLicenseUnlocked = () => false;
    sandbox.ui.getEffectiveRole = () => role;
    return sandbox;
}

test('CEO en Fase II con entregable de Fase I sin entregar ve alerta de Fase I y NO Fase II', () => {
    const { ui } = loadCtx('CEO');
    const co = {
        id: 'CO_1',
        name: 'TestCo',
        deliverables: {
            brandIdentity_dec: { status: 'DELIVERED_TO_TEACHER', driveUrl: 'https://docs.google.com/document/d/abc' }
            // budgetInit (Fase I) sin entregar
        }
    };
    const res = ui.getStudentNextStep(co);
    assert.match(res.missionLabel, /Fase I/);
    assert.match(res.missionValue, /Presupuesto Inicial/);
    assert.equal(res.directActionView, 'role_deliverables');
    assert.equal(res.directScope, 'ALL');
});

test('Departamento FINANZAS en Fase II con entregable de Fase I sin entregar lo prioriza como entrega atrasada', () => {
    const { ui } = loadCtx('FINANZAS');
    const co = { id: 'CO_1', name: 'TestCo', deliverables: {} };
    const res = ui.getStudentNextStep(co);
    assert.match(res.missionLabel, /Fase I/);
    assert.match(res.missionValue, /Presupuesto Inicial/);
    assert.equal(res.directActionView, 'role_deliverables');
});

test('CEO con visado SUBMITTED_TO_CEO mantiene prioridad sobre atraso de otro departamento', () => {
    const { ui } = loadCtx('CEO');
    const co = {
        id: 'CO_1',
        name: 'TestCo',
        deliverables: {
            goniometer_mat: { status: 'SUBMITTED_TO_CEO', driveUrl: 'https://docs.google.com/document/d/xyz' }
        }
    };
    const res = ui.getStudentNextStep(co);
    assert.match(res.missionValue, /Visar/);
    assert.equal(res.directActionView, 'dashboard');
});

test('getBarColorMeta usa Opción C (50 Cian, 65 Oro, 78 Élite)', () => {
    const { gamification } = loadCtx('CEO');
    assert.equal(gamification.getBarColorMeta(49).label, 'Acero');
    assert.equal(gamification.getBarColorMeta(50).label, 'Cian');
    assert.equal(gamification.getBarColorMeta(64).label, 'Cian');
    assert.equal(gamification.getBarColorMeta(65).label, 'Oro');
    assert.equal(gamification.getBarColorMeta(77).label, 'Oro');
    assert.equal(gamification.getBarColorMeta(78).label, 'Élite');
});
