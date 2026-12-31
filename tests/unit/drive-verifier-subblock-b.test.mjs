// tests/unit/drive-verifier-subblock-b.test.mjs
// Pruebas de regresión del Sub-bloque B: motor cliente, bloqueo/fail-open en envíos de alumno,
// semáforo docente en Visor/Evaluación, limpieza en logout, versión v2.1.66 y ausencia de BOM.

import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { createMarsketContext, ROOT_DIR } from '../helpers/marsket-vm.mjs';

const read = (rel) => fs.readFileSync(path.join(ROOT_DIR, rel), 'utf8');

function mkEl(tag = 'div') {
    const attrs = new Map();
    const children = [];
    const _q = new Map();
    const el = {
        tagName: String(tag).toUpperCase(),
        id: '',
        className: '',
        innerHTML: '',
        textContent: '',
        value: '',
        innerText: '',
        checked: false,
        disabled: false,
        style: {},
        dataset: {},
        children,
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
        parentElement: null,
        setAttribute(k, v) { attrs.set(k, String(v)); },
        getAttribute(k) { return attrs.has(k) ? attrs.get(k) : null; },
        removeAttribute(k) { attrs.delete(k); },
        appendChild(ch) {
            ch.parentElement = el;
            children.push(ch);
            return ch;
        },
        remove() {
            if (el.parentElement) {
                const idx = el.parentElement.children.indexOf(el);
                if (idx >= 0) el.parentElement.children.splice(idx, 1);
            }
        },
        closest() { return el.parentElement; },
        insertAdjacentElement(_pos, node) {
            if (el.parentElement) el.parentElement.appendChild(node);
        },
        querySelector(sel) {
            if (sel === '[data-drive-perm-feedback="1"]') {
                return children.find(c => c.getAttribute && c.getAttribute('data-drive-perm-feedback') === '1') || null;
            }
            return _q.get(sel) || null;
        },
        querySelectorAll: () => [],
        focus() {},
        scrollIntoView() {}
    };
    return el;
}

function setupCtx(opts = {}) {
    const ctx = createMarsketContext();
    const byId = new Map();
    const notices = [];
    const confirms = [];
    ctx.document.getElementById = (id) => {
        if (!byId.has(id)) byId.set(id, mkEl());
        return byId.get(id);
    };
    ctx.document.createElement = (tag) => mkEl(tag);
    ctx.document.createTextNode = (txt) => ({ nodeType: 3, textContent: String(txt) });
    ctx.state.data = ctx.state.migrate({
        config: { currentPhase: 'II', deliverableSchedule: {} },
        companies: {
            'CO-A01': {
                id: 'CO-A01',
                name: 'ASTRA TEST',
                classGroup: 'A',
                balance: 500,
                deliverables: {
                    preliminaryReport: { status: 'DRAFT_TECNICO', driveUrl: '' },
                    hoja_taller_fyq: { status: 'DRAFT_TECNICO', driveUrl: '' }
                },
                aiPrompts: [],
                pressReleases: {},
                flightTests: [],
                marketingCampaigns: [],
                orders: [],
                ledger: [],
                grades: {}
            }
        }
    });
    ctx.state.user = opts.user || { role: 'TECNICO', coId: 'CO-A01', admin: false, authToken: 'MKT2.stu.tok' };
    ctx.ui.notify = (msg, type) => notices.push({ msg: String(msg), type });
    ctx.ui.confirmAction = (title, msg, onConfirm, label) => confirms.push({ title, msg, onConfirm, label });
    ctx.ui.render = () => {};
    ctx.ui.closeModal = () => {};
    ctx.ui.highlightInvalidField = () => {};
    if (opts.fetchImpl) ctx.fetch = opts.fetchImpl;
    else delete ctx.fetch;
    return { ctx, byId, notices, confirms };
}

