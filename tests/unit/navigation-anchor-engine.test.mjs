import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { createMarsketContext, ROOT_DIR } from '../helpers/marsket-vm.mjs';

test('NAV-01: ui.navigate con anchorId guarda _pendingAnchorId, cambia subTab y no resetea scroll arriba', () => {
    const ctx = createMarsketContext();
    const { ui, state } = ctx;
    state.user = { role: 'CEO', coId: 'CO-A01', admin: false };
    state.data = {
        config: { currentPhase: 'I' },
        companies: { 'CO-A01': { id: 'CO-A01', name: 'AERO NOVA' } }
    };

    ui.current = 'dashboard';
    ui.resolutionsSubTab = 'decisiones';
    ui._resetScrollOnNextRender = false;
    ui.render = () => {};

    ui.navigate('resolutions', { subTab: 'gestiones', anchorId: 'aesa-license-tramite-panel' });

    assert.equal(ui.current, 'resolutions');
    assert.equal(ui.resolutionsSubTab, 'gestiones');
    assert.equal(ui._pendingAnchorId, 'aesa-license-tramite-panel');
    assert.equal(ui._resetScrollOnNextRender, false);
});

test('NAV-02: ui.navigateAdmin con y sin anchorId gestiona adminMode, adminTab, menús y scroll reset', () => {
    const ctx = createMarsketContext();
    const { ui } = ctx;

    ui.current = 'home';
    ui.adminMode = 'coord';
    ui.adminTab = 'overview';
    ui.teacherMoreMenuOpen = true;
    ui.teacherEvalMoreMenuOpen = true;
    ui._resetScrollOnNextRender = false;
    ui.render = () => {};

    ui.navigateAdmin('dash', { mode: 'aula', anchorId: 'admin-b2b-section' });
    assert.equal(ui.current, 'admin');
    assert.equal(ui.adminMode, 'aula');
    assert.equal(ui.adminTab, 'dash');
    assert.equal(ui.teacherMoreMenuOpen, false);
    assert.equal(ui.teacherEvalMoreMenuOpen, false);
    assert.equal(ui._pendingAnchorId, 'admin-b2b-section');
    assert.equal(ui._resetScrollOnNextRender, false);

    ui.navigateAdmin('eval');
    assert.equal(ui.adminTab, 'eval');
    assert.equal(ui._pendingAnchorId, null);
    assert.equal(ui._resetScrollOnNextRender, true);
});

test('NAV-03: ui.scrollToAnchor abre <details> ancestros cerrados, compensa --hud-h + 12px y gestiona highlight seguro', () => {
    const ctx = createMarsketContext();
    const { ui, document, window } = ctx;

    const detailsOuter = { tagName: 'DETAILS', open: false, parentElement: null };
    const detailsInner = { tagName: 'details', open: false, parentElement: detailsOuter };
    const classes = new Set(['ring-2', 'border-slate-700']);
    const el = {
        tagName: 'DIV',
        parentElement: detailsInner,
        getBoundingClientRect: () => ({ top: 400 }),
        classList: {
            add: (...cs) => cs.forEach(c => classes.add(c)),
            remove: (...cs) => cs.forEach(c => classes.delete(c)),
            contains: (c) => classes.has(c)
        }
    };

    const origGetById = document.getElementById.bind(document);
    const origGetComputedStyle = ctx.getComputedStyle;
    const origScrollTo = window.scrollTo;
    const origSetTimeout = ctx.setTimeout;
    const scheduled = [];
    let scrolledOpts = null;

    document.getElementById = (id) => (id === 'panel-cerrado' ? el : null);
    ctx.getComputedStyle = () => ({ getPropertyValue: (prop) => (prop === '--hud-h' ? '64px' : '') });
    window.scrollY = 200;
    window.scrollTo = (opts) => { scrolledOpts = opts; };
    ctx.setTimeout = (fn) => {
        scheduled.push(fn);
        return scheduled.length;
    };

    const ok = ui.scrollToAnchor('panel-cerrado');
    assert.equal(ok, true);
    assert.equal(detailsInner.open, true);
    assert.equal(detailsOuter.open, true);
    // 200 + 400 - 64 - 12 = 524
    assert.equal(scrolledOpts?.top, 524);
    assert.equal(scrolledOpts?.behavior, 'smooth');
    assert.equal(classes.has('ring-2'), true);
    assert.equal(classes.has('ring-mars-cyan'), true);

    assert.equal(scheduled.length, 1);
    scheduled[0]();
    // No debe quitar ring-2 porque ya estaba antes
    assert.equal(classes.has('ring-2'), true);
    assert.equal(classes.has('ring-mars-cyan'), false);
    assert.equal(classes.has('border-slate-700'), true);

    document.getElementById = origGetById;
    ctx.getComputedStyle = origGetComputedStyle;
    window.scrollTo = origScrollTo;
    ctx.setTimeout = origSetTimeout;
});

