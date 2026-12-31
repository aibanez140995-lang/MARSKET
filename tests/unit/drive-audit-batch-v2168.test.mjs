// tests/unit/drive-audit-batch-v2168.test.mjs
// Pruebas de regresión de v2.1.68: auditoría por lotes de permisos Drive y devolución exprés (solo Coordinación).

import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { createMarsketContext, ROOT_DIR } from '../helpers/marsket-vm.mjs';

const read = (rel) => fs.readFileSync(path.join(ROOT_DIR, rel), 'utf8');

function mkEl(tag = 'div') {
    return {
        tagName: String(tag).toUpperCase(),
        id: '',
        className: '',
        innerHTML: '',
        textContent: '',
        value: '',
        checked: false,
        disabled: false,
        style: {},
        dataset: {},
        classList: {
            _s: new Set(),
            add(...xs) { xs.forEach(x => this._s.add(x)); },
            remove(...xs) { xs.forEach(x => this._s.delete(x)); },
            toggle(x, force) {
                const next = force !== undefined ? Boolean(force) : !this._s.has(x);
                if (next) this._s.add(x); else this._s.delete(x);
                return next;
            },
            contains(x) { return this._s.has(x); }
        },
        setAttribute() {},
        getAttribute: () => null,
        removeAttribute() {},
        querySelector: () => null,
        querySelectorAll: () => []
    };
}

function buildUrl(seed) {
    return `https://docs.google.com/document/d/${seed}123456789012345/edit`;
}