test('B1: runWithDriveAccessGate es síncrono sin fetch, bloquea RESTRICTED, fuerza re-check, avisa EDIT y es fail-open en timeout', async () => {
    // 1. Sin fetch: ejecución 100% síncrona
    const syncEnv = setupCtx();
    let ranSync = false;
    syncEnv.ctx.ui.runWithDriveAccessGate('https://docs.google.com/document/d/1t5YdQXjPQrgeFUGtylsM8N89kq5s3oMY-58xtrvPQlw/edit', null, {}, () => {
        ranSync = true;
    });
    assert.equal(ranSync, true, 'Sin fetch debe ejecutar onAllowed de forma síncrona');

    // 2. RESTRICTED -> bloquea, pinta feedback y guarda en _lastRestrictedUrls
    const calls = [];
    const fetchSequence = [
        { ok: true, json: async () => ({ ok: true, verifierActive: true, status: 'RESTRICTED', access: 'PRIVATE', perm: 'NONE', allowSubmit: false, isEditableWarning: false }) },
        { ok: true, json: async () => ({ ok: true, verifierActive: true, status: 'OK_DOMAIN', access: 'DOMAIN_WITH_LINK', perm: 'VIEW', allowSubmit: true, isEditableWarning: false }) },
        { ok: true, json: async () => ({ ok: true, verifierActive: true, status: 'OK_DOMAIN', access: 'DOMAIN_WITH_LINK', perm: 'EDIT', allowSubmit: true, isEditableWarning: true }) }
    ];
    let seqIdx = 0;
    const mockFetch = async (url, init = {}) => {
        calls.push({ url, body: JSON.parse(init.body || '{}') });
        if (seqIdx >= fetchSequence.length) {
            throw new Error('AbortError: timeout');
        }
        return fetchSequence[seqIdx++];
    };

    const env = setupCtx({ fetchImpl: mockFetch });
    const wrap = mkEl('div');
    const row = mkEl('div');
    const input = mkEl('input');
    input.value = 'https://docs.google.com/document/d/1t5YdQXjPQrgeFUGtylsM8N89kq5s3oMY-58xtrvPQlw/edit';
    wrap.appendChild(row);
    row.appendChild(input);

    let allowedCount = 0;
    await env.ctx.ui.runWithDriveAccessGate(input.value, input, { label: 'test' }, () => { allowedCount++; });
    assert.equal(allowedCount, 0, 'RESTRICTED debe bloquear el envío');
    assert.equal(calls[0].url, '/api/drive/check-access');
    assert.ok(wrap.querySelector('[data-drive-perm-feedback="1"]'), 'Debe mostrar feedback inline');
    assert.ok(env.ctx.ui._lastRestrictedUrls.has(input.value));

    // 3. Reintento tras corregir -> envía force: true y permite pasar
    await env.ctx.ui.runWithDriveAccessGate(input.value, input, { label: 'test' }, () => { allowedCount++; });
    assert.equal(calls[1].body.force, true, 'Tras RESTRICTED debe forzar re-comprobación en vivo');
    assert.equal(allowedCount, 1);
    assert.equal(env.ctx.ui._lastRestrictedUrls.has(input.value), false);

    // 4. EDIT -> permite enviar con aviso suave
    const editUrl = 'https://docs.google.com/document/d/2abcDEFghiJKLmnoPQRstuVWXyz1234567890/edit';
    await env.ctx.ui.runWithDriveAccessGate(editUrl, input, { label: 'test' }, () => { allowedCount++; });
    assert.equal(allowedCount, 2, 'EDITOR debe permitir enviar');
    assert.ok(env.notices.some(n => n.type === 'warning' && n.msg.includes('Lector')));

    // 5. Timeout / error de red -> fail-open (sí permite enviar)
    const downUrl = 'https://docs.google.com/document/d/3abcDEFghiJKLmnoPQRstuVWXyz1234567890/edit';
    await env.ctx.ui.runWithDriveAccessGate(downUrl, input, { label: 'test' }, () => { allowedCount++; });
    assert.equal(allowedCount, 3, 'Error de red/timeout debe ser fail-open');
});

