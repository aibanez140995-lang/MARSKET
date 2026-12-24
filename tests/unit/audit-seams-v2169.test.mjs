// tests/unit/audit-seams-v2169.test.mjs
// Suite de regresión v2.1.69: costuras detectadas en auditoría integral (Bloque A + Bloque B).

import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { createMarsketContext, ROOT_DIR } from '../helpers/marsket-vm.mjs';

const read = (rel) => fs.readFileSync(path.join(ROOT_DIR, rel), 'utf8');

function mkEl(tag = 'div', props = {}) {
    const classSet = new Set();
    return {
        tagName: String(tag).toUpperCase(),
        id: props.id || '',
        value: props.value ?? '',
        checked: Boolean(props.checked),
        disabled: false,
        innerHTML: '',
        textContent: '',
        style: {},
        dataset: {},
        attributes: {},
        classList: {
            add(...xs) { xs.forEach(x => classSet.add(x)); },
            remove(...xs) { xs.forEach(x => classSet.delete(x)); },
            toggle(x, force) {
                const next = force !== undefined ? Boolean(force) : !classSet.has(x);
                if (next) classSet.add(x); else classSet.delete(x);
                return next;
            },
            contains(x) { return classSet.has(x); }
        },
        setAttribute(k, v) { this.attributes[k] = String(v); },
        getAttribute(k) { return this.attributes[k] ?? null; },
        hasAttribute(k) { return Object.prototype.hasOwnProperty.call(this.attributes, k); },
        removeAttribute(k) { delete this.attributes[k]; },
        querySelector: () => null,
        querySelectorAll: () => [],
        scrollIntoView() {},
        focus() {}
    };
}

test('V2169-01: confirmSellB2B envía propuesta B2B tras confirmAction aunque #modal-body sea reemplazado', async () => {
    const ctx = createMarsketContext();
    const els = new Map([
        ['b2b-sell-price', mkEl('input', { value: '25.50' })],
        ['b2b-sell-qty', mkEl('input', { value: '1' })],
        ['b2b-sell-reason', mkEl('select', { value: 'Sobrante de taller' })]
    ]);
    ctx.document.getElementById = (id) => els.get(id) || null;
    ctx.B2B_SELL_REASONS_DEF = ['Sobrante de taller'];

    const b2bCalls = [];
    let confirmCb = null;
    ctx.state.data = ctx.state.migrate({
        companies: {
            CO_T1: {
                id: 'CO_T1',
                name: 'NovaTech',
                classGroup: 'A',
                balance: 200,
                orders: [{
                    id: 'ORD-10',
                    status: 'EJECUTADO',
                    items: [{ id: 'F01', name: 'Aleta', qty: 2, price: 30 }]
                }],
                bom: ['ORD-10-0']
            }
        }
    });
    ctx.state.user = { coId: 'CO_T1', role: 'TECNICO', admin: false, isVip: false };
    ctx.state.executeB2BAction = async (action, payload) => {
        b2bCalls.push({ action, payload });
        return { ok: true };
    };
    ctx.ui.confirmAction = (_title, _msg, cb) => {
        // Simula showModal() destruyendo los inputs del formulario
        els.clear();
        confirmCb = cb;
    };
    ctx.ui.notify = () => {};
    ctx.ui.closeModal = () => {};
    ctx.ui.render = () => {};

    await ctx.ui.confirmSellB2B('ORD-10', 0);
    assert.equal(typeof confirmCb, 'function', 'Debe abrir confirmación');
    await confirmCb();
    assert.equal(b2bCalls.length, 1, 'Debe enviar la propuesta B2B tras confirmar incluso sin inputs en DOM');
    assert.equal(b2bCalls[0].action, 'PROPOSE_B2B_OFFER');
    assert.equal(b2bCalls[0].payload.price, 25.5);
    assert.equal(b2bCalls[0].payload.sellQty, 1);
    assert.equal(b2bCalls[0].payload.sellReason, 'Sobrante de taller');
});