function setupCtx(role = 'COORD_ALEX', opts = {}) {
    const ctx = createMarsketContext();
    const byId = new Map();
    const notices = [];
    const confirms = [];
    const notifs = [];
    const actions = [];
    ctx.document.getElementById = (id) => {
        if (!byId.has(id)) byId.set(id, mkEl());
        return byId.get(id);
    };
    ctx.document.createElement = (tag) => mkEl(tag);
    ctx.state.data = ctx.state.migrate({
        config: { currentPhase: 'II', deliverableSchedule: {} },
        companies: {
            'CO-A1': {
                id: 'CO-A1',
                name: 'ALFA',
                classGroup: 'A',
                deliverables: {
                    preliminaryReport: { status: 'DELIVERED_TO_TEACHER', driveUrl: buildUrl('restrictedA') },
                    hoja_taller_fyq: { status: 'DELIVERED_TO_TEACHER', driveUrl: buildUrl('gradedZeroA') },
                    finalReport: { status: 'SUBMITTED_TO_CEO', driveUrl: buildUrl('ceoPendingA') },
                    lenPressRelease: { status: 'DELIVERED_TO_TEACHER', driveUrl: buildUrl('prPendingA') }
                },
                pressReleases: {
                    I: { status: 'PENDING_REVIEW', driveUrl: buildUrl('prPendingA') },
                    III: { status: 'PUBLISHED', driveUrl: buildUrl('prPublishedA') }
                },
                grades: {
                    FYQ: { scores: { c_ws: 0 } }
                },
                notifications: []
            },
            'CO-A2': {
                id: 'CO-A2',
                name: 'BETA',
                classGroup: 'A',
                deliverables: {
                    preliminaryReport: { status: 'DELIVERED_TO_TEACHER', driveUrl: buildUrl('editorWarnB') },
                    hoja_taller_fyq: { status: 'DELIVERED_TO_TEACHER', driveUrl: buildUrl('trashedB') },
                    brandIdentity_dec: { status: 'DELIVERED_TO_TEACHER', driveUrl: buildUrl('unavailB') },
                    finalReport: { status: 'CEO_REVISION', returnByTeacher: true, driveUrl: buildUrl('returnedB') }
                },
                pressReleases: {},
                grades: {},
                notifications: []
            },
            'CO-A3': {
                id: 'CO-A3',
                name: 'GAMMA',
                classGroup: 'A',
                deliverables: {
                    preliminaryReport: { status: 'DELIVERED_TO_TEACHER', driveUrl: buildUrl('okDomainG') },
                    hoja_taller_fyq: { status: 'DELIVERED_TO_TEACHER', driveUrl: buildUrl('notFoundG') },
                    lenPressRelease: { status: 'DELIVERED_TO_TEACHER', driveUrl: buildUrl('folderG') }
                },
                pressReleases: {
                    I: { status: 'PENDING_REVIEW', driveUrl: buildUrl('folderG') }
                },
                grades: {},
                notifications: []
            },
            'CO-T0': {
                id: 'CO-T0',
                name: 'SANDBOX',
                classGroup: 'TEST',
                isTestCompany: true,
                deliverables: {
                    preliminaryReport: { status: 'DELIVERED_TO_TEACHER', driveUrl: buildUrl('testOnlyT') }
                },
                pressReleases: {},
                grades: {},
                notifications: []
            }
        }
    });
    ctx.state.user = {
        role,
        admin: role !== 'CEO' && role !== 'TECNICO',
        isCoordinator: role.startsWith('COORD'),
        coId: (role === 'CEO' || role === 'TECNICO') ? 'CO-A1' : undefined,
        authToken: 'MKT2.tok.sig'
    };
    ctx.ui.evalClassFilter = 'ALL';
    ctx.ui.currentClassFilter = 'ALL';
    ctx.ui.coordEvalView = 'ACTA';
    ctx.ui.evalSelectedCriterion = 'ALL';
    ctx.ui.notify = (msg, type) => notices.push({ msg: String(msg), type });
    ctx.ui.confirmAction = (title, msg, onConfirm, label, isDanger) => confirms.push({ title, msg, onConfirm, label, isDanger });
    ctx.ui.showModal = (title, body, actionsHtml) => {
        ctx.document.getElementById('modal-title').innerHTML = title;
        ctx.document.getElementById('modal-body').innerHTML = body;
        ctx.document.getElementById('modal-actions').innerHTML = actionsHtml;
    };
    ctx.ui.pushNotification = (cid, targetRole, msg, type, meta) => notifs.push({ cid, targetRole, msg, type, meta });
    ctx.ui.render = () => {};
    ctx.state.saveLocalOnly = () => {};
    ctx.state.executeAction = opts.executeAction || (async (action, payload) => {
        actions.push({ action, payload });
        return { ok: true, success: true };
    });
    if (opts.fetchImpl) ctx.fetch = opts.fetchImpl;
    else delete ctx.fetch;
    return { ctx, byId, notices, confirms, notifs, actions };
}

test('DA-01: Solo Coordinación ve Auditar permisos y puede abrir auditoría o devolución exprés', async () => {
    const coord = setupCtx('COORD_ALEX');
    const coordHtml = coord.ctx.ui.renderAdminEval();
    assert.ok(coordHtml.includes('ui.modalCoordAuditDrivePermissions()'), 'COORD debe ver botón Auditar permisos');

    for (const r of ['FYQ', 'LEN', 'BIO', 'CEO']) {
        const other = setupCtx(r);
        if (other.ctx.state.user.admin) {
            const h = other.ctx.ui.renderAdminEval();
            assert.ok(!h.includes('ui.modalCoordAuditDrivePermissions()'), `${r} no debe ver botón Auditar permisos`);
        }
        assert.equal(other.ctx.ui._collectCoordAuditableDriveDeliverables().length, 0);
        assert.equal(await other.ctx.ui.coordExpressReturnDrivePerms(true), false);
        assert.equal(other.ctx.ui.executeCoordDriveAuditBulkReturn(true), undefined);
        await other.ctx.ui.modalCoordAuditDrivePermissions();
        assert.equal(other.ctx.ui._coordDriveAuditState, undefined);
    }
});

