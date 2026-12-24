import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import path from 'node:path';

const ROOT = path.resolve(import.meta.dirname, '..', '..');

function readRepo(relPath) {
    return fs.readFileSync(path.join(ROOT, relPath), 'utf8');
}

function loadMktHarness({ role = 'MARKETING', campaigns = [], balance = 1000 } = {}) {
    const domEls = new Map();
    const notifications = [];
    const executedActions = [];
    const modals = [];

    const makeEl = (id = '') => {
        const el = {
            id,
            innerHTML: '',
            innerText: '',
            textContent: '',
            value: '',
            disabled: false,
            hidden: false,
            dataset: {},
            style: {},
            options: [],
            focused: false,
            focus() { this.focused = true; },
            getAttribute() { return ''; },
            setAttribute() {},
            classList: {
                _set: new Set(),
                add(...cls) { cls.forEach(c => this._set.add(c)); },
                remove(...cls) { cls.forEach(c => this._set.delete(c)); },
                toggle(c, force) {
                    if (force === undefined) {
                        if (this._set.has(c)) this._set.delete(c);
                        else this._set.add(c);
                    } else if (force) this._set.add(c);
                    else this._set.delete(c);
                },
                contains(c) { return this._set.has(c); }
            },
            appendChild(child) {
                this.innerHTML += child.innerHTML || '';
                return child;
            },
            querySelector: () => null,
            querySelectorAll: () => []
        };
        if (id) domEls.set(id, el);
        return el;
    };

    const context = {
        console,
        Math,
        Date,
        Number,
        String,
        Boolean,
        Array,
        Object,
        Map,
        Set,
        JSON,
        RegExp,
        encodeURI,
        decodeURI,
        encodeURIComponent,
        decodeURIComponent,
        setTimeout: () => 0,
        clearTimeout: () => {},
        localStorage: {
            _data: {},
            getItem(k) { return this._data[k] ?? null; },
            setItem(k, v) { this._data[k] = String(v); },
            removeItem(k) { delete this._data[k]; }
        },
        navigator: { clipboard: { writeText: async () => {} } },
        document: {
            activeElement: null,
            createElement: () => makeEl(),
            getElementById: (id) => domEls.get(id) || null,
            querySelector: () => null,
            querySelectorAll: () => []
        },
        window: { location: { reload() {} }, addEventListener() {} }
    };
    context.globalThis = context;
    vm.createContext(context);

    for (const rel of ['js/config.js', 'js/state.js', 'js/ui-core.js', 'js/ui-empresa-core.js', 'js/ui-empresa-finance.js', 'js/ui-empresa-gov-brand.js']) {
        vm.runInContext(readRepo(rel), context, { filename: rel });
    }
    context.state = vm.runInContext('state', context);
    context.ui = vm.runInContext('ui', context);

    context.state.user = { admin: false, coId: 'coA', role };
    context.state.data = {
        companies: {
            coA: {
                id: 'coA',
                name: 'Astrea Lab',
                classGroup: 'A',
                balance,
                ledger: [{ id: 'L1', delta: balance, final: balance }],
                orders: [],
                inventory: [],
                bom: [],
                cart: [],
                marketingCampaigns: campaigns,
                deliverables: {},
                auxRoleDept: ''
            }
        },
        b2bMarket: [],
        config: {}
    };
    context.state.saveLocalOnly = () => {};
    context.state.getFreeVirtualBalance = (co) => Number(co?.balance || 0);
    context.state.executeAction = async (action, payload) => {
        executedActions.push({ action, payload });
        return { ok: true, success: true };
    };
    context.auth = { logout() {} };
    context.telemetry = { log() {} };

    context.ui.notify = (msg, type) => { notifications.push({ msg, type }); return false; };
    context.ui.showModal = (title, html, actions) => {
        modals.push({ title, html, actions });
        const tierEl = makeEl('campaign-tier');
        const mktPkgs = vm.runInContext('MARKETING_PACKAGES', context);
        tierEl.value = mktPkgs[0]?.id || 'MK-SAT';
        const reasonEl = makeEl('campaign-reason');
        reasonEl.value = '';
        return true;
    };
    context.ui.closeModal = () => {};
    context.ui.render = () => {};
    context.ui.acquireActionLock = () => true;
    context.ui.pushNotification = () => {};

    return { context, domEls, notifications, executedActions, modals };
}

