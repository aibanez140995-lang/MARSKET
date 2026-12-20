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

test('getBarColorMeta usa Opción 2 Espejo + Láser Rubí-Rosa (50 Cian, 65 Oro, 78 Élite)', () => {
    const { gamification } = loadCtx('CEO');
    const acero = gamification.getBarColorMeta(49);
    const cian = gamification.getBarColorMeta(50);
    const cianTop = gamification.getBarColorMeta(64);
    const oro = gamification.getBarColorMeta(65);
    const oroTop = gamification.getBarColorMeta(77);
    const elite = gamification.getBarColorMeta(78);

    assert.equal(acero.label, 'Acero');
    assert.equal(acero.bg, '#94a3b8');
    assert.equal(acero.cls, 'bg-slate-400');
    assert.equal(acero.textCls, 'text-slate-300');

    assert.equal(cian.label, 'Cian');
    assert.equal(cian.color, '#00f0ff');
    assert.equal(cian.cls, 'bg-mars-cyan');
    assert.equal(cianTop.label, 'Cian');

    assert.equal(oro.label, 'Oro');
    assert.equal(oro.color, '#ffd700');
    assert.equal(oro.cls, 'bg-amber-400');
    assert.equal(oroTop.label, 'Oro');

    assert.equal(elite.label, 'Élite');
    assert.equal(elite.color, '#ff66a8');
    assert.match(elite.bg, /#ff0055/);
    assert.match(elite.bg, /#ff66a8/);
    assert.equal(elite.cls, 'bg-mars-magenta');
    assert.equal(elite.textCls, 'text-mars-pink-soft');
});