test('DA-02: _collectCoordAuditableDriveDeliverables filtra estrictamente entregados sin nota ni publicados ni TEST en ALL', () => {
    const { ctx } = setupCtx('COORD_MARIO');
    const items = ctx.ui._collectCoordAuditableDriveDeliverables();
    const ids = items.map(it => it.id);

    // Deben entrar
    assert.ok(ids.includes('CO-A1::preliminaryReport'));
    assert.ok(ids.includes('CO-A1::lenPressRelease'));
    assert.ok(ids.includes('CO-A2::preliminaryReport'));
    assert.ok(ids.includes('CO-A2::hoja_taller_fyq'));
    assert.ok(ids.includes('CO-A3::preliminaryReport'));
    assert.ok(ids.includes('CO-A3::hoja_taller_fyq'));
    assert.ok(ids.includes('CO-A3::lenPressRelease'));

    // NO deben entrar: nota 0, SUBMITTED_TO_CEO, devuelto, PR PUBLISHED, TEST en ALL
    assert.ok(!ids.includes('CO-A1::hoja_taller_fyq'), 'Debe excluir entregable con nota 0');
    assert.ok(!ids.includes('CO-A1::finalReport'), 'Debe excluir SUBMITTED_TO_CEO');
    assert.ok(!ids.includes('CO-A2::finalReport'), 'Debe excluir ya devuelto');
    assert.ok(!ids.includes('CO-A1::lenReportage'), 'Debe excluir PR PUBLISHED');
    assert.ok(!ids.includes('CO-T0::preliminaryReport'), 'Debe excluir TEST cuando evalClassFilter=ALL');

    // En TEST sí debe entrar CO-T0 (y sandbox_phase* creadas por state.migrate; todas deben ser TEST)
    ctx.ui.evalClassFilter = 'TEST';
    const testItems = ctx.ui._collectCoordAuditableDriveDeliverables();
    assert.ok(testItems.some(it => it.id === 'CO-T0::preliminaryReport'));
    assert.ok(testItems.every(it => it.classGroup === 'TEST'));
});