test('NAV-04: ui.scrollToAnchor devuelve false si el elemento no existe', () => {
    const ctx = createMarsketContext();
    const { ui, document } = ctx;
    const origGetById = document.getElementById.bind(document);
    document.getElementById = () => null;

    assert.equal(ui.scrollToAnchor('no-existe'), false);
    assert.equal(ui.scrollToAnchor(''), false);

    document.getElementById = origGetById;
});

test('NAV-05: renderNextStepCompass pasa anchorId dentro de ui.navigate sin setTimeout manual', () => {
    const ctx = createMarsketContext();
    const { ui, state } = ctx;
    state.user = { role: 'CEO', coId: 'CO-A01', admin: false, isVip: false };
    const co = { id: 'CO-A01', name: 'AERO NOVA' };
    ui.current = 'home';
    const origStep = ui.getStudentNextStep;
    ui.getStudentNextStep = () => ({
        missionLabel: 'Misión',
        missionValue: 'Tramitar AESA',
        directActionView: 'resolutions',
        directActionLabel: '⚡ Ir ➔',
        directScope: 'MY_ROLE',
        anchorId: 'aesa-license-tramite-panel'
    });

    const html = ui.renderNextStepCompass(co);
    assert.equal(html.includes("anchorId: 'aesa-license-tramite-panel'"), true);
    assert.equal(html.includes('scrollIntoView'), false);
    assert.equal(html.includes('setTimeout'), false);

    ui.getStudentNextStep = origStep;
});

test('NAV-06: getStudentNextStep CEO asigna subTab y anchorId exactos para AESA y Asamblea', () => {
    const ctx = createMarsketContext();
    const { ui, state } = ctx;
    state.user = { role: 'CEO', coId: 'CO-A01', admin: false };
    const baseCo = {
        id: 'CO-A01',
        name: 'AERO NOVA',
        balance: 500,
        deliverables: {
            lenPressRelease: { status: 'DELIVERED_TO_TEACHER', driveUrl: 'https://docs.google.com/document/d/pr1/edit' },
            preliminaryReport: { status: 'DELIVERED_TO_TEACHER', driveUrl: 'https://docs.google.com/document/d/abc/edit' }
        },
        orders: [{ id: 'O1', status: 'EJECUTADO', items: [{ name: 'Tubo' }] }],
        launchLicense: { status: 'SIN_SOLICITAR' },
        votingMotions: []
    };
    state.data = {
        config: { currentPhase: 'II', deliverableSchedule: {} },
        companies: { 'CO-A01': baseCo }
    };

    const origSum = ui.getCeoPendingSummary;
    ui.getCeoPendingSummary = () => ({
        submittedCeoDefs: [],
        teacherReturnedDefs: [],
        returnedPress: [],
        pendingSlogan: false,
        pendingMktActions: [],
        totalVisados: 0,
        aesaUnlockedPending: true
    });
    const stepAesa = ui.getStudentNextStep(baseCo);
    assert.equal(stepAesa.directActionView, 'resolutions');
    assert.equal(stepAesa.subTab, 'gestiones');
    assert.equal(stepAesa.anchorId, 'aesa-license-tramite-panel');

    ui.getCeoPendingSummary = () => ({
        submittedCeoDefs: [],
        teacherReturnedDefs: [],
        returnedPress: [],
        pendingSlogan: false,
        pendingMktActions: [],
        totalVisados: 0,
        aesaUnlockedPending: false
    });
    baseCo.votingMotions = [{ id: 'M1', status: 'ABIERTA', votes: {} }];
    const origCtrOpen = state.isContractSelectionWindowOpen;
    state.isContractSelectionWindowOpen = () => false;
    const stepMotion = ui.getStudentNextStep(baseCo);
    assert.equal(stepMotion.directActionView, 'resolutions');
    assert.equal(stepMotion.subTab, 'decisiones');
    assert.equal(stepMotion.anchorId, 'resolutions-motions-panel');

    state.isContractSelectionWindowOpen = origCtrOpen;
    ui.getCeoPendingSummary = origSum;
});

