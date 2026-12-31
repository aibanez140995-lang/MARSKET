import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { createMarsketContext } from '../helpers/marsket-vm.mjs';

function makeEl(id = 'el') {
    const classes = new Set();
    return {
        id,
        className: '',
        innerHTML: '',
        innerText: '',
        title: '',
        value: '',
        children: [],
        classList: {
            add: (...c) => c.forEach((x) => classes.add(x)),
            remove: (...c) => c.forEach((x) => classes.delete(x)),
            contains: (x) => classes.has(x),
            toggle: (x, force) => {
                if (force === undefined) {
                    if (classes.has(x)) { classes.delete(x); return false; }
                    classes.add(x); return true;
                }
                if (force) classes.add(x); else classes.delete(x);
                return Boolean(force);
            }
        },
        setAttribute() {},
        removeAttribute() {},
        appendChild(node) {
            this.children.push(node);
            if (node && typeof node.innerHTML === 'string') {
                this.innerHTML += node.innerHTML;
            }
        }
    };
}

function setupCtx(role = 'CEO', coOverrides = {}, configOverrides = {}) {
    const ctx = createMarsketContext();
    const { state, ui, document } = ctx;
    const origCreate = document.createElement.bind(document);
    document.createElement = (tag) => makeEl(tag);
    state.data = {
        config: {
            currentPhase: 'II',
            phaseSchedule: {
                I: { start: '2026-09-01', end: '2026-12-01' },
                II: { start: '2026-12-01', end: '2099-12-31' }
            },
            featureFlags: { cards: 'all', league: 'all', medals: 'all', brent: 'off' },
            ...configOverrides
        },
        catalog: [
            { id: 'CAT-BIC', name: 'Bicarbonato sódico', category: 'REACTIVO', unit: '100g', price: 12, origin: 'Supermercado', consumable: true },
            { id: 'CAT-PET', name: 'Botella PET 1.5L', category: 'ESTRUCTURA', unit: 'ud', price: 10, origin: 'Reciclado', consumable: false }
        ],
        b2bMarket: [],
        companies: {
            'CO-A01': {
                id: 'CO-A01',
                name: 'NOVA ORBITAL',
                classGroup: 'A',
                balance: 800,
                cart: [],
                deliverables: {},
                orders: [],
                flightTests: [],
                marketingCampaigns: [],
                pressReleases: {},
                votingMotions: [],
                meetingMinutes: [],
                sanctions: [],
                executiveResolutions: [],
                aiPrompts: [],
                brandApproval: { status: 'APROBADO', pendingLogo: null, pendingSlogan: '', feedback: '' },
                ...coOverrides
            }
        },
        news: []
    };
    state.user = { role, coId: 'CO-A01', admin: false };
    ui.notify = () => {};
    return { ctx, state, ui, document, restore: () => { document.createElement = origCreate; } };
}

test('BLK3-RESOLUTIONS: 3 subpestañas en lenguaje de aula, Buzón Confidencial tranquilo y sin doble details con 0 sanciones', () => {
    const { ui, restore } = setupCtx('TECNICO');
    const vp = makeEl('viewport');
    ui.viewResolutions(vp);
    restore();
    const h = vp.innerHTML;
    assert.equal(h.includes('Decisiones') && h.includes('<svg '), true);
    assert.equal(h.includes('Gestiones') && h.includes('<svg '), true);
    assert.equal(h.includes('Normas') && h.includes('<svg '), true);
    assert.equal(h.includes('+ Proponer votación'), true);
    assert.equal(h.includes('Buzón confidencial al profesorado') && h.includes('<svg '), true);
    assert.equal(h.includes('Ni el CEO ni tus compañeros lo verán jamás.'), true);
    assert.equal(h.includes('Expediente Disciplinario Inmaculado'), false);
    assert.equal(h.includes('Razón Social Oficial'), false);
    assert.equal(h.includes('Modificación Estatutaria'), false);
    const crisisMatch = h.match(/<details id="crisis-resolutions-panel"[\s\S]*?<\/details>/);
    assert.ok(crisisMatch);
    assert.equal((crisisMatch[0].match(/<details/g) || []).length, 1, 'No debe haber <details> anidado en Normas con 0 sanciones');
});