test('DA-03: Escáner clasifica bien, detiene si DISABLED y devolución masiva usa PERMISOS_BLOQUEADOS sin falso éxito', async () => {
    const statusBySeed = {
        restrictedA: { status: 'RESTRICTED', perm: 'NONE', allowSubmit: false },
        prPendingA: { status: 'OK_DOMAIN', perm: 'VIEW', allowSubmit: true },
        editorWarnB: { status: 'OK_DOMAIN', perm: 'EDIT', allowSubmit: true, isEditableWarning: true },
        trashedB: { status: 'TRASHED', perm: 'NONE', allowSubmit: false },
        unavailB: { status: 'UNAVAILABLE', perm: '', allowSubmit: true },
        okDomainG: { status: 'OK_DOMAIN', perm: 'VIEW', allowSubmit: true },
        notFoundG: { status: 'NOT_FOUND', perm: 'NONE', allowSubmit: false },
        folderG: { status: 'IS_FOLDER', perm: '', allowSubmit: false }
    };

    const env = setupCtx('COORD_ALEX', {
        fetchImpl: async (_url, init) => {
            const { url } = JSON.parse(init.body || '{}');
            const hit = Object.entries(statusBySeed).find(([k]) => url.includes(k));
            const payload = hit ? hit[1] : { status: 'UNAVAILABLE', perm: '', allowSubmit: true };
            return { ok: true, json: async () => ({ ok: true, verifierActive: true, ...payload }) };
        }
    });

    // Asegurar que brandIdentity_dec se clasifica en FYQ/LYE/etc. si existe, o comprobar al menos los 4 rotos presentes
    await env.ctx.ui.modalCoordAuditDrivePermissions();
    const st = env.ctx.ui._coordDriveAuditState;
    assert.equal(st.running, false);
    assert.equal(st.disabled, false);

    const brokenIds = Array.from(st.broken.map(x => x.id)).sort();
    assert.deepEqual(brokenIds, [
        'CO-A1::preliminaryReport',
        'CO-A2::hoja_taller_fyq',
        'CO-A3::hoja_taller_fyq',
        'CO-A3::lenPressRelease'
    ]);
    assert.equal(st.warnings.length, 1, 'EDIT debe ir a warnings');
    assert.ok(st.okList.length >= 2, 'VIEW debe ir a okList');

    // Pedir confirmación y ejecutar callback
    env.ctx.ui.executeCoordDriveAuditBulkReturn();
    assert.equal(env.confirms.length, 1);
    await env.confirms[0].onConfirm();

    assert.equal(env.actions.length, 4);
    for (const call of env.actions) {
        assert.equal(call.action, 'DOCENTE_REVIEW_DELIVERABLE');
        assert.equal(call.payload.action, 'RETURN');
        assert.equal(call.payload.reasonId, 'PERMISOS_BLOQUEADOS');
    }
    assert.equal(env.ctx.state.data.companies['CO-A1'].deliverables.preliminaryReport.status, 'CEO_REVISION');
    assert.equal(env.ctx.state.data.companies['CO-A3'].pressReleases.I.status, 'RETURNED');
    assert.ok(env.notifs.some(n => n.cid === 'CO-A1' && n.targetRole === 'CEO'));
    assert.ok(env.notifs.some(n => n.cid === 'CO-A1' && n.targetRole === 'TECNICO'));

    // Caso DISABLED: debe detenerse en la primera consulta
    let hitCount = 0;
    const dis = setupCtx('COORD_ALEX', {
        fetchImpl: async () => {
            hitCount++;
            return { ok: true, json: async () => ({ ok: true, verifierActive: false, status: 'DISABLED', allowSubmit: true }) };
        }
    });
    await dis.ctx.ui.modalCoordAuditDrivePermissions();
    assert.equal(hitCount, 1);
    assert.equal(dis.ctx.ui._coordDriveAuditState.disabled, true);
    assert.ok(dis.byId.get('coord-drive-audit-body').innerHTML.includes('Verificador Drive desactivado'));

    // Caso fallo de servidor en devolución: cero mutación local (T1-07)
    const failEnv = setupCtx('COORD_ALEX', {
        executeAction: async () => ({ ok: false, error: 'Servidor ocupado' })
    });
    const oneItem = failEnv.ctx.ui._collectCoordAuditableDriveDeliverables().find(x => x.id === 'CO-A1::preliminaryReport');
    const rFail = await failEnv.ctx.ui._returnDeliverableForDrivePerms(oneItem);
    assert.equal(rFail.ok, false);
    assert.equal(failEnv.ctx.state.data.companies['CO-A1'].deliverables.preliminaryReport.status, 'DELIVERED_TO_TEACHER');
    assert.equal(failEnv.notifs.length, 0);
});

