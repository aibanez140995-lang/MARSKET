// tests/unit/block1-student-ux-hygiene.test.mjs
// Regresión v2.1.47 (Bloque 1): Higiene transversal, HUD/Auxiliar y 6 fallos rápidos.

import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { createMarsketContext, ROOT_DIR } from '../helpers/marsket-vm.mjs';

const read = (rel) => fs.readFileSync(path.join(ROOT_DIR, rel), 'utf8');

function makeEl(id = '') {
    const classSet = new Set();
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
            add(...cs) { cs.forEach(c => classSet.add(c)); },
            remove(...cs) { cs.forEach(c => classSet.delete(c)); },
            contains(c) { return classSet.has(c); },
            toggle(c, f) {
                if (f === undefined) {
                    if (classSet.has(c)) classSet.delete(c); else classSet.add(c);
                } else if (f) classSet.add(c); else classSet.delete(c);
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
    const { state, ui, auth } = ctx;
    const elements = {};
    ctx.document.getElementById = (id) => elements[id] || null;
    const modals = [];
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
        brandApproval: { status: 'SIN_PROPUESTA', driveUrl: '' },
        ...coOverrides
    };
    state.data = state.migrate({
        config: {
            currentPhase: 'I',
            featureFlags: { cards: 'on', league: 'off', medals: 'off', brent: 'off' },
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
    return { ctx, state, ui, auth, co: state.data.companies.CO_A1, elements, modals };
}

test('B1-1: getDeadlineStatus (24–72h) usa bg-amber-400 text-black y sin hover rosa ilegible ni rose inline', () => {
    const { ui } = setupCtx('CEO');
    const soonIso = new Date(Date.now() + 48 * 3600000).toISOString();
    const st = ui.getDeadlineStatus(soonIso);
    assert.equal(st.status, 'URGENT');
    assert.match(st.class, /bg-amber-400 text-black/);
    assert.doesNotMatch(st.class, /bg-amber-500\/20/);

    const studentUiFiles = fs.readdirSync(path.join(ROOT_DIR, 'js')).filter(f => f === 'ui-core.js' || f.startsWith('ui-empresa-'));
    for (const file of studentUiFiles) {
        const src = read(`js/${file}`);
        assert.equal(src.includes('hover:bg-mars-pink/30 hover:text-black'), false, `${file} conserva hover rosa ilegible`);
        assert.equal(src.includes('hover:bg-mars-pink hover:text-black'), false, `${file} conserva hover rosa con texto negro`);
        assert.equal(src.includes('rgba(244, 63, 94'), false, `${file} conserva residuo rose inline`);
    }
});

test('B1-2: getStudentNextStep asigna anclas exactas CEO/Finanzas y viewFinance incluye #finance-pending-inbox', () => {
    const ceo = setupCtx('CEO', {
        deliverables: {
            preliminaryReport: { status: 'SUBMITTED_TO_CEO', driveUrl: 'https://docs.google.com/document/d/abc123' }
        }
    });
    const ceoStep = ceo.ui.getStudentNextStep(ceo.co);
    assert.equal(ceoStep.directActionView, 'dashboard');
    assert.equal(ceoStep.anchorId, 'ceo-executive-tray');

    const fin = setupCtx('FINANZAS', {
        deliverables: {
            budgetInitial: { status: 'DELIVERED_TO_TEACHER', driveUrl: 'https://docs.google.com/spreadsheets/d/eco1' }
        },
        orders: [{ id: 'ORD-1', type: 'B2C_ORDER', status: 'PENDIENTE_FINANZAS', total: 50, items: [{ name: 'Aleta', qty: 1, price: 50 }] }]
    });
    const finStep = fin.ui.getStudentNextStep(fin.co);
    assert.equal(finStep.directActionView, 'finance');
    assert.equal(finStep.anchorId, 'finance-pending-inbox');

    const finVp = makeEl('vp');
    fin.ui.viewFinance(finVp);
    assert.equal(finVp.innerHTML.includes('id="finance-pending-inbox"'), true);

    fin.ui.current = 'finance';
    const compactCompass = fin.ui.renderNextStepCompass(fin.co);
    assert.equal(compactCompass.includes('↓ Ir a la tarea'), true);
    assert.equal(compactCompass.includes('<svg '), true, 'En alreadyThere la brújula mantiene visible el icono SVG del tip');
    assert.equal(compactCompass.includes(finStep.tip), true, 'En alreadyThere la brújula mantiene visible el tip de 1 línea');
    assert.equal(compactCompass.includes('💡'), false, 'La brújula ya no debe usar emoji 💡');
});

test('B1-3: RETURNED_BY_TEACHER en hoja_taller_fyq enciende badge-workshop y no duplica badge-deliverables', () => {
    const { ui, co, elements } = setupCtx('TECNICO', {
        deliverables: {
            preliminaryReport: { status: 'DELIVERED_TO_TEACHER', driveUrl: 'https://docs.google.com/document/d/pre1' },
            hoja_taller_fyq: { status: 'CEO_REVISION', returnByTeacher: true, driveUrl: 'https://docs.google.com/document/d/hoja1' }
        }
    });
    // Inyectado post-migrate para comprobar también la guardia defensiva RETURNED_BY_TEACHER (igual que ui-empresa-tech.js)
    co.deliverables.hoja_taller_fyq = { status: 'RETURNED_BY_TEACHER', driveUrl: 'https://docs.google.com/document/d/hoja1' };
    const step = ui.getStudentNextStep(co);
    assert.equal(step.directActionView, 'tech_workshop');
    assert.match(step.missionLabel, /Hoja de Taller/i);

    elements['badge-workshop'] = makeEl('badge-workshop');
    elements['badge-deliverables'] = makeEl('badge-deliverables');
    ui.updateBadges();
    assert.equal(elements['badge-workshop'].innerText, 1);
    assert.equal(elements['badge-workshop'].classList.contains('hidden'), false);
    assert.equal(elements['badge-deliverables'].innerText, 1, 'No debe contar doble hoja_taller_fyq');
});

test('B1-4: Retirar Oferta B2B en viewFinance solo visible para FINANZAS (no CEO)', () => {
    const fin = setupCtx('FINANZAS');
    fin.state.data.b2bMarket = [{ id: 'OF-1', sellerCoId: 'CO_A1', status: 'EN_VENTA', itemName: 'Aleta', qty: 1, price: 20 }];
    const finVp = makeEl('vp');
    fin.ui.viewFinance(finVp);
    assert.equal(finVp.innerHTML.includes('Retirar Oferta'), true);

    const ceo = setupCtx('CEO');
    ceo.state.data.b2bMarket = [{ id: 'OF-1', sellerCoId: 'CO_A1', status: 'EN_VENTA', itemName: 'Aleta', qty: 1, price: 20 }];
    const ceoVp = makeEl('vp');
    ceo.ui.viewFinance(ceoVp);
    assert.equal(ceoVp.innerHTML.includes('Retirar Oferta'), false);
    assert.equal(ceoVp.innerHTML.includes('Gestión: Finanzas'), true);
});

test('B1-5: selectBrandChangeType conserva enlace sin guardar, no fuga entre empresas y logout lo limpia', () => {
    const h = setupCtx('MARKETING', { id: 'CO_A1', brandApproval: { status: 'SIN_PROPUESTA', driveUrl: '' } });
    h.state.data.companies.CO_B1 = { ...h.co, id: 'CO_B1', name: 'Beta Co', brandApproval: { status: 'SIN_PROPUESTA', driveUrl: '' } };
    const input = makeEl('brand-slogan-drive-url');
    input.value = 'https://docs.google.com/document/d/BORRADOR_MKT_123';
    h.elements['brand-slogan-drive-url'] = input;

    h.ui.selectBrandChangeType('LOGO');
    const vp1 = makeEl('vp1');
    h.ui.viewBrand(vp1);
    assert.equal(vp1.innerHTML.includes('BORRADOR_MKT_123'), true, 'Debe conservar el borrador al cambiar chip');

    // No fuga a otra empresa
    h.state.user.coId = 'CO_B1';
    const vp2 = makeEl('vp2');
    h.ui.viewBrand(vp2);
    assert.equal(vp2.innerHTML.includes('BORRADOR_MKT_123'), false, 'No debe filtrar borrador entre empresas');

    // Logout limpia borrador
    h.state.user.coId = 'CO_A1';
    h.auth.logout();
    assert.equal(h.ui._brandDraftUrl, null);
    assert.equal(h.ui._brandDraftCoId, null);
});

test('B1-6: Inicio primero Tu Turno Hoy (móvil y escritorio), Puntuación IGE, sin Contratos duplicado y Auxiliar sin "paridad"', () => {
    const h = setupCtx('AUXILIAR', {
        auxRoleDept: 'TECNICO',
        votingMotions: [{ id: 'M1', status: 'ABIERTA', votes: {} }]
    }, {
        featureFlags: { cards: 'all', league: 'off', medals: 'off', brent: 'off' }
    });
    const pill = h.ui.renderAuxParityPill(h.co);
    assert.equal(/paridad/i.test(pill), false);
    assert.equal(pill.includes('Voto pendiente (1)'), true);
    assert.equal(pill.includes('Apoyando a'), true);

    const vp = makeEl('vp');
    h.ui.viewStudentHome(vp);
    assert.equal(vp.innerHTML.includes('order-1 lg:order-1'), true, 'Tu Turno Hoy debe ir primero en móvil y escritorio');
    assert.equal(vp.innerHTML.includes('Puntuación IGE'), true);
    assert.equal(vp.innerHTML.includes('🤝 Contratos'), false, 'No debe duplicar botón Contratos en quickRightBtn');
    assert.equal(/paridad/i.test(vp.innerHTML), false);
});

test('B1-7: Clases Tailwind nuevas del Bloque 1 están compiladas en css/tailwind.css', () => {
    const css = read('css/tailwind.css');
    for (const token of ['.order-1', '.order-2', '.lg\\:order-1', '.lg\\:order-2', '.bg-amber-400', 'max-w-\\[135px\\]', 'hover\\:bg-mars-pink']) {
        assert.equal(css.includes(token), true, `Falta clase compilada en tailwind.css: ${token}`);
    }
});