test('V2169-02: submitFlightTest preserva trigH1Mm, trigH2Mm y trigDevPct tras confirmAction', async () => {
    const ctx = createMarsketContext();
    const els = new Map([
        ['ft-bottle', mkEl('input', { value: 'Pet 1.5L' })],
        ['ft-nahco3', mkEl('input', { value: '15' })],
        ['ft-vinegar', mkEl('input', { value: '150' })],
        ['ft-cost', mkEl('input', { value: '50' })],
        ['ft-height-mm', mkEl('input', { value: '5000' })],
        ['ft-acid-conc', mkEl('input', { value: '5' })],
        ['ft-trig-h1', mkEl('input', { value: '4900' })],
        ['ft-trig-h2', mkEl('input', { value: '5100' })],
        ['ft-video-url', mkEl('input', { value: '' })]
    ]);
    ctx.document.getElementById = (id) => els.get(id) || null;
    delete ctx.fetch;

    let confirmCb = null;
    ctx.state.data = ctx.state.migrate({
        companies: {
            CO_F1: {
                id: 'CO_F1',
                name: 'Astra',
                classGroup: 'A',
                balance: 500,
                launchLicense: { status: 'APROBADA' },
                orders: [],
                bom: [],
                flightTests: []
            }
        }
    });
    ctx.state.user = { coId: 'CO_F1', role: 'TECNICO', admin: false, isVip: false };
    ctx.state.calculateBomCost = () => 10;
    ctx.state.pushToCloud = async () => true;
    ctx.state.saveLocalOnly = () => {};
    ctx.ui.confirmAction = (_title, _msg, cb) => {
        // Simula showModal() destruyendo ft-trig-h1 y ft-trig-h2
        els.clear();
        confirmCb = cb;
    };
    ctx.ui.notify = () => {};
    ctx.ui.closeModal = () => {};
    ctx.ui.render = () => {};

    await ctx.ui.submitFlightTest();
    assert.equal(typeof confirmCb, 'function', 'Debe abrir confirmación de vuelo');
    await confirmCb();
    const saved = ctx.state.data.companies.CO_F1.flightTests[0];
    assert.ok(saved, 'Debe guardar el vuelo');
    assert.equal(saved.trigH1Mm, 4900);
    assert.equal(saved.trigH2Mm, 5100);
    assert.ok(saved.trigDevPct !== null && Number.isFinite(saved.trigDevPct), 'Debe conservar trigDevPct calculado');
});

test('V2169-03: saveRubricGraderScore(true) actualiza initialSnapshot y no dispara falso "Cambios sin guardar"', async () => {
    const ctx = createMarsketContext();
    const byId = new Map();
    ctx.document.getElementById = (id) => {
        if (!byId.has(id)) byId.set(id, mkEl('div', { id }));
        return byId.get(id);
    };
    let confirmCalls = 0;
    ctx.ui.confirmAction = () => { confirmCalls++; };
    ctx.ui.notify = () => {};
    ctx.ui.render = () => {};
    ctx.ui.updateHUD = () => {};
    ctx.state.data = ctx.state.migrate({
        companies: {
            CO_1: {
                id: 'CO_1',
                name: 'Alfa',
                classGroup: 'A',
                deliverables: { preliminaryReport: { status: 'DELIVERED_TO_TEACHER', driveUrl: 'https://docs.google.com/document/d/alfa123456789012345/edit' } },
                grades: {}
            },
            CO_2: {
                id: 'CO_2',
                name: 'Beta',
                classGroup: 'A',
                deliverables: { preliminaryReport: { status: 'DELIVERED_TO_TEACHER', driveUrl: 'https://docs.google.com/document/d/beta123456789012345/edit' } },
                grades: {}
            }
        }
    });
    ctx.state.user = { admin: true, role: 'FYQ', isCoordinator: false };
    ctx.state.executeAction = async () => ({ ok: true, success: true });
    ctx.state.pushToCloud = async () => true;
    ctx.state.saveLocalOnly = () => {};

    ctx.ui.evalClassFilter = 'A';
    ctx.ui.openRubricGrader('CO_1', 'FYQ', 'c1');
    const fbEl = ctx.document.getElementById('rubric-grader-feedback');
    fbEl.value = 'Buen trabajo inicial';
    ctx.ui._rubricGraderState.feedback = 'Buen trabajo inicial';
    ctx.ui._rubricGraderState.directScore = '8';

    await ctx.ui.saveRubricGraderScore(true);
    assert.equal(confirmCalls, 0, 'Guardar y Siguiente no debe abrir modal de cambios sin guardar');
    assert.equal(ctx.ui._rubricGraderState.cid, 'CO_2', 'Debe avanzar a CO_2');

    // Ahora guardar sin avanzar y verificar que _isRubricGraderDirty() sea false
    const fb2 = ctx.document.getElementById('rubric-grader-feedback');
    fb2.value = 'Excelente';
    ctx.ui._rubricGraderState.feedback = 'Excelente';
    ctx.ui._rubricGraderState.directScore = '9';
    await ctx.ui.saveRubricGraderScore(false);
    assert.equal(ctx.ui._isRubricGraderDirty(), false, 'Tras guardar, el visor no debe marcar cambios sin guardar');
});