test('NAV-07: getStudentNextStep Marketing asigna anclas exactas de marca y campañas', () => {
    const ctx = createMarsketContext();
    const { ui, state } = ctx;
    state.user = { role: 'MARKETING', coId: 'CO-A01', admin: false };
    state.data = {
        config: { currentPhase: 'I', deliverableSchedule: {} },
        companies: {}
    };
    const origGetDlTs = ui.getDeliverableDeadlineTs;
    ui.getDeliverableDeadlineTs = () => new Date('2099-12-31').getTime();

    const coBrandRet = {
        id: 'CO-A01',
        name: 'AERO NOVA',
        brandApproval: { status: 'DEVUELTO_CEO' },
        marketingCampaigns: []
    };
    state.data.companies['CO-A01'] = coBrandRet;
    const stepBrand = ui.getStudentNextStep(coBrandRet);
    assert.equal(stepBrand.directActionView, 'brand');
    assert.equal(stepBrand.anchorId, 'brand-slogan-section');

    const coCamp = {
        id: 'CO-A01',
        name: 'AERO NOVA',
        slogan: 'Volamos alto',
        brandApproval: { status: 'APROBADO' },
        marketingCampaigns: [{ id: 'C1', status: 'ACTIVO', totalActions: 3, executedActions: [] }]
    };
    state.data.companies['CO-A01'] = coCamp;
    const stepCamp = ui.getStudentNextStep(coCamp);
    assert.equal(stepCamp.directActionView, 'campaigns');
    assert.equal(stepCamp.anchorId, 'mkt-campaigns-section');
    ui.getDeliverableDeadlineTs = origGetDlTs;
});

test('NAV-08: viewHome, viewDashboard y viewResolutions usan anclas centralizadas sin setTimeout scrollIntoView', () => {
    const ctx = createMarsketContext();
    const { ui, state } = ctx;
    state.user = { role: 'CEO', coId: 'CO-A01', admin: false };
    const co = {
        id: 'CO-A01',
        name: 'AERO NOVA',
        balance: 500,
        deliverables: {},
        orders: [],
        marketingCampaigns: [],
        votingMotions: [],
        launchLicense: { status: 'SIN_SOLICITAR' },
        roles: { CEO: '1234' }
    };
    state.data = {
        config: { currentPhase: 'I', deliverableSchedule: {}, features: { league: true, cards: true, medals: true } },
        companies: { 'CO-A01': co }
    };

    let homeHtml = '';
    const vpHome = { innerHTML: '', appendChild(child) { homeHtml += String(child?.innerHTML || ''); } };
    ui.viewStudentHome(vpHome);
    assert.equal(homeHtml.includes("anchorId: 'ceo-executive-tray'"), true);
    assert.equal(homeHtml.includes('setTimeout(() => document.getElementById'), false);

    let resHtml = '';
    const vpRes = { innerHTML: '', appendChild(child) { resHtml += String(child?.innerHTML || ''); } };
    ui.resolutionsSubTab = 'gestiones';
    ui.viewResolutions(vpRes);
    const fullResHtml = vpRes.innerHTML + resHtml;
    assert.equal(fullResHtml.includes('id="resolutions-aux-panel"'), true);
});

test('NAV-09: getStudentNextStep TECNICO con Hoja devuelta apunta a workshopTab=hoja y tech-hoja-taller-panel', () => {
    const ctx = createMarsketContext();
    const { ui, state } = ctx;
    state.user = { role: 'TECNICO', coId: 'CO-A01', admin: false };
    state.data = {
        config: { currentPhase: 'I', deliverableSchedule: {} },
        companies: {}
    };
    const origGetDlTs = ui.getDeliverableDeadlineTs;
    ui.getDeliverableDeadlineTs = () => new Date('2099-12-31').getTime();

    const co = {
        id: 'CO-A01',
        name: 'AERO NOVA',
        deliverables: {
            hoja_taller_fyq: { status: 'DEVUELTO_A_TECNICO', returnReason: 'Falta detalle' }
        },
        orders: [{ id: 'O1', status: 'EJECUTADO', items: [] }],
        cart: []
    };
    state.data.companies['CO-A01'] = co;
    const step = ui.getStudentNextStep(co);
    assert.equal(step.directActionView, 'tech_workshop');
    assert.equal(step.workshopTab, 'hoja');
    assert.equal(step.anchorId, 'tech-hoja-taller-panel');
    ui.getDeliverableDeadlineTs = origGetDlTs;
});

