import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { createMarsketContext } from '../helpers/marsket-vm.mjs';

test('C1-01 y C1-02 (ui-empresa-finance.js): viewFinance no queda en blanco para no-FINANZAS y renderShoppingExportBar usa escapeJsArg', () => {
    const { ui, state, document } = createMarsketContext();

    // C1-02: escapeJsArg escapa comillas simples y barras invertidas en onclick
    const barHtml = ui.renderShoppingExportBar("ORD'1\\2");
    const expectedEsc = ui.escapeJsArg("ORD'1\\2");
    assert.ok(barHtml.includes(`ui.copyShoppingListForSheets('${expectedEsc}')`), 'copyShoppingListForSheets debe usar escapeJsArg');
    assert.ok(barHtml.includes(`ui.exportShoppingListCSV('${expectedEsc}')`), 'exportShoppingListCSV debe usar escapeJsArg');
    const finSrc = fs.readFileSync('js/ui-empresa-finance.js', 'utf8');
    assert.match(finSrc, /renderShoppingExportBar\(orderId = null, compact = false\) \{\s*const arg = orderId \? `'\$\{this\.escapeJsArg\(orderId\)\}'` : '';/);

    // C1-01: CEO con 1 pedido pendiente abre por defecto en Movimientos y Sheets (ledger)
    state.data.companies = {
        'CO-01': {
            id: 'CO-01',
            name: 'TestCo',
            balance: 500,
            orders: [{ id: '001', status: 'PENDIENTE_FINANZAS', items: [{ name: 'Tubo', qty: 1, price: 20 }] }],
            marketingCampaigns: [],
            deliverables: {},
            ledger: []
        }
    };
    state.data.b2bMarket = [];
    state.user = { admin: false, coId: 'CO-01', role: 'CEO' };
    ui.financeSubTab = null;

    const el1 = document.createElement('div');
    ui.viewFinance(el1);
    const html1 = el1.innerHTML || (el1.children && el1.children[0] ? el1.children[0].innerHTML : '');
    assert.ok(html1.includes('aria-selected="true" onclick="ui.setFinanceSubTab(\'ledger\')"'), 'CEO debe abrir por defecto en ledger cuando no es Finanzas');

    // Si pulsa manualmente en approve, muestra aviso legible y no un panel vacío
    ui.financeSubTab = 'approve';
    const el2 = document.createElement('div');
    ui.viewFinance(el2);
    const html2 = el2.innerHTML || (el2.children && el2.children[0] ? el2.children[0].innerHTML : '');
    assert.ok(html2.includes('id="finance-pending-readonly-notice"'), 'Panel Por aprobar debe mostrar aviso claro a roles no-Finanzas');
});

test('C1-03, C1-04, C1-05, C1-06, C1-07, C1-08 y C1-10 (ui-empresa-core.js): prensa, CEO, login 360px, pulso OPS/TEC y BOM EN_ADUANA', () => {
    const core = fs.readFileSync('js/ui-empresa-core.js', 'utf8');

    // C1-05: cabecera Paso 2 Login con flex-wrap y sin shrink-0 whitespace-nowrap rígido
    assert.match(core, /<div class="flex flex-wrap justify-between items-center gap-2 border-b[^"]*"[^>]*>/);
    assert.match(core, /Paso 2 de 2 · Puesto y PIN/);

    // C1-04: viewDashboard y modalCeoResubmitDeliverable reconocen RETURNED_BY_TEACHER y pressReleases.II
    assert.match(core, /const lenPrKeyMap = \{ I: 'lenPressRelease', II: 'lenAd', III: 'lenReportage', IV: 'lenNews' \};/);
    assert.match(core, /const returnedPressList = \['I', 'II', 'III', 'IV'\]/);
    assert.match(core, /docObj\.status !== 'RETURNED_BY_TEACHER'/);

    // C1-08: pestañas de Entregables con min-w-0 en 360px
    const minW0Tabs = core.match(/role="tab" aria-selected="\$\{activeSection === '(?:deliverables|grades|cronograma)'\}"[^>]*min-w-0/g) || [];
    assert.equal(minW0Tabs.length, 3, 'Las 3 pestañas de viewRoleDeliverables deben llevar min-w-0');

    const { ui, state } = createMarsketContext();

    // C1-03: openTeamPulseReadOnlyModal muestra fase real y nunca Fase undefined
    let modalHtml = '';
    ui.showModal = (_t, h) => { modalHtml = h; };
    state.data.companies = {
        'CO-01': {
            id: 'CO-01',
            name: 'PulseCo',
            deliverables: {},
            pressReleases: { I: { phase: 'I', status: 'RETURNED' } },
            specialItemRequests: [{ name: 'Tobera', status: 'RECHAZADO_CEO' }],
            orders: [],
            marketingCampaigns: [],
            cart: []
        }
    };
    state.user = { admin: false, coId: 'CO-01', role: 'CEO' };
    ui.openDrawer = (_title, html) => { modalHtml = html; };
    ui.openTeamPulseReadOnlyModal('CO-01');
    assert.ok(!modalHtml.includes('Fase undefined'), 'No debe imprimir Fase undefined');
    assert.ok(modalHtml.includes('Fase I'), 'Debe imprimir Fase I');

    // C1-06 y C1-10: hoja_taller_fyq en DEVUELTO_A_TECNICO no duplica en OPS; RECHAZADO_CEO sí aparece en TEC
    const coPulse = state.data.companies['CO-01'];
    coPulse.deliverables.hoja_taller_fyq = { status: 'DEVUELTO_A_TECNICO' };
    const pulse = ui.getCeoDeptPulseData(coPulse);
    assert.ok(pulse.TEC.items.some(i => i.label.includes('Hoja de Taller')), 'TEC debe ver Hoja de Taller devuelta');
    assert.ok(pulse.TEC.items.some(i => i.label.includes('Tobera')), 'TEC debe ver solicitud I+D en estado legado RECHAZADO_CEO');
    assert.ok(!pulse.OPS.items.some(i => i.label.includes('Hoja')), 'OPS no debe recibir alerta falsa cuando la Hoja está devuelta al Técnico');

    // C1-07: getStudentHomeTools (Técnico) excluye EN_ADUANA e incluye PARCIAL_EJECUTADO
    const coTec = {
        id: 'CO-01',
        bom: ['1-0', '2-0'],
        orders: [
            { id: '1', status: 'EJECUTADO', items: [{ name: 'A', qty: 1, price: 10, executed: true, b2bStatus: 'EN_ADUANA' }] },
            { id: '2', status: 'PARCIAL_EJECUTADO', items: [{ name: 'B', qty: 1, price: 15, executed: true }] }
        ],
        flightTests: [],
        cart: []
    };
    state.data.companies = { 'CO-01': coTec };
    state.user = { admin: false, coId: 'CO-01', role: 'TECNICO' };
    const tools = ui.getStudentHomeTools(coTec, 'TECNICO');
    const workshopTool = tools.find(t => t.id === 'workshop');
    assert.equal(workshopTool.badge, '1 en cohete', 'Solo la pieza activa PARCIAL_EJECUTADO debe contarse; EN_ADUANA queda excluida');
});

test('C1-07, C1-09 y C1-10 (ops, tech y gov-brand): EN_ADUANA en BOM/B2B, botones mudos ocultos a admin y RECHAZADO legado', () => {
    const ops = fs.readFileSync('js/ui-empresa-ops.js', 'utf8');
    assert.match(ops, /\['VENDIDO', 'EN_VENTA', 'EN_ADUANA', 'PENDIENTE_FINANZAS', 'RECHAZADO_FINANZAS'\]\.includes\(it\.b2bStatus\)/);
    const aiReportBtns = ops.match(/!state\.user\?\.admin \? `<button[^>]*ui\.modalReportAI\(\)/g) || [];
    assert.equal(aiReportBtns.length, 3, 'Los 3 botones + Registrar Ficha IA deben ocultarse en supervisión docente');

    const tech = fs.readFileSync('js/ui-empresa-tech.js', 'utf8');
    assert.match(tech, /const canStudentTradeB2B = Boolean\(!state\.user\?\.admin && this\.getEffectiveRole\(co\) === 'TECNICO'\);/);
    assert.match(tech, /\['EN_VENTA', 'VENDIDO', 'EN_ADUANA', 'PENDIENTE_FINANZAS', 'RECHAZADO_FINANZAS'\]\.includes\(item\.b2bStatus\)/);
    assert.match(tech, /item\.b2bStatus === 'EN_VENTA' \|\| item\.b2bStatus === 'VENDIDO' \|\| item\.b2bStatus === 'EN_ADUANA'/);
    assert.match(tech, /\['EN_VENTA', 'VENDIDO', 'EN_ADUANA', 'PENDIENTE_FINANZAS'\]\.includes\(origItem\.b2bStatus\)/);

    const gov = fs.readFileSync('js/ui-empresa-gov-brand.js', 'utf8');
    assert.match(gov, /\(status === 'DENEGADO' \|\| status === 'RECHAZADO'\)/);
    assert.doesNotMatch(gov, /this\.getEffectiveRole\(co\) === 'MARKETING' \|\| state\.user\?\.admin\)/);
});