test('V2169-04: navigateEvalCompany(1, subject, true) abre única empresa pendiente y bloquea TEST a no-COORD', () => {
    const ctx = createMarsketContext();
    ctx.state.data = ctx.state.migrate({
        companies: {
            CO_A1: {
                id: 'CO_A1',
                name: 'OnlyOne',
                classGroup: 'A',
                deliverables: { preliminaryReport: { status: 'DELIVERED_TO_TEACHER', driveUrl: 'https://docs.google.com/document/d/only123456789012345/edit' } },
                grades: {}
            },
            CO_T1: {
                id: 'CO_T1',
                name: 'TestCo',
                classGroup: 'TEST',
                isTestCompany: true,
                deliverables: { preliminaryReport: { status: 'DELIVERED_TO_TEACHER', driveUrl: 'https://docs.google.com/document/d/test123456789012345/edit' } },
                grades: {}
            }
        }
    });
    ctx.state.user = { admin: true, role: 'FYQ', isCoordinator: false };
    ctx.ui.render = () => {};
    let lastNotice = '';
    ctx.ui.notify = (msg) => { lastNotice = String(msg); };
    ctx.ui.evalClassFilter = 'A';
    ctx.ui.evalSelectedCo = 'CO_A1';
    ctx.ui.teacherEvalSubView = 'TABLE';

    ctx.ui.navigateEvalCompany(1, 'FYQ', true);
    assert.equal(ctx.ui.teacherEvalSubView, 'CARDS', 'Debe volver a CARDS');
    assert.equal(ctx.ui.evalSelectedCo, 'CO_A1', 'Debe reabrir CO_A1 si es la única pendiente');
    assert.ok(!lastNotice.includes('Sin más entregas'), 'No debe decir falsamente que no quedan entregas');

    // No-COORD filtrando TEST no puede abrir CO_T1
    ctx.ui.evalClassFilter = 'TEST';
    ctx.ui.evalSelectedCo = '';
    ctx.ui.navigateEvalCompany(1, 'FYQ', true);
    assert.equal(ctx.ui.evalSelectedCo, '', 'FYQ no debe navegar a empresas TEST');
});

test('V2169-05: CSS móvil protege .hidden en [role="tab"] y [role="button"]', () => {
    const html = read('index.html');
    assert.match(html, /\[role="button"\]:not\(\.hidden\)/);
    assert.match(html, /\[role="tab"\]:not\(\.hidden\)/);
    assert.match(html, /button:not\(\.hidden\)/);
});