test('MKT-01: Paridad 1-a-1 entre MKT_PACK_REQUEST_REASONS_DEF / MKT_PACK_REJECT_REASONS_DEF y api/index.php', () => {
    const { context } = loadMktHarness();
    const reqReasons = vm.runInContext('MKT_PACK_REQUEST_REASONS_DEF', context);
    const rejReasons = vm.runInContext('MKT_PACK_REJECT_REASONS_DEF', context);
    const printOnly = vm.runInContext('MKT_PRINT_ONLY_REASON', context);

    assert.equal(Object.isFrozen(reqReasons), true);
    assert.equal(reqReasons.length, 8);
    assert.equal(reqReasons[2], printOnly);

    assert.equal(Object.isFrozen(rejReasons), true);
    assert.equal(rejReasons.length, 4);
    for (const r of rejReasons) {
        assert.equal(/brief|roi/i.test(r), false, `Motivo de rechazo no debe mencionar Brief/ROI: ${r}`);
    }

    const php = readRepo('api/index.php');
    for (const r of reqReasons) {
        assert.equal(php.includes(`'${r}'`) || (r === printOnly && php.includes('$mktPrintOnlyReason')), true, `Falta motivo en api/index.php: ${r}`);
    }
    assert.equal(php.includes(`'${printOnly}'`), true);
    for (const r of rejReasons) {
        assert.equal(php.includes(`'${r}'`), true, `Falta motivo de rechazo en api/index.php: ${r}`);
    }
});

test('MKT-02: api/index.php blinda UPDATE_MARKETING (sin DOC_5, lista blanca, MK-SAT vs Órbita., inmutabilidad y DOC_12 intacto)', () => {
    const php = readRepo('api/index.php');
    const idxMkt = php.indexOf("case 'UPDATE_MARKETING':");
    assert.notEqual(idxMkt, -1);
    const mktSlice10k = php.slice(idxMkt, idxMkt + 10000);

    assert.equal(mktSlice10k.includes('INVALID_MARKETING_REASON'), true);
    assert.equal(mktSlice10k.includes('CAMPAIGN_IMMUTABLE'), true);
    assert.equal(mktSlice10k.includes("\$pkgIdIn === 'MK-SAT' && \$reqReason === \$mktPrintOnlyReason"), true);
    assert.equal(mktSlice10k.includes("\$incomingItem['url'] = \$actDriveIn;"), true);
    assert.equal(mktSlice10k.includes('DOC_5'), false);

    const idxRej = php.indexOf("case 'REJECT_MKT_CAMPAIGN':");
    assert.notEqual(idxRej, -1);
    const rejSlice = php.slice(idxRej, idxRej + 2500);
    assert.equal(rejSlice.includes('INVALID_REJECT_REASON'), true);
});

test('MKT-03: modalRequestMktPackage omite DOC_5, usa placeholder obligatorio, oculta Órbita. en MK-SAT y valida al confirmar', async () => {
    const { context, domEls, notifications, executedActions, modals } = loadMktHarness({ role: 'MARKETING' });
    context.ui.modalRequestMktPackage('MK-SAT');

    assert.equal(modals.length, 1);
    const modalHtml = modals[0].html;
    assert.equal(modalHtml.includes('DOC_5_BRIEF_MKT'), false);
    assert.equal(modalHtml.includes('campaign-drive-url'), false);
    assert.equal(modalHtml.includes('<option value="" disabled selected>— Elige el motivo principal —</option>'), true);

    const printOnly = vm.runInContext('MKT_PRINT_ONLY_REASON', context);
    assert.equal(modalHtml.includes(`value="${printOnly}" hidden disabled`), true);

    // Intentar enviar sin elegir motivo
    await context.ui.confirmRequestMktPackage('MK-SAT');
    assert.equal(executedActions.length, 0);
    assert.equal(notifications.some(n => n.msg.includes('Elige el motivo principal')), true);

    // Elegir motivo válido y enviar
    const reqReasons = vm.runInContext('MKT_PACK_REQUEST_REASONS_DEF', context);
    domEls.get('campaign-reason').value = reqReasons[0];
    context.ui.confirmAction = (_t, _m, cb) => cb();
    await context.ui.confirmRequestMktPackage('MK-SAT');
    assert.equal(executedActions.length, 1);
    assert.equal(executedActions[0].action, 'UPDATE_MARKETING');
    assert.equal(executedActions[0].payload.requestReason, reqReasons[0]);
    assert.equal(executedActions[0].payload.campaign.driveUrl, '');
});

