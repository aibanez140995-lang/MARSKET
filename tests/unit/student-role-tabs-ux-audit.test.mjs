// tests/unit/student-role-tabs-ux-audit.test.mjs
// Regresión v2.1.46: Auditoría integral de pestañas de roles de alumno (Bloques A–D)

import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { createMarsketContext, ROOT_DIR } from '../helpers/marsket-vm.mjs';

const read = (rel) => fs.readFileSync(path.join(ROOT_DIR, rel), 'utf8');

function makeEl(id = '') {
    return {
        id,
        innerHTML: '',
        innerText: '',
        textContent: '',
        value: '',
        className: '',
        title: '',
        dataset: {},
        children: [],
        style: {},
        classList: {
            _set: new Set(),
            add(...cs) { cs.forEach(c => this._set.add(c)); },
            remove(...cs) { cs.forEach(c => this._set.delete(c)); },
            contains(c) { return this._set.has(c); },
            toggle(c, f) {
                if (f === undefined) {
                    if (this._set.has(c)) this._set.delete(c); else this._set.add(c);
                } else if (f) this._set.add(c); else this._set.delete(c);
            }
        },
        appendChild(ch) { this.children.push(ch); this.innerHTML += (ch.innerHTML || ''); return ch; },
        setAttribute() {},
        removeAttribute() {},
        querySelector: () => null,
        querySelectorAll: () => []
    };
}

function setupCtx(role = 'CEO', coOverrides = {}, cfgOverrides = {}) {
    const ctx = createMarsketContext();
    const { state, ui } = ctx;
    const modals = [];
    const openedWindows = [];
    ctx.window.open = () => {
        const w = { html: '', document: { open() {}, write(s) { w.html += s; }, close() {} }, focus() {}, print() {} };
        openedWindows.push(w);
        return w;
    };
    const baseCo = {
        id: 'CO_A1',
        name: 'Nova Orbital',
        classGroup: 'A',
        balance: 1000,
        ledger: [{ id: 'L1', concept: 'Capital', delta: 1000, date: '01/10/2026' }],
        orders: [],
        bom: [],
        cart: [],
        flightTests: [],
        marketingCampaigns: [],
        aiPrompts: [],
        deliverables: {},
        grades: {},
        roles: {},
        votingMotions: [],
        sanctions: [],
        notifications: [],
        contracts: {},
        ...coOverrides
    };
    state.data = state.migrate({
        config: {
            currentPhase: 'I',
            featureFlags: { cards: 'off', league: 'off', medals: 'off', brent: 'off' },
            ...cfgOverrides
        },
        companies: { CO_A1: baseCo },
        b2bMarket: [],
        news: []
    });
    state.user = { admin: false, isVip: false, role, coId: 'CO_A1' };
    ui.showModal = (title, body, actions) => { modals.push({ title, body, actions }); };
    ui.notify = () => {};
    ui.render = () => {};
    return { ctx, state, ui, co: state.data.companies.CO_A1, modals, openedWindows };
}

test('V2146-A1: modalChangelog y handleHudSuggClick no lanzan ReferenceError para alumnos y respetan Zero-Text', () => {
    const { ui, modals } = setupCtx('TECNICO');
    ui.modalChangelog();
    assert.equal(modals.length, 1);
    assert.equal(modals[0].body.includes('Mi Chuleta'), false, 'No debe abrir la Chuleta en Novedades');
    assert.equal(modals[0].body.includes('APP_VERSION'), false);

    ui.handleHudSuggClick();
    assert.equal(modals.length, 2);
    assert.equal(modals[1].body.includes('<textarea'), false, 'Alumno no debe tener textarea en Sugerencias');
    assert.equal(modals[1].body.includes('<select'), true, 'Alumno debe usar selector tipificado');
});

test('V2146-A2: viewOrders no revienta con b2bTrackerIdx en Denegadas y muestra contadores en pestañas', () => {
    const { ui, state } = setupCtx('FINANZAS', {
        orders: [
            { id: 'ORD-B2B-1', type: 'B2B_BUY_REQUEST', offerId: 'OF-1', status: 'DENEGADO_DOCENTE', total: 25, date: '10/12/2026', items: [{ id: 'P1', name: 'Botella', qty: 1, price: 25 }] },
            { id: 'ORD-B2C-1', type: 'B2C_ORDER', status: 'PENDIENTE_FINANZAS', total: 40, date: '11/12/2026', items: [{ id: 'P2', name: 'Aleta', qty: 1, price: 40 }] }
        ]
    });
    state.data.companies.CO_A1.orders = [
        { id: 'ORD-B2B-1', type: 'B2B_BUY_REQUEST', offerId: 'OF-1', status: 'DENEGADO_DOCENTE', total: 25, date: '10/12/2026', items: [{ id: 'P1', name: 'Botella', qty: 1, price: 25 }] },
        { id: 'ORD-B2C-1', type: 'B2C_ORDER', status: 'PENDIENTE_FINANZAS', total: 40, date: '11/12/2026', items: [{ id: 'P2', name: 'Aleta', qty: 1, price: 40 }] }
    ];
    ui.ordersFilterTab = 'DENEGADAS';
    ui.ordersDeptFilter = 'ALL';
    const vp = makeEl('vp');
    ui.viewOrders(vp);
    assert.equal(vp.innerHTML.includes('En Proceso (1)'), true);
    assert.equal(vp.innerHTML.includes('Completadas (0)'), true);
    assert.equal(vp.innerHTML.includes('Denegadas (1)'), true);
    assert.equal(vp.innerHTML.includes('ORD-B2B-1'), true);
});