test('NAV-10: getStudentNextStep OPERACIONES_IA asigna anclas exactas de Hoja, Recepción e IA', () => {
    const ctx = createMarsketContext();
    const { ui, state } = ctx;
    state.user = { role: 'OPERACIONES_IA', coId: 'CO-A01', admin: false };
    state.data = {
        config: { currentPhase: 'I', deliverableSchedule: {} },
        companies: {}
    };
    const origGetDlTs = ui.getDeliverableDeadlineTs;
    ui.getDeliverableDeadlineTs = () => new Date('2099-12-31').getTime();

    const coHoja = {
        id: 'CO-A01',
        name: 'AERO NOVA',
        deliverables: { hoja_taller_fyq: { status: 'EN_TALLER_OPERARIO' } },
        orders: [],
        aiPrompts: []
    };
    state.data.companies['CO-A01'] = coHoja;
    const sHoja = ui.getStudentNextStep(coHoja);
    assert.equal(sHoja.directActionView, 'cart');
    assert.equal(sHoja.anchorId, 'ops-hoja-taller-panel');

    const coOrders = {
        id: 'CO-A01',
        name: 'AERO NOVA',
        deliverables: {},
        orders: [{ id: 'O1', status: 'APROBADO_FINANZAS', type: 'STANDARD', items: [] }],
        aiPrompts: []
    };
    state.data.companies['CO-A01'] = coOrders;
    const sOrders = ui.getStudentNextStep(coOrders);
    assert.equal(sOrders.directActionView, 'cart');
    assert.equal(sOrders.anchorId, 'ops-orders-tracking-panel');

    const coAi = {
        id: 'CO-A01',
        name: 'AERO NOVA',
        deliverables: {},
        orders: [],
        aiPrompts: [{ id: 'P1', status: 'PENDIENTE_VALIDACION' }]
    };
    state.data.companies['CO-A01'] = coAi;
    const sAi = ui.getStudentNextStep(coAi);
    assert.equal(sAi.directActionView, 'ailog');
    assert.equal(sAi.anchorId, 'ailog-section');

    ui.getDeliverableDeadlineTs = origGetDlTs;
});

test('NAV-11: getStudentNextStep FINANZAS usa subTab=approve y anchorId=finance-pending-inbox; viewOrders enlaza ops-orders-tracking-panel', () => {
    const ctx = createMarsketContext();
    const { ui, state } = ctx;
    state.user = { role: 'FINANZAS', coId: 'CO-A01', admin: false };
    state.data = {
        config: { currentPhase: 'I', deliverableSchedule: {} },
        companies: {}
    };
    const origGetDlTs = ui.getDeliverableDeadlineTs;
    ui.getDeliverableDeadlineTs = () => new Date('2099-12-31').getTime();

    const coFin = {
        id: 'CO-A01',
        name: 'AERO NOVA',
        balance: 500,
        deliverables: {},
        orders: [{ id: 'O1', status: 'PENDIENTE_FINANZAS', items: [] }],
        marketingCampaigns: []
    };
    state.data.companies['CO-A01'] = coFin;
    const sFin = ui.getStudentNextStep(coFin);
    assert.equal(sFin.directActionView, 'finance');
    assert.equal(sFin.subTab, 'approve');
    assert.equal(sFin.anchorId, 'finance-pending-inbox');

    state.user = { role: 'OPERACIONES_IA', coId: 'CO-A01', admin: false };
    coFin.orders = [{ id: 'O2', status: 'APROBADO_FINANZAS', type: 'STANDARD', total: 20, items: [{ name: 'Tubo', qty: 1, price: 20 }] }];
    let ordersHtml = '';
    const vpOrders = { innerHTML: '', appendChild(ch) { ordersHtml += String(ch?.innerHTML || ''); } };
    ui.viewOrders(vpOrders);
    assert.equal((vpOrders.innerHTML + ordersHtml).includes("ui.navigate('cart', { anchorId: 'ops-orders-tracking-panel' })"), true);

    ui.getDeliverableDeadlineTs = origGetDlTs;
});

