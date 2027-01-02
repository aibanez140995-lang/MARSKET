import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { createMarsketContext } from '../helpers/marsket-vm.mjs';

const read = (p) => fs.readFileSync(p, 'utf8');

test('P3-1: Orden de validación Drive (validateStudentDriveUrl antes que requireDrivePermCheck) en las 4 funciones', () => {
    const techJs = read('js/ui-empresa-tech.js');
    const opsJs = read('js/ui-empresa-ops.js');

    const assertOrder = (src, fnSig, label) => {
        const start = src.indexOf(fnSig);
        assert.notEqual(start, -1, `No se encontró ${fnSig}`);
        const slice = src.slice(start, start + 1400);
        const valIdx = slice.indexOf('this.validateStudentDriveUrl');
        const permIdx = slice.indexOf('this.requireDrivePermCheck');
        assert.ok(valIdx > 0, `${label}: falta validateStudentDriveUrl`);
        assert.ok(permIdx > 0, `${label}: falta requireDrivePermCheck`);
        assert.ok(valIdx < permIdx, `${label}: validateStudentDriveUrl debe ejecutarse ANTES que requireDrivePermCheck`);
    };

    assertOrder(techJs, 'techSendHojaTaller()', 'techSendHojaTaller');
    assertOrder(techJs, 'async submitSpecialItem()', 'submitSpecialItem');
    assertOrder(techJs, 'async resubmitSpecialItem(reqId)', 'resubmitSpecialItem');
    assertOrder(opsJs, 'async confirmTallerReturnReason()', 'confirmTallerReturnReason');
});

test('P3-2: modalReportAI conecta input-bitacora-perm-check y usa estructura de 3 pasos', () => {
    const ctx = createMarsketContext();
    const { state, ui } = ctx;
    state.user = { role: 'OPERACIONES_IA', coId: 'CO-AI' };
    state.data = { companies: { 'CO-AI': { id: 'CO-AI', name: 'Astro', aiPrompts: [], deliverables: {} } } };
    let capturedArgs = null;
    ui.renderDriveTestBtnHtml = (...args) => {
        capturedArgs = args;
        return { btn: '<button>Test Drive</button>', checkbox: '<input type="checkbox" id="input-bitacora-perm-check">' };
    };
    let modalHtml = '';
    ui.showModal = (_title, html) => { modalHtml = html; };

    ui.modalReportAI();
    assert.deepEqual(capturedArgs, ['input-bitacora-url', 'input-bitacora-perm-check']);
    assert.ok(modalHtml.includes('Test Drive'));
    assert.ok(!modalHtml.includes('[object Object]'));
    assert.ok(modalHtml.includes('id="input-bitacora-perm-check"'));
    assert.ok(modalHtml.includes('1. Prepara el documento'));
    assert.ok(modalHtml.includes('2. Pega el enlace'));
    assert.ok(modalHtml.includes('3. Comprueba permisos y envía'));
    assert.ok(modalHtml.includes('(no /copy)'));
});

test('P3-3: Campos decimales usan type="text" inputmode="decimal" y rechazan texto / aceptan coma', () => {
    const techJs = read('js/ui-empresa-tech.js');
    const opsJs = read('js/ui-empresa-ops.js');

    for (const id of ['b2b-sell-price', 'ft-nahco3', 'ft-acid-conc', 'ft-cost', 'edit-ft-nahco3', 'edit-ft-cost', 'edit-ft-acid-conc']) {
        const idx = techJs.indexOf(`id="${id}"`);
        assert.ok(idx !== -1, `No se encontró input #${id}`);
        const tag = techJs.slice(Math.max(0, idx - 120), idx + 80);
        assert.ok(tag.includes('type="text"'), `#${id} debe ser type="text"`);
        assert.ok(tag.includes('inputmode="decimal"'), `#${id} debe tener inputmode="decimal"`);
    }

    const eurIdx = opsJs.indexOf('id="real-eur-');
    assert.ok(eurIdx !== -1, 'No se encontró input #real-eur-*');
    const eurTag = opsJs.slice(Math.max(0, eurIdx - 120), eurIdx + 80);
    assert.ok(eurTag.includes('type="text"'), '#real-eur-* debe ser type="text"');
    assert.ok(eurTag.includes('inputmode="decimal"'), '#real-eur-* debe tener inputmode="decimal"');
});