test('B2: Formularios reales de alumno bloquean cuando Drive devuelve RESTRICTED y no mutan ni abren confirmAction', async () => {
    const blockedFetch = async () => ({
        ok: true,
        json: async () => ({ ok: true, verifierActive: true, status: 'RESTRICTED', access: 'PRIVATE', perm: 'NONE', allowSubmit: false })
    });
    const env = setupCtx({ fetchImpl: blockedFetch });
    const sampleUrl = 'https://docs.google.com/document/d/1t5YdQXjPQrgeFUGtylsM8N89kq5s3oMY-58xtrvPQlw/edit';

    // submitRoleDeliverable
    env.ctx.ui.isDeliverableLocked = () => false;
    env.ctx.state.executeAction = async () => { throw new Error('No debe llamar a executeAction'); };
    env.ctx.document.getElementById('deliverable-drive-input').value = sampleUrl;
    env.ctx.document.getElementById('deliverable-drive-perm-check').checked = true;
    await env.ctx.ui.submitRoleDeliverable('preliminaryReport');
    assert.equal(env.confirms.length, 0);

    // techSendHojaTaller
    let sentHoja = false;
    env.ctx.state.sendHojaTallerToWorkshop = () => { sentHoja = true; };
    env.ctx.document.getElementById('tech-hoja-taller-drive-url').value = sampleUrl;
    env.ctx.document.getElementById('tech-hoja-perm-check').checked = true;
    await env.ctx.ui.techSendHojaTaller();
    assert.equal(sentHoja, false, 'techSendHojaTaller debe frenarse con RESTRICTED');

    // submitReportAI
    env.ctx.state.user = { role: 'OPERACIONES_IA', coId: 'CO-A01', admin: false, authToken: 'MKT2.ops.tok' };
    env.ctx.document.getElementById('ai-tool').value = 'Google Gemini';
    env.ctx.document.getElementById('input-bitacora-url').value = sampleUrl;
    env.ctx.document.getElementById('input-bitacora-perm-check').checked = true;
    await env.ctx.ui.submitReportAI(false);
    assert.equal(env.ctx.state.data.companies['CO-A01'].aiPrompts.length, 0);

    // submitPressRelease (no debe abrir confirmAction si RESTRICTED)
    env.ctx.state.user = { role: 'CEO', coId: 'CO-A01', admin: false, authToken: 'MKT2.ceo.tok' };
    env.ctx.ui.isPressReleaseUnlocked = () => true;
    env.ctx.document.getElementById('press-release-drive-url').value = sampleUrl;
    env.ctx.document.getElementById('press-release-share-ok').checked = true;
    await env.ctx.ui.submitPressRelease('I');
    assert.equal(env.confirms.length, 0, 'submitPressRelease no debe abrir confirmAction con RESTRICTED');

    // submitBrandProposalToCEO (no debe abrir confirmAction si RESTRICTED)
    env.ctx.state.user = { role: 'MARKETING', coId: 'CO-A01', admin: false, authToken: 'MKT2.mkt.tok' };
    env.ctx.document.getElementById('brand-slogan-drive-url').value = sampleUrl;
    env.ctx.document.getElementById('brand-slogan-perm-check').checked = true;
    await env.ctx.ui.submitBrandProposalToCEO();
    assert.equal(env.confirms.length, 0, 'submitBrandProposalToCEO no debe abrir confirmAction con RESTRICTED');
});