test('V2169-06: openNotificationTarget cambia de fase y drawer ofrece botón corregir al departamento', () => {
    const ctx = createMarsketContext();
    const byId = new Map();
    ctx.document.getElementById = (id) => {
        if (!byId.has(id)) byId.set(id, mkEl('div', { id }));
        return byId.get(id);
    };
    ctx.state.data = ctx.state.migrate({
        companies: {
            CO_1: {
                id: 'CO_1',
                name: 'Nova',
                classGroup: 'A',
                deliverables: {
                    preliminaryReport: {
                        status: 'CEO_REVISION',
                        returnByTeacher: true,
                        returnByTeacherRole: 'COORD_ALEX',
                        returnReasonId: 'PERMISOS_BLOQUEADOS',
                        returnReason: 'Documento sin permisos de acceso/lectura para el equipo docente',
                        driveUrl: 'https://docs.google.com/document/d/nova123456789012345/edit'
                    }
                },
                notifications: [{
                    id: 'n1',
                    role: 'TECNICO',
                    message: 'Devuelto por permisos',
                    target: { view: 'role_deliverables', section: 'deliverables', docKey: 'preliminaryReport' }
                }]
            }
        }
    });
    ctx.state.user = { coId: 'CO_1', role: 'TECNICO', admin: false, isVip: false };
    ctx.state.save = () => {};
    ctx.ui.updateBadges = () => {};
    ctx.ui.closeDrawer = () => {};
    ctx.ui.closeModal = () => {};
    let navOpts = null;
    ctx.ui.navigate = (_view, opts) => { navOpts = opts; };
    ctx.ui.roleDeliverablesStatus = 'DELIVERED';
    ctx.ui.openNotificationTarget('n1');
    assert.equal(navOpts?.phase, 'I', 'Debe navegar a la fase del entregable devuelto');
    assert.equal(ctx.ui.roleDeliverablesStatus, 'ALL', 'Debe limpiar el filtro de estado');

    let drawerHtml = '';
    ctx.ui.openDrawer = (_title, html) => { drawerHtml = html; };
    ctx.ui.inspectDeliverableDrawer('CO_1', 'preliminaryReport');
    assert.ok(drawerHtml.includes("ui.modalSubmitRoleDeliverable('preliminaryReport')"), 'El departamento responsable debe ver botón de corregir y reenviar en el drawer');
    assert.ok(drawerHtml.includes('Corregir y reenviar'));
});

test('V2169-07: Buscar Startup oculta TEST a no-COORD, LEN no ve Corregir Artículo en publicados y logout limpia estado', () => {
    const ctx = createMarsketContext();
    const notices = [];
    let modalBody = '';
    ctx.ui.notify = (msg, type) => notices.push({ msg, type });
    ctx.ui.showModal = (_t, body) => { modalBody = body; };
    ctx.ui.render = () => {};
    ctx.state.data = ctx.state.migrate({
        companies: {
            CO_A1: { id: 'CO_A1', name: 'Alfa', classGroup: 'A', balance: 100 },
            CO_T1: { id: 'CO_T1', name: 'TestHidden', classGroup: 'TEST', isTestCompany: true, balance: 100 }
        },
        news: [{
            id: 'art-1',
            section: 'marsket',
            status: 'PUBLISHED',
            authorRole: 'LEN',
            titleEs: 'Noticia publicada',
            summaryEs: 'Resumen',
            bodyEs: 'Cuerpo'
        }]
    });
    ctx.state.user = { admin: true, role: 'FYQ', isCoordinator: false };
    ctx.ui.modalQuickCompanyLookup();
    assert.ok(modalBody.includes('Alfa'));
    assert.ok(!modalBody.includes('TestHidden'), 'FYQ no debe ver empresas TEST en Buscar Startup');

    ctx.ui.currentClassFilter = 'ALL';
    ctx.ui.goToCompanyEval('CO_T1');
    assert.equal(ctx.ui.currentClassFilter, 'ALL', 'goToCompanyEval no debe corromper el filtro a TEST');
    assert.ok(notices.some(n => n.type === 'warning'));

    // LEN en Órbita. artículo publicado
    ctx.state.user = { admin: true, role: 'LEN', isCoordinator: false };
    ctx.ui.activeFullArticleReader = { kind: 'official', id: 'art-1' };
    const readerHtml = ctx.ui.renderFullArticleReaderHtml('ES');
    assert.ok(!readerHtml.includes('modalEditOfficialNews'), 'LEN no debe ver Corregir Artículo en artículos publicados');

    // logout limpia visor, borradores y flags docentes
    const rgOverlay = mkEl('div', { id: 'rubric-grader-overlay' });
    rgOverlay.innerHTML = '<div>open</div>';
    const gearPop = mkEl('div', { id: 'hud-student-gear-popover' });
    ctx.document.getElementById = (id) => {
        if (id === 'rubric-grader-overlay') return rgOverlay;
        if (id === 'hud-student-gear-popover') return gearPop;
        return null;
    };
    ctx.ui._rubricGraderState = { cid: 'CO_A1' };
    ctx.ui._evalDrafts = { CO_A1: { FYQ: {} } };
    ctx.ui.teacherEvalSubView = 'TABLE';
    ctx.ui.teacherMoreMenuOpen = true;
    ctx.ui.activeFullArticleReader = 'art-1';
    ctx.state.pausePolling = true;
    ctx.auth.logout();

    assert.equal(ctx.ui._rubricGraderState, null);
    assert.equal(Object.keys(ctx.ui._evalDrafts).length, 0);
    assert.equal(ctx.ui.teacherEvalSubView, 'CARDS');
    assert.equal(ctx.ui.teacherMoreMenuOpen, false);
    assert.equal(ctx.ui.activeFullArticleReader, null);
    assert.equal(ctx.state.pausePolling, false);
    assert.equal(rgOverlay.classList.contains('hidden'), true);
    assert.equal(rgOverlay.innerHTML, '');
    assert.equal(gearPop.classList.contains('hidden'), true);
});

