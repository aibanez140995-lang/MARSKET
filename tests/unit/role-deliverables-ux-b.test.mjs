import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import path from 'node:path';

const ROOT = path.resolve(import.meta.dirname, '..', '..');

function loadDeliverablesContext() {
    const domEls = new Map();
    const makeEl = (id = '') => {
        const el = {
            id,
            innerHTML: '',
            innerText: '',
            textContent: '',
            value: '',
            disabled: false,
            dataset: {},
            style: {},
            classList: {
                _set: new Set(),
                add(...cls) { cls.forEach(c => this._set.add(c)); },
                remove(...cls) { cls.forEach(c => this._set.delete(c)); },
                toggle(c, force) {
                    if (force === undefined) {
                        if (this._set.has(c)) this._set.delete(c); else this._set.add(c);
                    } else if (force) this._set.add(c); else this._set.delete(c);
                },
                contains(c) { return this._set.has(c); }
            },
            appendChild(child) {
                this.innerHTML += child.innerHTML || '';
                return child;
            },
            querySelectorAll() { return []; },
            querySelector() { return null; }
        };
        if (id) domEls.set(id, el);
        return el;
    };

    const context = {
        console,
        Math,
        Date,
        Number,
        String,
        Boolean,
        Array,
        Object,
        Map,
        Set,
        JSON,
        RegExp,
        URL,
        encodeURI,
        encodeURIComponent,
        decodeURIComponent,
        setTimeout: () => 0,
        clearTimeout: () => {},
        localStorage: { getItem: () => null, setItem: () => {}, removeItem: () => {} },
        sessionStorage: { getItem: () => null, setItem: () => {}, removeItem: () => {} },
        window: { location: { origin: 'https://marsket.local' }, scrollTo: () => {} },
        document: {
            getElementById: (id) => domEls.get(id) || null,
            createElement: () => makeEl(),
            querySelectorAll: () => [],
            querySelector: () => null,
            addEventListener: () => {}
        },
        auth: { logout: () => {} },
        telemetry: { log: () => {} }
    };

    vm.createContext(context);
    for (const f of ['js/config.js', 'js/state.js', 'js/gamification.js', 'js/ui-core.js', 'js/ui-empresa-core.js']) {
        vm.runInContext(fs.readFileSync(path.join(ROOT, f), 'utf8'), context, { filename: f });
    }
    const exported = vm.runInContext('({ ui, state })', context);
    context.ui = exported.ui;
    context.state = exported.state;

    context.ui.getCurrentPhaseInfo = () => ({ id: 'II', key: 'II' });
    context.ui.isPhaseUnlocked = (p) => p === 'I' || p === 'II' || p === 'III';
    context.ui.isDeliverableLocked = () => false;
    context.ui.notify = () => {};
    context.ui.render = () => {};

    context.state.data = {
        config: { currentPhase: 'II', openPhases: ['I', 'II'] },
        companies: {
            CO_1: {
                id: 'CO_1',
                name: 'ASTRA LABS',
                deliverables: {
                    preliminaryReport: { status: 'DEVUELTO_A_TECNICO', returnReason: 'Falta tabla de masas' },
                    hoja_taller_fyq: { status: 'EN_TALLER_OPERARIO', driveUrl: 'https://docs.google.com/document/d/abc/edit' },
                    budgetPostProto: { status: 'SUBMITTED_TO_CEO', driveUrl: 'https://docs.google.com/spreadsheets/d/xyz/edit' },
                    lenPressRelease: { status: 'DELIVERED_TO_TEACHER', autoEscalatedByDeadline: true, driveUrl: 'https://docs.google.com/document/d/123/edit' }
                }
            }
        }
    };

    return { context, makeEl };
}