test('BLK3-DELIV-CRONO: Entregadas en lista plana sin details anidados y calendario directo en móvil sin sello PENDIENTE contradictorio', () => {
    const { ui, restore } = setupCtx('TECNICO', {
        deliverables: {
            preliminaryReport: { status: 'DELIVERED_TO_TEACHER', driveUrl: 'https://docs.google.com/document/d/1Prelim/edit' },
            budgetInitial: { status: 'SUBMITTED_TO_CEO', driveUrl: 'https://docs.google.com/document/d/1Budget/edit' }
        }
    });
    ui.roleDeliverablesPhase = 'I';
    ui.roleDeliverablesScope = 'ALL';
    ui.roleDeliverablesSection = 'deliverables';
    const vp = makeEl('viewport');
    ui.viewRoleDeliverables(vp);
    assert.equal(vp.innerHTML.includes('Entregadas al profesorado'), true);
    assert.equal(vp.innerHTML.includes('Abrir Doc ↗'), true);
    assert.equal(vp.innerHTML.includes('<summary class="min-h-[44px] px-4 py-3 flex items-center justify-between cursor-pointer select-none text-xs font-orbitron font-bold uppercase text-mars-green'), false);

    // En MY_ROLE el aviso de deuda solo cuenta entregas del propio rol (TECNICO), no de FINANZAS
    const debtCtx = setupCtx('TECNICO', {
        deliverables: {
            preliminaryReport: { status: 'DELIVERED_TO_TEACHER', driveUrl: 'https://docs.google.com/document/d/1Ok/edit' }
        }
    });
    debtCtx.ui.roleDeliverablesPhase = 'II';
    debtCtx.ui.roleDeliverablesScope = 'MY_ROLE';
    const debtVp = makeEl('viewport');
    debtCtx.ui.viewRoleDeliverables(debtVp);
    assert.equal(debtVp.innerHTML.includes('Tienes <strong>'), false, 'TECNICO no debe ver deuda ajena de Fase I');
    debtCtx.restore();

    // Cronograma directo en móvil y sin doble sello PENDIENTE
    const cronHtml = ui.renderCronogramaSection('CO-A01');
    restore();
    assert.equal(cronHtml.includes('hidden sm:grid'), false);
    assert.equal(cronHtml.includes('DESPLEGAR '), false);
    assert.equal(cronHtml.includes('Calendario de Entregas'), true);
    assert.equal(cronHtml.includes('<svg '), true);
    assert.equal(cronHtml.includes('bg-black border border-slate-700 px-2 py-0.5">PENDIENTE</span>'), false);
});

test('BLK3-CONTRACTS: Modo Calma sin box-shadow inline, no-CEO sin 6 botones bloqueados, Cómo se comprueba plegado y Dividendos sin P50-75%', () => {
    const indexHtml = fs.readFileSync('index.html', 'utf8');
    assert.equal(indexHtml.includes('html[data-focus-mode="calm"] .mars-tier-glow'), true);
    assert.equal(indexHtml.includes('html[data-focus-mode="calm"] .mars-contract-glow'), true);

    const { ui, restore } = setupCtx('TECNICO', { sponsorAwarded: 'PLATA', sponsorData: { tier: 'PLATA', amount: 400 } }, {
        contractWindows: { II: { selectionStart: '2026-01-01T00:00:00Z', selectionEnd: '2099-12-31T23:59:59Z', windowLabel: 'Fase II' } }
    });
    ui.contractsSubTab = 'contracts';
    ui.contractsPhaseTab = 'II';
    const vpCtr = makeEl('viewport');
    ui.viewContracts(vpCtr);
    assert.equal(vpCtr.innerHTML.includes('Solo CEO (o su Auxiliar) puede firmar'), false);
    assert.equal(vpCtr.innerHTML.includes('ℹ️ Cómo se comprueba ▾'), true);
    assert.equal(vpCtr.innerHTML.includes('Si cumples: +'), true);
    assert.equal(vpCtr.innerHTML.includes('box-shadow: 0 0'), false);

    ui.contractsSubTab = 'sponsors';
    const vpSp = makeEl('viewport');
    ui.viewContracts(vpSp);
    restore();
    assert.equal(vpSp.innerHTML.includes('Ver los 5 niveles de patrocinio'), true);
    assert.equal(vpSp.innerHTML.includes('Mitad alta'), true);
    assert.equal(vpSp.innerHTML.includes('P50–75%'), false);
    assert.equal(vpSp.innerHTML.includes('box-shadow: 0 0'), false);
});