test('V2169-08: Bloque B — Auditoría Drive (cancel restore + rateLimited), PHP RBAC/guardas y Sugerencias Drive Gate', async () => {
    const php = read('api/index.php');
    const dbPhp = read('api/db.php');
    const core = read('js/ui-core.js');
    const docEval = read('js/ui-docente-eval.js');

    // welcomeModalMode default 'once' en DB y PHP
    assert.ok(dbPhp.includes("'welcomeModalMode' => 'once'"));
    assert.ok(php.includes("?? 'once'"));
    assert.ok(!php.includes("?? 'always'"));

    // PHP guardas anti-carrera DOCENTE_REVIEW_DELIVERABLE y RBAC REVIEW_AI_PROMPT
    assert.ok(php.includes("onlyIfUngradedPending"));
    assert.ok(php.includes("ALREADY_GRADED"));
    assert.ok(php.includes("ALREADY_REVIEWED_OR_NOT_PENDING"));
    assert.ok(php.includes("in_array(\$actorAiRole, ['LYE', 'DOCENTE'], true)"));

    // Cliente: rateLimited propagado + Sugerencias con Drive Gate
    assert.ok(core.includes('rateLimited: Boolean(data.rateLimited)'));
    assert.ok(core.includes("renderDriveTestBtnHtml('sugg-drive-url')"));
    assert.ok(core.includes("submitBtnId: 'btn-submit-suggestion'"));

    // Cancelar confirmación de devolución masiva conserva resultados
    const ctx = createMarsketContext();
    ctx.setTimeout = setTimeout;
    ctx.state.user = { admin: true, role: 'COORD_ALEX', isCoordinator: true };
    let restored = false;
    ctx.ui.notify = () => {};
    ctx.ui.confirmAction = () => {};
    ctx.ui.showModal = (title) => { if (title.includes('Auditoría')) restored = true; };
    ctx.ui.renderCoordDriveAuditModalBody = () => {};
    ctx.ui._coordDriveAuditState = {
        runId: 'r1',
        running: false,
        returning: false,
        cancelled: false,
        broken: [{ id: 'CO_1::preliminaryReport', companyName: 'Alfa', docLabel: 'Inf.' }],
        selectedIds: new Set(['CO_1::preliminaryReport'])
    };
    ctx.ui.executeCoordDriveAuditBulkReturn(false);
    assert.equal(typeof ctx.ui._pendingConfirmCancelFn, 'function', 'Debe registrar restauración al cancelar');
    assert.ok(docEval.includes('onlyIfUngradedPending: true'));
    ctx.ui._pendingConfirmCancelFn();
    await new Promise(r => setTimeout(r, 15));
    assert.equal(restored, true, 'Al cancelar confirmación debe reabrir la lista de resultados');
});