test('V2146-A3: Inicio / getStudentHomeTools corrige bomN, grades.final, AESA, pendFin B2B y MY_ROLE', () => {
    const tec = setupCtx('TECNICO', {
        bom: ['ORD-1-0', 'ORD-2-0'],
        orders: [
            { id: 'ORD-1', status: 'EJECUTADO', items: [{ id: 'A', name: 'Botella', qty: 1, price: 10 }, { id: 'B', name: 'Vendido', qty: 1, price: 5, b2bStatus: 'VENDIDO' }] },
            { id: 'ORD-2', status: 'APROBADO_FINANZAS', partialExecuted: true, items: [{ id: 'C', name: 'Aleta', qty: 1, price: 12, executed: true }] }
        ],
        grades: { FYQ: { final: 8.5 }, ECO: { final: 7.5 } }
    });
    const tecTools = tec.ui.getStudentHomeTools(tec.co, 'TECNICO');
    assert.equal(tecTools.find(t => t.id === 'workshop').badge, '2 en cohete');
    const tecVp = makeEl('vp');
    tec.ui.viewStudentHome(tecVp);
    assert.equal(tecVp.innerHTML.includes('8,0'), true, 'Debe calcular Media desde grades.*.final');
    assert.equal(tecVp.innerHTML.includes('Media'), true);

    const ceoPend = setupCtx('CEO', { launchLicense: { status: 'PENDIENTE_DOCENTE' } });
    const aesaPend = ceoPend.ui.getStudentHomeTools(ceoPend.co, 'CEO').find(t => t.id === 'aesa');
    assert.equal(aesaPend.badge, 'En revisión');
    assert.equal(aesaPend.badge === '✓ Activo', false);

    const ceoDen = setupCtx('CEO', { launchLicense: { status: 'DENEGADA' } });
    assert.equal(ceoDen.ui.getStudentHomeTools(ceoDen.co, 'CEO').find(t => t.id === 'aesa').badge, 'Corregir');

    const ceoOk = setupCtx('CEO', { launchLicense: { status: 'APROBADA' } });
    const aesaOk = ceoOk.ui.getStudentHomeTools(ceoOk.co, 'CEO').find(t => t.id === 'aesa');
    assert.equal(aesaOk.badge, '✓ Activo');
    assert.equal(aesaOk.action.includes('exportAesaLicensePDF'), true);

    const fin = setupCtx('FINANZAS', {});
    fin.state.data.b2bMarket = [{ id: 'B2B-1', sellerCoId: 'CO_A1', status: 'PENDIENTE_FINANZAS', price: 20 }];
    const finTools = fin.ui.getStudentHomeTools(fin.co, 'FINANZAS');
    assert.equal(finTools.find(t => t.id === 'approvals').badge, '1 pend.');
    assert.equal(finTools.find(t => t.id === 'eco').action.includes("'MY_ROLE'"), true);
    assert.equal(finTools.find(t => t.id === 'eco').action.includes("'MINE'"), false);
});

test('V2146-A4: ui.navigate resetea scroll, subpestañas pegajosas y respeta workshopTab / subTab', () => {
    const { ui } = setupCtx('CEO');
    ui.current = 'home';
    ui.contractsSubTab = 'league';
    ui._resetScrollOnNextRender = false;
    ui.navigate('contracts');
    assert.equal(ui._resetScrollOnNextRender, true);
    assert.equal(ui.contractsSubTab, 'contracts');

    ui.openStudentLeagueView(); // league off -> no cambia
    ui.contractsSubTab = 'league';
    ui.navigate('contracts', { subTab: 'league' });
    assert.equal(ui.contractsSubTab, 'league');

    ui.current = 'home';
    ui.roleDeliverablesSection = 'grades';
    ui.navigate('role_deliverables');
    assert.equal(ui.roleDeliverablesSection, 'deliverables');

    const tec = setupCtx('TECNICO');
    tec.ui.workshopTab = 'hoja';
    tec.ui.navigate('tech_workshop', { workshopTab: 'pieces' });
    assert.equal(tec.ui.workshopTab, 'pieces');
    assert.equal(tec.ui.current, 'engineering');
    assert.equal(tec.ui.engineeringSubTab, 'tech_workshop');
});