test('NAV-12: ui.selectCoordTab delega en navigateAdmin, cierra drawer, fija dashFilter y respeta anchorId', () => {
    const ctx = createMarsketContext();
    const { ui } = ctx;
    ui.current = 'admin';
    ui.adminMode = 'coord';
    ui.adminTab = 'home';
    ui.coordMobileDrawerOpen = true;
    ui.dashFilter = 'ALL';
    ui._resetScrollOnNextRender = false;
    ui.render = () => {};

    ui.selectCoordTab('dash', { dashFilter: 'PENDING' });
    assert.equal(ui.coordMobileDrawerOpen, false);
    assert.equal(ui.adminMode, 'aula');
    assert.equal(ui.adminTab, 'dash');
    assert.equal(ui.dashFilter, 'PENDING');
    assert.equal(ui._pendingAnchorId, null);
    assert.equal(ui._resetScrollOnNextRender, true);

    ui._resetScrollOnNextRender = false;
    ui.selectCoordTab('settings', { anchorId: 'phase-schedule-section' });
    assert.equal(ui.adminMode, 'coord');
    assert.equal(ui.adminTab, 'settings');
    assert.equal(ui._pendingAnchorId, 'phase-schedule-section');
    assert.equal(ui._resetScrollOnNextRender, false);
});

test('NAV-13: navigateAdmin aplica dashFilter y VIP-0000 siempre fuerza news sin _pendingAnchorId', () => {
    const ctx = createMarsketContext();
    const { ui, state } = ctx;
    ui.render = () => {};
    ui.current = 'home';
    ui.dashFilter = 'b2b';

    ui.navigateAdmin('dash', { mode: 'aula', dashFilter: 'PENDING' });
    assert.equal(ui.current, 'admin');
    assert.equal(ui.adminMode, 'aula');
    assert.equal(ui.adminTab, 'dash');
    assert.equal(ui.dashFilter, 'PENDING');

    state.user = { isVip: true, admin: false };
    ui._pendingAnchorId = 'algo-viejo';
    ui.navigate('dashboard', { anchorId: 'ceo-executive-tray' });
    assert.equal(ui.current, 'news');
    assert.equal(ui._pendingAnchorId, null);
});

test('NAV-14 (Guardián permanente): todo anchorId referenciado existe en HTML/JS y sin setTimeout scrollIntoView manual', () => {
    const jsDir = path.join(ROOT_DIR, 'js');
    const files = [
        path.join(ROOT_DIR, 'index.html'),
        ...fs.readdirSync(jsDir).filter(f => f.endsWith('.js')).map(f => path.join(jsDir, f))
    ];
    const definedIds = new Set();
    const refs = [];

    for (const fullPath of files) {
        const text = fs.readFileSync(fullPath, 'utf8');
        const lines = text.split(/\r?\n/);
        lines.forEach((line, idx) => {
            const trimmed = line.trim();
            if (trimmed.startsWith('//') || trimmed.startsWith('*')) return;
            let m;
            const idRe = /\bid\s*=\s*['"]([a-zA-Z0-9_-]+)['"]/g;
            while ((m = idRe.exec(line)) !== null) {
                definedIds.add(m[1]);
            }
            const ancRe = /\b(?:anchorId|directAnchorId)\s*[:=]\s*['"]([a-zA-Z0-9_-]+)['"]/g;
            while ((m = ancRe.exec(line)) !== null) {
                refs.push({ id: m[1], loc: path.relative(ROOT_DIR, fullPath) + ':' + (idx + 1) });
            }
        });
    }

    assert.equal(refs.length >= 20, true, `Se esperaban >= 20 referencias anchorId, encontradas: ${refs.length}`);
    const missing = refs.filter(r => !definedIds.has(r.id));
    assert.deepEqual(missing, []);

    for (const coreFile of ['js/ui-core.js', 'js/ui-empresa-core.js']) {
        const src = fs.readFileSync(path.join(ROOT_DIR, coreFile), 'utf8');
        assert.equal(
            /setTimeout\s*\(\s*\(\s*\)\s*=>\s*document\.getElementById\([^)]+\)\?\.scrollIntoView/.test(src),
            false,
            `Residuo setTimeout(...scrollIntoView) encontrado en ${coreFile}`
        );
    }
});