test('DA-04: Visor muestra botón exprés solo a Coordinación con 🔴 sin nota, funciona con PR y logout limpia _coordDriveAuditState', async () => {
    const env = setupCtx('COORD_ALEX', {
        fetchImpl: async () => ({
            ok: true,
            json: async () => ({ ok: true, verifierActive: true, status: 'RESTRICTED', perm: 'NONE', allowSubmit: false })
        })
    });
    env.ctx.ui.openRubricGrader('CO-A3', 'LEN', env.ctx.RUBRIC_CONFIG.LEN.criteria.find(c => env.ctx.ui.getCriterionDocKey('LEN', c.id) === 'lenPressRelease').id);
    await new Promise(r => setTimeout(r, 20));
    const slotHtml = env.byId.get('rubric-grader-drive-access-slot').innerHTML;
    assert.ok(slotHtml.includes('ui.coordExpressReturnDrivePerms()'), 'COORD con 🔴 sin nota debe ver botón exprés');
    assert.equal(env.ctx.ui._isRubricGraderDirty(), false, 'No debe ensuciar el borrador');

    // En FYQ (no COORD) NO debe aparecer el botón exprés
    const fyqEnv = setupCtx('FYQ', {
        fetchImpl: async () => ({
            ok: true,
            json: async () => ({ ok: true, verifierActive: true, status: 'RESTRICTED', perm: 'NONE', allowSubmit: false })
        })
    });
    fyqEnv.ctx.ui.openRubricGrader('CO-A1', 'FYQ', 'c1');
    await new Promise(r => setTimeout(r, 20));
    assert.ok(!fyqEnv.byId.get('rubric-grader-drive-access-slot').innerHTML.includes('coordExpressReturnDrivePerms'));

    // Ejecutar devolución exprés en Nota de Prensa
    env.ctx.ui.coordExpressReturnDrivePerms();
    assert.equal(env.confirms.length, 1);
    await env.confirms[0].onConfirm();
    assert.equal(env.ctx.state.data.companies['CO-A3'].deliverables.lenPressRelease.status, 'CEO_REVISION');
    assert.equal(env.ctx.state.data.companies['CO-A3'].pressReleases.I.status, 'RETURNED');
    assert.ok(!env.ctx.ui._renderRubricGraderDriveBadgeHtml().includes('coordExpressReturnDrivePerms'));
    assert.ok(!env.byId.get('rubric-grader-overlay').innerHTML.includes('coordExpressReturnDrivePerms'));

    // Logout cancela y limpia estado efímero de auditoría
    env.ctx.ui._coordDriveAuditState = { cancelled: false, running: true };
    const ref = env.ctx.ui._coordDriveAuditState;
    env.ctx.auth.logout();
    assert.equal(ref.cancelled, true);
    assert.equal(env.ctx.ui._coordDriveAuditState, null);
});

test('DA-05: Rate-limit 180/min Coordinación sin IP, versión sincronizada en 5 archivos, APP_CHANGELOG v2.1.68 limpio y 0 BOM', () => {
    const php = read('api/index.php');
    assert.ok(php.includes("$isCoordSession = !empty($auth['isCoordinator']);"));
    assert.ok(php.includes('$maxPerMinute = $isCoordSession ? 180 : ($isTeacherOrCoord ? 60 : 20);'));

    const files = ['js/config.js', 'index.html', 'sw.js', '.htaccess', 'api/index.php', 'js/auth.js', 'js/ui-docente-eval.js'];
    for (const rel of files) {
        const buf = fs.readFileSync(path.join(ROOT_DIR, rel));
        assert.equal(buf.length >= 3 && buf[0] === 0xEF && buf[1] === 0xBB && buf[2] === 0xBF, false, `${rel} no debe tener BOM`);
    }
    const ctx = createMarsketContext();
    const curVer = ctx.APP_VERSION;
    assert.ok(curVer && /^(?:2\.1\.(6[89]|[7-9]\d)|2\.[2-9]\.\d+|[3-9]\.\d+\.\d+)$/.test(curVer), `APP_VERSION (${curVer}) debe ser >= 2.1.68`);
    for (const rel of ['js/config.js', 'index.html', 'sw.js', '.htaccess', 'api/index.php']) {
        assert.ok(read(rel).includes(curVer), `${rel} debe estar en ${curVer}`);
    }
    assert.ok(!read('index.html').includes('?v=2.1.67'), 'index.html no debe conservar ?v=2.1.67');
    assert.ok(!read('sw.js').includes('2.1.67'), 'sw.js no debe conservar 2.1.67');

    const v2168 = ctx.APP_CHANGELOG.find(e => e.version === '2.1.68');
    assert.ok(v2168, 'APP_CHANGELOG debe conservar el bloque v2.1.68');
    assert.equal(ctx.APP_CHANGELOG[0].version, curVer);
    const blob = JSON.stringify(v2168);
    for (const techTerm of ['_coordDriveAuditState', 'DOCENTE_REVIEW_DELIVERABLE', 'PERMISOS_BLOQUEADOS', 'modalCoordAuditDrivePermissions', 'isCoordSession']) {
        assert.ok(!blob.includes(techTerm), `APP_CHANGELOG no debe contener jerga técnica (${techTerm})`);
    }
});