test('V2146-B: Auxiliar con PIN sin departamento desbloqueado, chuleta propia y Fechas sincronizadas', () => {
    const ceo = setupCtx('CEO', {
        roles: { AUXILIAR: '5555' },
        auxRoleDept: '',
        auxRoleRequest: { status: 'INACTIVO', dept: '', pin: '5555' }
    });
    ceo.ui.modalCreateAuxRole();
    assert.equal(ceo.modals.length, 1);
    assert.equal(ceo.modals[0].body.includes('id="aux-dept-select"'), true, 'Debe permitir elegir departamento cuando no tiene auxRoleDept');
    assert.equal(ceo.modals[0].body.includes('text-base sm:text-sm'), true, 'Input PIN debe llevar 16px en móvil');

    const aux = setupCtx('AUXILIAR', { auxRoleDept: '' });
    aux.ui.printStudentRoleCheatSheetPDF();
    assert.equal(aux.openedWindows.length, 1);
    assert.equal(aux.openedWindows[0].html.includes('Socio Auxiliar'), true);
    assert.equal(aux.openedWindows[0].html.includes('Dirección General (CEO)'), false);

    const crono = setupCtx('CEO', {}, {
        deliverableSchedule: { preliminaryReport: { deadline: '2026-12-29T23:59' } }
    });
    const htmlCrono = crono.ui.renderCronogramaSection('CO_A1');
    assert.equal(htmlCrono.includes('2026-12-29 23:59'), true, 'Debe leer deadline desde deliverableSchedule');
    assert.equal(htmlCrono.includes('Gestionar Rol Observador'), false, 'No debe conservar botón obsoleto Rol Observador');
});

test('V2146-C/D: Banco de Vuelos sin pistas (Regla #27), 3 chips Marca, DOC_12 permCheck y PHP ailog', () => {
    const tec = setupCtx('TECNICO', {
        launchLicense: { status: 'SIN_SOLICITAR' },
        flightTests: []
    });
    const vpTech = makeEl('vp');
    tec.ui.viewTech(vpTech);
    assert.equal(vpTech.innerHTML.includes('Banco de Vuelos'), true);
    assert.equal(vpTech.innerHTML.includes('Permiso de Vuelo (AESA) aprobado'), true);
    assert.equal(vpTech.innerHTML.includes('reactivo limitante'), false);
    assert.equal(vpTech.innerHTML.includes('estequiometr'), false);

    tec.co.launchLicense = { status: 'APROBADA' };
    tec.co.flightTests = [{ id: 'F1', date: '18/12/2026', bottle: 'PET 1.5L Lisa Cilíndrica', naHCO3: 10, vinegar: 100, costEurV: 50, heightMm: 5000 }];
    tec.ui.modalEditFlightTest('F1');
    assert.equal(tec.modals[0].body.includes('Bicarbonato (g)'), true);
    assert.equal(tec.modals[0].body.includes('Mediciones h1 / h2 (opcional)'), true);
    assert.equal(tec.modals[0].body.includes('media'), false);

    const mkt = setupCtx('MARKETING', {
        marketingCampaigns: [{ id: 'C1', packageId: 'MK-TRA', packageName: 'Tradicional', status: 'ACTIVO', totalActions: 3, executedActions: [] }]
    });
    const vpBrand = makeEl('vp');
    mkt.ui.viewBrand(vpBrand);
    assert.equal(vpBrand.innerHTML.includes('data-change-type="AMBOS"'), true);
    assert.equal(vpBrand.innerHTML.includes('data-change-type="SLOGAN"'), true);
    assert.equal(vpBrand.innerHTML.includes('data-change-type="LOGO"'), true);

    mkt.ui.modalRejectMktAction('C1', 'A1');
    const rejModal = mkt.modals[mkt.modals.length - 1];
    assert.equal(rejModal.body.includes('reject-mkt-perm-check'), true);
    assert.equal(rejModal.body.includes('Fomento centros de enseñanza (Lector)'), true);

    const phpSrc = read('api/index.php');
    const invIdx = phpSrc.indexOf("case 'INVALIDATE_AI_PROMPT':");
    const invBlock = phpSrc.slice(invIdx, invIdx + 2500);
    assert.equal(invBlock.includes("'view' => 'ailog'"), true);
    assert.equal(invBlock.includes("'view' => 'ai_log'"), false);
});