test('MKT-04: viewCampaigns y Finanzas muestran motivo escapado, ocultan "Sin documento Drive adjunto" y conservan Drive legacy', () => {
    const campaigns = [
        {
            id: 'MKT-NEW-1',
            packageId: 'MK-HYB',
            packageName: 'Despegue Híbrido',
            packageTier: 'Mixto Básico',
            price: 375,
            totalActions: 4,
            executedActions: [],
            title: 'Campaña Despegue Híbrido (Mixto Básico)',
            requestReason: 'Subir puntuación en <Marca> & IGE',
            driveUrl: '',
            status: 'PENDIENTE_FINANZAS',
            date: '17/12/2026',
            timestamp: 100
        },
        {
            id: 'MKT-OLD-1',
            packageId: 'MK-TRA',
            packageName: 'Prensa Tradicional',
            packageTier: '100% Físico',
            price: 300,
            totalActions: 3,
            executedActions: [],
            title: 'Campaña Prensa Tradicional',
            driveUrl: 'https://docs.google.com/document/d/1WA1dkWqsVmuwhXf2wnCvR4xWalJGIN3pi5WRH3h4XCo/edit',
            status: 'ACTIVO',
            date: '16/12/2026',
            timestamp: 90
        }
    ];

    const mkt = loadMktHarness({ role: 'MARKETING', campaigns });
    const vpMkt = mkt.context.document.createElement('div');
    mkt.context.ui.viewCampaigns(vpMkt);
    assert.equal(vpMkt.innerHTML.includes('Subir puntuación en &lt;Marca&gt; &amp; IGE'), true);
    assert.equal(vpMkt.innerHTML.includes('Sin documento Drive adjunto'), false);
    assert.equal(vpMkt.innerHTML.includes('Ver propuesta de campaña en Docs'), true);
    assert.equal(vpMkt.innerHTML.includes('Esperando a Finanzas'), true);

    const fin = loadMktHarness({ role: 'FINANZAS', campaigns });
    const vpFin = fin.context.document.createElement('div');
    fin.context.ui.viewFinance(vpFin);
    assert.equal(vpFin.innerHTML.includes('Subir puntuación en &lt;Marca&gt; &amp; IGE'), true);
    assert.equal(vpFin.innerHTML.includes('Sin documento Drive adjunto'), false);
    assert.equal(vpFin.innerHTML.includes('VER JUSTIFICACIÓN ROI'), false);
});

test('MKT-05: Startup HQ abre directamente Campañas y Anuncios (MARKETING) y Bitácora IA (OPERACIONES_IA)', () => {
    const src = readRepo('js/ui-empresa-core.js');
    assert.equal(src.includes("action: \"ui.navigate('campaigns', { anchorId: 'mkt-campaigns-section' })\""), true);
    assert.equal(src.includes("action: \"ui.navigate('ailog')\""), true);
    assert.equal(src.includes("ui.mktSubTab='campaigns'; ui.navigate('brand')"), false);
    assert.equal(src.includes("ui.opsSubTab='ailog'; ui.navigate('cart')"), false);

    const mkt = loadMktHarness({ role: 'MARKETING' });
    mkt.context.ui.navigate('campaigns');
    assert.equal(mkt.context.ui.current, 'brand');
    assert.equal(mkt.context.ui.mktSubTab, 'campaigns');

    const ops = loadMktHarness({ role: 'OPERACIONES' });
    ops.context.ui.navigate('ailog');
    assert.equal(ops.context.ui.current, 'cart');
    assert.equal(ops.context.ui.opsSubTab, 'ailog');
});

test('MKT-06: Ausencia de UTF-8 BOM (EF BB BF) en archivos modificados', () => {
    const files = [
        'js/config.js',
        'js/ui-core.js',
        'js/ui-empresa-core.js',
        'js/ui-empresa-finance.js',
        'js/ui-empresa-gov-brand.js',
        'api/index.php',
        'index.html',
        'sw.js',
        '.htaccess',
        'tests/unit/mkt-package-reasons.test.mjs'
    ];
    for (const rel of files) {
        const buf = fs.readFileSync(path.join(ROOT, rel));
        const hasBom = buf.length >= 3 && buf[0] === 0xEF && buf[1] === 0xBB && buf[2] === 0xBF;
        assert.equal(hasBom, false, `Archivo con UTF-8 BOM prohibido: ${rel}`);
    }
});