test('Entregables Propuesta B: agrupa en Tu turno ahora, Esperando a otros y Entregadas por rol', () => {
    const { context, makeEl } = loadDeliverablesContext();
    const { ui, state } = context;

    // 1. TÉCNICO: devuelto en Tu turno, hoja en taller en Esperando a otros, sin jerga antigua
    state.user = { admin: false, role: 'TECNICO', coId: 'CO_1' };
    ui.roleDeliverablesPhase = 'ALL';
    ui.roleDeliverablesScope = 'MY_ROLE';
    const vpTec = makeEl('vpTec');
    ui.viewRoleDeliverables(vpTec);
    assert.ok(vpTec.innerHTML.includes('🔴 Tu turno ahora'));
    assert.ok(vpTec.innerHTML.includes('⏳ Esperando a otros'));
    assert.ok(vpTec.innerHTML.includes('Corregir'));
    assert.ok(!vpTec.innerHTML.includes('MISIÓN AEROESPACIAL'));
    assert.ok(!vpTec.innerHTML.includes('border-l-rose-400'));

    // 2. CEO: ve entrega pendiente de visado en Tu turno ahora con Aprobar y enviar
    state.user = { admin: false, role: 'CEO', coId: 'CO_1' };
    const vpCeo = makeEl('vpCeo');
    ui.viewRoleDeliverables(vpCeo);
    assert.ok(vpCeo.innerHTML.includes('Aprobar y enviar al docente'));

    // 3. OPERACIONES_IA: ve Hoja de Taller EN_TALLER_OPERARIO en Tu turno ahora con Validar montaje
    state.user = { admin: false, role: 'OPERACIONES_IA', coId: 'CO_1' };
    const vpOps = makeEl('vpOps');
    ui.viewRoleDeliverables(vpOps);
    assert.ok(vpOps.innerHTML.includes('Validar'));

    // 4. Vista Empresa: entregadas colapsadas en <details> conservando ELEVADO POR PLAZO y En manos del docente
    ui.roleDeliverablesScope = 'ALL';
    const vpAll = makeEl('vpAll');
    ui.viewRoleDeliverables(vpAll);
    assert.ok(vpAll.innerHTML.includes('Entregadas al profesorado'));
    assert.ok(vpAll.innerHTML.includes('⚡ ELEVADO POR PLAZO'));
    assert.ok(vpAll.innerHTML.includes('🟢 En manos del docente'));

    // 5. Hoja de Taller sin iniciar (!st) en Fase III espera a Técnico (no entra en Tu turno de Operaciones)
    delete state.data.companies.CO_1.deliverables.hoja_taller_fyq;
    state.user = { admin: false, role: 'OPERACIONES_IA', coId: 'CO_1' };
    ui.setRoleDeliverablesScopeFilter('MY_ROLE');
    ui.setRoleDeliverablesPhaseFilter('III');
    ui.setRoleDeliverablesStatusFilter('ALL');
    ui.setRoleDeliverablesSection('deliverables');
    const vpOpsWait = makeEl('vpOpsWait');
    ui.viewRoleDeliverables(vpOpsWait);
    assert.ok(!vpOpsWait.innerHTML.includes('Validar montaje'));

    // 6. Cambio de sección a Notas y Fechas sin error
    ui.setRoleDeliverablesSection('grades');
    const vpGrades = makeEl('vpGrades');
    ui.viewRoleDeliverables(vpGrades);
    ui.setRoleDeliverablesSection('cronograma');
    const vpCrono = makeEl('vpCrono');
    ui.viewRoleDeliverables(vpCrono);
});

test('Entregables CEO: entregables propios del CEO (Nota de prensa) aparecen en Tu turno ahora con título real y botón de envío', () => {
    const { context, makeEl } = loadDeliverablesContext();
    const { ui, state } = context;

    delete state.data.companies.CO_1.deliverables.lenPressRelease;
    state.user = { admin: false, role: 'CEO', coId: 'CO_1' };
    ui.roleDeliverablesPhase = 'I';
    ui.roleDeliverablesScope = 'MY_ROLE';
    ui.roleDeliverablesStatus = 'ALL';
    ui.roleDeliverablesSection = 'deliverables';

    const vp = makeEl('vpCeoOwn');
    ui.viewRoleDeliverables(vp);

    assert.ok(vp.innerHTML.includes('🔴 Tu turno ahora (1)'));
    assert.ok(!vp.innerHTML.includes('⏳ Esperando a otros'));
    assert.ok(vp.innerHTML.includes('Nota de prensa'));
    assert.ok(vp.innerHTML.includes('Subir enlace Drive (al docente)'));

    // En vista Empresa (ALL) las tarjetas compactas muestran su nombre real (no vacío antes de ·)
    ui.roleDeliverablesScope = 'ALL';
    const vpAll = makeEl('vpCeoAll');
    ui.viewRoleDeliverables(vpAll);
    assert.ok(vpAll.innerHTML.includes('Presupuesto inicial'));
    assert.ok(!vpAll.innerHTML.includes('truncate"> <span'));
});