test('B3: Visor docente actualiza pastilla sin dirty flag, oculta si DISABLED, bloquea BIO y logout limpia cachés', async () => {
    const sampleUrl = 'https://docs.google.com/document/d/1t5YdQXjPQrgeFUGtylsM8N89kq5s3oMY-58xtrvPQlw/edit';
    let srvStatus = 'OK_DOMAIN';
    const env = setupCtx({
        user: { role: 'FYQ', admin: true, authToken: 'MKT2.fyq.tok' },
        fetchImpl: async () => ({
            ok: true,
            json: async () => ({ ok: true, verifierActive: srvStatus !== 'DISABLED', status: srvStatus, access: 'DOMAIN_WITH_LINK', perm: 'VIEW', allowSubmit: true })
        })
    });
    env.ctx.state.data.companies['CO-A01'].deliverables.preliminaryReport = { status: 'DELIVERED_TO_TEACHER', driveUrl: sampleUrl };

    env.ctx.ui.openRubricGrader('CO-A01', 'FYQ', 'c1');
    await new Promise(r => setTimeout(r, 20));
    const slotHtml = env.ctx.document.getElementById('rubric-grader-drive-access-slot').innerHTML;
    assert.ok(slotHtml.includes('Fomento · Lector'), 'Debe mostrar pastilla verde de lectura');
    assert.equal(env.ctx.ui._isRubricGraderDirty(), false, 'No debe ensuciar el borrador de rúbrica');

    srvStatus = 'DISABLED';
    await env.ctx.ui.refreshRubricGraderDriveAccess(true);
    assert.equal(env.ctx.document.getElementById('rubric-grader-drive-access-slot').innerHTML, '', 'DISABLED no debe mostrar ruido visual');

    // Evaluación docente
    const btn = mkEl('button');
    srvStatus = 'OK_DOMAIN';
    await env.ctx.ui.checkTeacherEvalDocAccess(sampleUrl, btn);
    assert.ok(btn.textContent.includes('Fomento · Lector'));

    // Rol BIO bloqueado
    env.ctx.state.user = { role: 'BIO', admin: true, authToken: 'MKT2.bio.tok' };
    assert.equal(await env.ctx.ui.checkTeacherEvalDocAccess(sampleUrl, btn), null);
    assert.equal(env.ctx.ui.renderTeacherEvalDriveCheckBtnHtml(sampleUrl), '');

    // logout limpia cachés efímeras
    env.ctx.ui._driveVerifierAdmin = { enabled: true };
    env.ctx.ui._driveVerifierAdminLoading = true;
    env.ctx.auth.logout();
    assert.equal(env.ctx.ui._driveVerifierAdmin, null);
    assert.equal(env.ctx.ui._driveVerifierAdminLoading, false);
    assert.equal(env.ctx.ui._driveAccessClientCache, null);
    assert.equal(env.ctx.ui._teacherDriveBadgeCache, null);
    assert.equal(env.ctx.ui._lastRestrictedUrls, null);
});

test('B4: Consistencia de versión (>= v2.1.66), APP_CHANGELOG en lenguaje de aula y ausencia de UTF-8 BOM', () => {
    const ctx = createMarsketContext();
    const curVer = String(ctx.APP_VERSION || '');
    assert.ok(/^(?:2\.1\.(6[6-9]|[7-9]\d)|2\.[2-9]\.\d+|[3-9]\.\d+\.\d+)$/.test(curVer), `APP_VERSION esperada >= 2.1.66, recibida ${curVer}`);
    const versionFiles = ['js/config.js', 'index.html', 'sw.js', '.htaccess', 'api/index.php'];
    for (const rel of versionFiles) {
        const buf = fs.readFileSync(path.join(ROOT_DIR, rel));
        assert.equal(buf.length >= 3 && buf[0] === 0xEF && buf[1] === 0xBB && buf[2] === 0xBF, false, `${rel} no debe tener BOM`);
        const txt = buf.toString('utf8');
        assert.ok(txt.includes(curVer), `${rel} debe estar en versión ${curVer}`);
    }
    assert.ok(!read('index.html').includes('?v=2.1.65'), 'index.html no debe conservar ?v=2.1.65');
    assert.ok(!read('sw.js').includes('2.1.65'), 'sw.js no debe conservar 2.1.65');

    const latest = ctx.APP_CHANGELOG[0];
    assert.equal(latest.version, curVer);
    const v66Entry = ctx.APP_CHANGELOG.find(e => e && e.version === '2.1.66');
    assert.ok(v66Entry, 'APP_CHANGELOG debe conservar la entrada de v2.1.66');
    const blob = JSON.stringify([latest, v66Entry]);
    for (const techTerm of ['runWithDriveAccessGate', 'check-access', 'drive-verifier', 'CURLOPT', 'AppsScriptDriveVerifier', '_drive_verifier_config']) {
        assert.ok(!blob.includes(techTerm), `APP_CHANGELOG no debe exponer jerga técnica (${techTerm})`);
    }
});