test('P3-4: Confirmación universal (confirmAction) en executePhysicalOrder, submitFlightTest (sin pistas) y confirmSellB2B', async () => {
    const ctx = createMarsketContext();
    const { state, ui } = ctx;
    const co = {
        id: 'CO-P3',
        name: 'Falcon',
        balance: 500,
        launchLicense: { status: 'APROBADA' },
        bom: ['ORD-1-0'],
        flightTests: [],
        orders: [{
            id: 'ORD-1',
            type: 'B2C',
            status: 'APROBADO_FINANZAS',
            items: [{ name: 'Botella', qty: 2, price: 10, executed: false }]
        }]
    };
    state.user = { role: 'OPERACIONES_IA', coId: 'CO-P3' };
    state.data = { companies: { 'CO-P3': co } };
    state.calculateBomCost = () => 20;

    let confirmCalls = [];
    ui.confirmAction = (title, msg, cb, btnLabel) => {
        confirmCalls.push({ title, msg, cb, btnLabel });
    };
    ui.notify = () => {};
    ui.render = () => {};

    // 1. executePhysicalOrder (recepción completa, 0 pendientes desmarcados)
    const opsEls = {
        'assembled-ORD-1-0': { checked: true },
        'real-eur-ORD-1-0': { value: '2,50', scrollIntoView: () => {}, focus: () => {} },
        'real-shop-ORD-1-0': { value: 'Mercadona', scrollIntoView: () => {}, focus: () => {} }
    };
    ctx.document.getElementById = (id) => opsEls[id] || null;
    await ui.executePhysicalOrder('ORD-1');
    assert.equal(confirmCalls.length, 1);
    assert.ok(confirmCalls[0].title.includes('Confirmar recepción'));
    assert.ok(confirmCalls[0].msg.includes('20.00 €v'));
    assert.ok(confirmCalls[0].msg.includes('2.50 €'));
    assert.ok(confirmCalls[0].msg.includes('no descuenta más €v'));

    // 2. submitFlightTest (cero pistas científicas)
    confirmCalls = [];
    state.user = { role: 'TECNICO', coId: 'CO-P3' };
    const ftEls = {
        'ft-bottle': { value: 'PET 1.5L' },
        'ft-nahco3': { value: '15,5', scrollIntoView: () => {}, focus: () => {} },
        'ft-vinegar': { value: '150', scrollIntoView: () => {}, focus: () => {} },
        'ft-acid-conc': { value: '5', scrollIntoView: () => {}, focus: () => {} },
        'ft-cost': { value: '20,00', scrollIntoView: () => {}, focus: () => {} },
        'ft-height-mm': { value: '6000', scrollIntoView: () => {}, focus: () => {} },
        'ft-video-url': { value: '' }
    };
    ctx.document.getElementById = (id) => ftEls[id] || null;
    await ui.submitFlightTest();
    assert.equal(confirmCalls.length, 1);
    assert.ok(confirmCalls[0].title.includes('Confirmar registro de vuelo'));
    assert.ok(confirmCalls[0].msg.includes('6000 mm'));
    assert.ok(confirmCalls[0].msg.includes('300.00'));
    assert.ok(!/limitante|estequiom|media\s+trig|h1|h2/i.test(confirmCalls[0].msg));

    // 3. confirmSellB2B (aviso de retirada del cohete al vender todas las uds)
    confirmCalls = [];
    co.orders[0].items[0].executed = true;
    const b2bEls = {
        'b2b-sell-price': { value: '8,50' },
        'b2b-sell-qty': { value: '2' },
        'b2b-sell-reason': { value: (ctx.B2B_SELL_REASONS_DEF && ctx.B2B_SELL_REASONS_DEF[0]) || 'Excedente de material' }
    };
    ctx.document.getElementById = (id) => b2bEls[id] || null;
    await ui.confirmSellB2B('ORD-1', 0);
    assert.equal(confirmCalls.length, 1);
    assert.ok(confirmCalls[0].title.includes('Confirmar venta de 2.ª mano'));
    assert.ok(confirmCalls[0].msg.includes('retirará de la lista de piezas del cohete'));
});

test('P3-5: UX Taller, Bitácora IA (pending arriba + salto 4A/4B + filtro AUX), Auxiliar y español de aula', () => {
    const techJs = read('js/ui-empresa-tech.js');
    const opsJs = read('js/ui-empresa-ops.js');

    assert.ok(techJs.includes("marsIcon('handshake', 'w-4 h-4 shrink-0')"));
    assert.ok(techJs.includes('Vender sobra'));
    assert.ok(opsJs.includes("marsIcon('home', 'w-4 h-4 shrink-0')"));
    assert.ok(opsJs.includes('Todo de casa / reciclado'));
    assert.ok(opsJs.includes("applyShopToOrder('${this.escapeJsArg(order.id)}', 'Material de casa / Reciclado')"));
    assert.ok(!opsJs.includes('PARTIDAS ·'));
    assert.ok(opsJs.includes('Confirmar ${selCount} de ${boxes.length} piezas'));
    assert.ok(opsJs.includes('id="ailog-bitacora-section"'));
    assert.ok(opsJs.includes("ui.scrollToAnchor('ailog-bitacora-section')"));
    assert.ok(opsJs.includes("hasAuxPrompts ? [{ k: 'AUXILIAR', label: 'AUX' }] : []"));
    assert.ok(opsJs.includes('${pendingPrompts.length > 0 ? pendingHtml : \'\'}'));
    assert.ok(!opsJs.includes('!isOps && pendingPrompts.length > 0 ? pendingHtml'));

    // Paridad Auxiliar y clases TDAH/móvil
    assert.ok(techJs.includes('o su Auxiliar vinculado'));
    assert.ok(opsJs.includes('o su Auxiliar vinculado'));
    assert.ok(!techJs.includes('overscroll-contain'));
    assert.ok(!opsJs.includes('overscroll-contain'));
    assert.ok(opsJs.includes('text-base sm:text-xs p-2.5 rounded outline-none'));
    assert.ok(!techJs.includes('Mix (Sól/Líq)'));
    assert.ok(techJs.includes('Mezcla (g / ml)'));
    assert.ok(techJs.includes('% Ácido vinagre (ej. 5)'));
    assert.ok(techJs.includes('hover:bg-white') && !techJs.includes('hover:bg-mars-pink hover:text-black'));
    assert.ok(!opsJs.includes('hover:bg-mars-pink hover:text-black'));
});

test('P3-6: Smoke test modalSpecialItem abre sin ReferenceError', () => {
    const ctx = createMarsketContext();
    const { state, ui } = ctx;
    state.user = { role: 'TECNICO', coId: 'CO-SP' };
    state.data = { companies: { 'CO-SP': { id: 'CO-SP', name: 'Nova', balance: 200 } } };
    let modalHtml = '';
    ui.showModal = (_title, html) => { modalHtml = html; };
    ui.modalSpecialItem();
    assert.ok(modalHtml.includes('special-item-category'));
    assert.ok(modalHtml.includes('(no /copy)'));
    assert.ok(!modalHtml.includes('Prototipo'));
});
