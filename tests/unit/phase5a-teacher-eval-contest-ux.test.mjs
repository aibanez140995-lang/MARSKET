import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';

const ROOT = process.cwd();
const read = (rel) => fs.readFileSync(path.join(ROOT, rel), 'utf8');

function createTeacherContext(user = { role: 'FYQ', admin: true }) {
    const notifications = [];
    const confirmCalls = [];
    const docEls = new Map();
    const classListMock = () => {
        const s = new Set();
        return {
            add: (...xs) => xs.forEach(x => s.add(x)),
            remove: (...xs) => xs.forEach(x => s.delete(x)),
            contains: (x) => s.has(x),
            toggle: (x, force) => {
                if (force === undefined) {
                    if (s.has(x)) { s.delete(x); return false; }
                    s.add(x); return true;
                }
                if (force) s.add(x); else s.delete(x);
                return Boolean(force);
            }
        };
    };

    const overlay = { classList: classListMock(), innerHTML: '', dataset: {}, querySelectorAll: () => [] };
    docEls.set('rubric-grader-overlay', overlay);

    const state = {
        user: { ...user },
        pausePolling: false,
        isCloudOnline: true,
        data: {
            config: { currentPhase: 'II', teachers: { FYQ: { name: 'FyQ' } } },
            companies: {},
            b2bContracts: [],
            securityIncidents: [],
            pendingCustom: [],
            finalContest: {
                published: false,
                finalists: { A: null, B: null, C: null, D: null, E: null, F: null },
                launches: {},
                podium: { first: null, second: null, third: null },
                roleAwards: {}
            }
        },
        async executeAction() { return { ok: true, data: {} }; },
        async pushToCloud() { return true; },
        normalizeFinalContest: (fc) => fc,
        saveLocalOnly() {}
    };

    const ui = {
        escapeHTML: (s) => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'),
        escapeAttr: (s) => String(s ?? '').replace(/&/g, '&amp;').replace(/"/g, '&quot;'),
        escapeJsArg: (s) => String(s ?? '').replace(/\\/g, '\\\\').replace(/'/g, "\\'"),
        sanitizeDriveUrl: (u) => /^https:\/\/(docs|drive)\.google\.com\//i.test(String(u || '')) ? String(u) : '',
        cleanInput: (s) => String(s ?? '').trim(),
        acquireActionLock: () => true,
        notify: (msg, type) => notifications.push({ msg, type }),
        confirmAction: (title, msg, onConfirm, btnLabel, isDanger) => {
            confirmCalls.push({ title, msg, onConfirm, btnLabel, isDanger });
        },
        render() {},
        closeLayer() {},
        pushLayer() {},
        checkCoordinatorAccess: () => Boolean(state.user?.admin && String(state.user?.role || '').startsWith('COORD')),
        isCoordinatorUser: () => Boolean(state.user?.admin && String(state.user?.role || '').startsWith('COORD'))
    };

    const context = {
        console,
        window: {},
        state,
        ui,
        Date,
        Math,
        Number,
        String,
        Array,
        Object,
        Set,
        Map,
        JSON,
        Promise,
        RegExp,
        parseFloat,
        isNaN,
        isFinite,
        encodeURI,
        setTimeout,
        clearTimeout,
        document: {
            getElementById: (id) => docEls.get(id) || null,
            querySelectorAll: () => [],
            createElement: () => ({ className: '', innerHTML: '', appendChild() {}, querySelector: () => null })
        }
    };

    vm.createContext(context);
    vm.runInContext(read('js/config.js'), context);
    vm.runInContext(read('js/ui-docente-core.js'), context);
    vm.runInContext(read('js/ui-docente-eval.js'), context);
    vm.runInContext(read('js/ui-docente-contest.js'), context);

    return { context, state, ui, notifications, confirmCalls, docEls, overlay };
}

test('P5A-1: Split-Screen dirty guard pide confirmAction al cerrar/cambiar si hay cambios sin guardar y Tab atrapa foco', () => {
    const { state, ui, confirmCalls } = createTeacherContext({ role: 'FYQ', admin: true });
    state.data.companies = {
        'CO-1': { id: 'CO-1', name: 'ALPHA', classGroup: 'A', grades: {}, deliverables: { preliminaryReport: { status: 'DELIVERED_TO_TEACHER', driveUrl: 'https://docs.google.com/document/d/a' } } },
        'CO-2': { id: 'CO-2', name: 'BETA', classGroup: 'A', grades: {}, deliverables: { preliminaryReport: { status: 'DELIVERED_TO_TEACHER', driveUrl: 'https://docs.google.com/document/d/b' } } }
    };
    ui.renderRubricGraderOverlay = () => {};
    ui.openRubricGrader('CO-1', 'FYQ', 'c1');
    assert.equal(ui._isRubricGraderDirty(), false);

    // Sin cambios: cierra directo sin confirmAction
    ui.closeRubricGrader();
    assert.equal(confirmCalls.length, 0);
    assert.equal(ui._rubricGraderState, null);

    // Con cambios sin guardar: pide confirmación al cerrar y al navegar
    ui.openRubricGrader('CO-1', 'FYQ', 'c1');
    ui._rubricGraderState.feedback = 'Falta tabla de costes';
    assert.equal(ui._isRubricGraderDirty(), true);

    ui.closeRubricGrader();
    assert.equal(confirmCalls.length, 1);
    assert.match(confirmCalls[0].title, /Cambios sin guardar/i);

    ui.navigateRubricGrader(1, false);
    assert.equal(confirmCalls.length, 2);

    const uiCoreSrc = read('js/ui-core.js');
    assert.match(uiCoreSrc, /isModalOpen \|\| isOnboardingOpen \|\| isDrawerOpen \|\| isRubricOpen/);
    const indexHtml = read('index.html');
    assert.match(indexHtml, /\.rubric-mobile-tabs/);
    assert.match(indexHtml, /mars-grader-split\.mobile-pane-doc \.mars-grader-rubric-pane/);
});

test('P5A-2: navigateRubricGrader(1, true) prioriza entregas PENDING/RESUBMITTED antes de caer en no-entregadas', () => {
    const { state, ui } = createTeacherContext({ role: 'FYQ', admin: true });
    ui.renderRubricGraderOverlay = () => {};
    state.data.companies = {
        'CO-1': { id: 'CO-1', name: 'ALPHA', classGroup: 'A', grades: {}, deliverables: { preliminaryReport: { status: 'DELIVERED_TO_TEACHER', driveUrl: 'https://docs.google.com/document/d/a' } } },
        'CO-2': { id: 'CO-2', name: 'BETA', classGroup: 'A', grades: {}, deliverables: {} },
        'CO-3': { id: 'CO-3', name: 'GAMMA', classGroup: 'A', grades: {}, deliverables: { preliminaryReport: { status: 'DELIVERED_TO_TEACHER', driveUrl: 'https://docs.google.com/document/d/c' } } }
    };
    ui.evalClassFilter = 'A';
    ui.openRubricGrader('CO-1', 'FYQ', 'c1');
    ui.navigateRubricGrader(1, true);
    assert.equal(ui._rubricGraderState.cid, 'CO-3', 'Debe saltar CO-2 (sin entrega) e ir primero a CO-3 (entregada)');
});

test('P5A-3: goToCompanyEval preserva ALL en startups A–F y BIO es consulta limpia', () => {
    const { state, ui } = createTeacherContext({ role: 'FYQ', admin: true });
    state.data.companies = {
        'CO-A': { id: 'CO-A', name: 'ALPHA', classGroup: 'A', balance: 500, grades: {} },
        'CO-T': { id: 'CO-T', name: 'SANDBOX', classGroup: 'TEST', isTestCompany: true, balance: 500, grades: {} }
    };
    ui.currentClassFilter = 'ALL';
    ui.goToCompanyEval('CO-A');
    assert.equal(ui.currentClassFilter, 'ALL');

    ui.goToCompanyEval('CO-T');
    assert.equal(ui.currentClassFilter, 'ALL', 'FYQ no debe poder saltar a empresas TEST (v2.1.69)');

    // Coordinación sí puede saltar a empresas TEST
    state.user = { role: 'COORD_ALEX', admin: true, isCoordinator: true };
    ui.goToCompanyEval('CO-T');
    assert.equal(ui.currentClassFilter, 'TEST');

    // BIO: sin 📄0 en radar, sin Evaluar en búsqueda rápida, etiqueta Acta General (Consulta)
    state.user = { role: 'BIO', admin: true };
    const radarHtml = ui.renderClassRadarBar(ui.getTeacherDashboardStats());
    assert.equal(radarHtml.includes('📄'), false);

    let lookupHtml = '';
    ui.showModal = (_t, h) => { lookupHtml = String(h || ''); };
    ui.modalQuickCompanyLookup();
    assert.equal(lookupHtml.includes('📝 Evaluar'), false);

    const coreSrc = read('js/ui-docente-core.js');
    assert.match(coreSrc, /Acta General \(Consulta\)/);
});

test('P5A-4: getTeacherDashboardStats separa vuelos vídeo (FYQ) y trigonometría (MAT) y LEN suma pendingMkt', () => {
    const { state, ui } = createTeacherContext({ role: 'COORD_GENERAL', admin: true, isCoordinator: true });
    state.data.companies = {
        A1: {
            id: 'A1',
            classGroup: 'A',
            balance: 500,
            flightTests: [
                { id: 'f1', verified: true, videoUrl: 'https://drive.google.com/file/d/v1/view', trigH1Mm: 3000, trigH2Mm: 3100, trigValidated: false }
            ],
            marketingCampaigns: [
                { executedActions: [{ status: 'VALIDADO_CEO' }] }
            ],
            pressReleases: { I: { driveUrl: 'https://docs.google.com/document/d/p1', status: 'PENDING_REVIEW' } }
        }
    };
    const s = ui.getTeacherDashboardStats();
    assert.equal(s.A.pendingFlightsVideo, 0);
    assert.equal(s.A.pendingFlightsTrig, 1);
    assert.equal(s.A.pendingMkt, 1);
    assert.equal(s.A.pendingPressReleases, 1);

    const coreSrc = read('js/ui-docente-core.js');
    assert.match(coreSrc, /if \(isLen\) return Number\(s\.pendingPressReleases \|\| 0\) \+ Number\(s\.pendingMkt \|\| 0\);/);
});

test('P5A-5: clearSubjectRubric y revocación de verifyFlightTestTeacher piden confirmAction', async () => {
    const { state, ui, confirmCalls } = createTeacherContext({ role: 'FYQ', admin: true });
    state.data.companies = { 'CO-1': { id: 'CO-1', name: 'ALPHA', classGroup: 'A' } };

    await ui.clearSubjectRubric('FYQ');
    assert.equal(confirmCalls.length, 1);
    assert.match(confirmCalls[0].title, /Quitar Rúbrica/i);

    await ui.verifyFlightTestTeacher('CO-1', 'fl-1', false);
    assert.equal(confirmCalls.length, 2);
    assert.match(confirmCalls[1].title, /Revocar validación/i);
});

test('P5A-6: Gala Fase V admite decimales con coma, usa lg: en tabla y confirma solo si hay podio previo o publicado', async () => {
    const { state, ui, confirmCalls, docEls } = createTeacherContext({ role: 'COORD_GENERAL', admin: true, isCoordinator: true });
    state.data.companies = {
        'CO-A': { id: 'CO-A', name: 'ALPHA', classGroup: 'A', grades: {}, flightTests: [] }
    };
    state.data.finalContest = {
        published: false,
        finalists: { A: 'CO-A' },
        launches: {},
        podium: { first: null, second: null, third: null },
        roleAwards: {}
    };
    docEls.set('contest-height-CO-A', { value: '18500,5' });
    docEls.set('contest-cost-CO-A', { value: '450,25' });
    docEls.set('contest-video-CO-A', { value: '' });
    ui.persistContestState = async () => ({ ok: true });

    const parsed = ui._readLaunchInputsForCompany('CO-A', state.data.companies);
    assert.equal(parsed.empty, false);
    assert.equal(parsed.error, undefined);
    assert.equal(parsed.launch.heightMm, 18500.5);
    assert.equal(parsed.launch.costEurV, 450.25);

    // En borrador y sin podio previo -> no pide confirmación
    await ui.saveContestLaunch('CO-A');
    assert.equal(confirmCalls.length, 0);

    // Si está publicado -> pide confirmación en saveContestLaunch y suggestContestPodiumFromE
    state.data.finalContest.published = true;
    await ui.saveContestLaunch('CO-A');
    assert.equal(confirmCalls.length, 1);

    await ui.suggestContestPodiumFromE();
    assert.equal(confirmCalls.length, 2);

    const contestSrc = read('js/ui-docente-contest.js');
    assert.match(contestSrc, /mars-contest-table/);
    assert.equal(contestSrc.includes('Órbita..'), false);
});