test('BLK4-MARKET-WORKSHOP: sin vender sobras con 0 piezas, botones limpios, buscador con limpiar X y Taller borde cian + 3 pasos', () => {
    const { ui, restore } = setupCtx('TECNICO', { orders: [] });
    ui.marketTab = 'B2C';
    const vpM = makeEl('viewport');
    ui.viewMarket(vpM);
    assert.equal(vpM.innerHTML.includes('Vender sobras ➔ Taller'), false);
    assert.equal(vpM.innerHTML.includes('Sin sustos:'), false);
    assert.equal(vpM.innerHTML.includes('id="catalog-search-clear"'), true);
    assert.equal(vpM.innerHTML.includes('bg-mars-cyan text-black hover:bg-white font-black'), true);

    ui.marketTab = 'SPECIAL';
    const vpSp = makeEl('viewport');
    ui.viewMarket(vpSp);
    assert.equal(vpSp.innerHTML.includes('id="btn-cart-toggle"'), false);

    ui.workshopTab = 'pieces';
    const vpW = makeEl('viewport');
    ui.viewTechWorkshop(vpW);
    assert.equal(vpW.innerHTML.includes('border-t-mars-cyan'), true);
    assert.equal(vpW.innerHTML.includes('border-t-mars-magenta'), false);
    assert.equal(vpW.innerHTML.includes('🧪 Ir a Banco de Vuelos ➔'), false);

    ui.workshopTab = 'hoja';
    const vpH = makeEl('viewport');
    ui.viewTechWorkshop(vpH);
    restore();
    assert.equal(vpH.innerHTML.includes('1. Haz tu copia en Drive'), true);
    assert.equal(vpH.innerHTML.includes('2. Pega tu enlace'), true);
    assert.equal(vpH.innerHTML.includes('3. Envía a Operaciones'), true);
});

test('BLK4-FIN-OPS-ORDERS: Finanzas 2 subpestañas y gastos con "-", Bitácora IA deslizable y fix VALIDADO_CEO en Órdenes', () => {
    const { ui, state, restore } = setupCtx('FINANZAS', {
        orders: [{ id: 'ORD-1', status: 'PENDIENTE_FINANZAS', total: 48, date: '18/12/2026', items: [{ name: 'Bicarbonato', qty: 2, price: 24 }] }],
        marketingCampaigns: [{
            id: 'MK-1', packageId: 'MK-DIG', packageName: 'Digital', status: 'ACTIVO', price: 150, totalActions: 2, date: '18/12/2026',
            executedActions: [
                { id: 'A-VAL', title: 'Cartel', status: 'VALIDADO_CEO', date: '18/12/2026', timestamp: 200 },
                { id: 'A-OK', title: 'Post', status: 'APROBADO_DOCENTE', date: '18/12/2026', timestamp: 100 }
            ]
        }]
    });
    const vpF = makeEl('viewport');
    ui.viewFinance(vpF);
    assert.equal(vpF.innerHTML.includes('Por aprobar (1)') && vpF.innerHTML.includes('<svg '), true);
    assert.equal(vpF.innerHTML.includes('Movimientos y Sheets') && vpF.innerHTML.includes('<svg '), true);
    assert.equal(vpF.innerHTML.includes('-48.00 €v'), true);
    assert.equal(vpF.innerHTML.includes('en la Bandeja inferior'), false);

    ui.ordersFilterTab = 'EN_PROCESO';
    ui.ordersDeptFilter = 'ALL';
    const vpO = makeEl('viewport');
    ui.viewOrders(vpO);
    assert.equal(vpO.innerHTML.includes('grid grid-cols-3 gap-1.5 mb-3'), true);
    assert.equal(vpO.innerHTML.includes('👉 Requieren tu acción (1)'), true);
    assert.equal(vpO.innerHTML.includes('En Proceso (2)'), true);
    assert.equal(vpO.innerHTML.includes('Completadas (2)'), true);
    assert.equal(vpO.innerHTML.includes('Acción: Cartel'), true, 'VALIDADO_CEO debe aparecer en En Proceso');

    state.user = { role: 'OPERACIONES_IA', coId: 'CO-A01', admin: false };
    ui.current = 'ailog';
    const vpAi = makeEl('viewport');
    ui.viewAILog(vpAi);
    assert.equal(vpAi.innerHTML.includes('overflow-x-auto sm:flex-wrap sm:overflow-visible'), true);
    let modalActions = '';
    ui.showModal = (_t, _b, a) => { modalActions = a; };
    ui.modalReportAI();
    restore();
    assert.equal(modalActions.includes('Ver Bitácora IA'), false, 'No debe repetir botón Ver Bitácora IA dentro de ailog');
});
