import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import path from 'node:path';

const ROOT = path.resolve(import.meta.dirname, '..', '..');

function buildDocenteBrandContext({ role = 'COORD_GENERAL', admin = true } = {}) {
    const domEls = new Map();
    const makeEl = (id = '') => {
        const el = {
            id,
            innerHTML: '',
            innerText: '',
            textContent: '',
            value: '',
            dataset: {},
            style: {},
            classList: {
                _set: new Set(),
                add(...cls) { cls.forEach(c => this._set.add(c)); },
                remove(...cls) { cls.forEach(c => this._set.delete(c)); },
                toggle(c, force) {
                    if (force === undefined) {
                        if (this._set.has(c)) this._set.delete(c); else this._set.add(c);
                    } else if (force) this._set.add(c); else this._set.delete(c);
                },
                contains(c) { return this._set.has(c); }
            },
            appendChild(c) { this.innerHTML += c.innerHTML || ''; return c; },
            querySelectorAll() { return []; },
            querySelector() { return null; }
        };
        if (id) domEls.set(id, el);
        return el;
    };

    const rubricOverlay = makeEl('rubric-grader-overlay');
    rubricOverlay.classList.add('hidden');

    const ctx = {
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
        URL,
        encodeURI,
        encodeURIComponent,
        decodeURIComponent,
        setTimeout: () => 0,
        clearTimeout: () => {},
        localStorage: { getItem: () => null, setItem: () => {}, removeItem: () => {} },
        sessionStorage: { getItem: () => null, setItem: () => {}, removeItem: () => {} },
        window: { location: { origin: 'https://marsket.local' } },
        document: {
            getElementById: (id) => domEls.get(id) || null,
            createElement: () => makeEl(),
            querySelectorAll: () => [],
            querySelector: () => null,
            addEventListener: () => {}
        },
        auth: { logout: () => {} },
        telemetry: { log: () => {} }
    };

    vm.createContext(ctx);
    for (const f of ['js/config.js', 'js/state.js', 'js/gamification.js', 'js/ui-core.js', 'js/ui-docente-management.js', 'js/ui-docente-eval.js']) {
        vm.runInContext(fs.readFileSync(path.join(ROOT, f), 'utf8'), ctx, { filename: f });
    }
    const exported = vm.runInContext('({ ui, state, gamification })', ctx);
    ctx.ui = exported.ui;
    ctx.state = exported.state;
    ctx.gamification = exported.gamification;

    ctx.state.user = { admin, role, coId: admin ? null : 'CO_A1' };
    ctx.state.data = {
        config: { phase: 'I', featureFlags: { brent: 'all', league: 'all', cards: 'all', medals: 'all' } },
        companies: {
            CO_A1: {
                id: 'CO_A1',
                name: 'ASTRA-1',
                classGroup: 'A',
                logo: '/api/media/existing1234567890.png',
                slogan: 'Rumbo a Marte',
                deliverables: {},
                grades: { LYE: { scores: {} }, FYQ: { scores: {} } }
            }
        }
    };

    ctx._sentActions = [];
    ctx.state.executeAction = async (action, payload) => {
        ctx._sentActions.push({ action, payload });
        return { ok: true };
    };
    ctx.ui.showModal = (title, body, actions) => { ctx._lastModal = { title, body, actions }; };
    ctx.ui.closeModal = () => { ctx._closedModal = true; };
    ctx.ui.notify = (msg, type) => { ctx._lastNotify = { msg, type }; };
    ctx.ui.render = () => {};
    ctx.ui.pushLayer = () => {};

    return { ctx, domEls, makeEl, rubricOverlay };
}

test('modalEditStartupLogo incluye #startupslogan-input y permite guardar solo eslogan sin borrar logo', async () => {
    const { ctx, makeEl } = buildDocenteBrandContext({ role: 'COORD_GENERAL', admin: true });
    ctx.ui.modalEditStartupLogo('CO_A1');

    assert.ok(ctx._lastModal.title.includes('Logo y Eslogan'), 'Título debe indicar Logo y Eslogan');
    assert.ok(ctx._lastModal.body.includes('id="startupslogan-input"'), 'Debe incluir input de eslogan');
    assert.ok(ctx._lastModal.body.includes('Rumbo a Marte'), 'Debe pre-cargar el eslogan actual');

    // Simular edición solo de eslogan manteniendo logo existente
    const urlInp = makeEl('startuplogo-url');
    urlInp.value = '/api/media/existing1234567890.png';
    const dataInp = makeEl('startuplogo-data');
    dataInp.value = '';
    const sloganInp = makeEl('startupslogan-input');
    sloganInp.value = 'Nuevo eslogan oficial';

    await ctx.ui.saveStartupLogo('CO_A1');
    assert.equal(ctx._sentActions.length, 1);
    assert.equal(ctx._sentActions[0].action, 'SET_COMPANY_LOGO');
    assert.equal(ctx._sentActions[0].payload.slogan, 'Nuevo eslogan oficial');
    assert.equal(ctx._sentActions[0].payload.logoUrl, undefined, 'No debe reenviar ni borrar logoUrl si no cambió');
});

test('LYE puede abrir modalEditStartupLogo pero FYQ y alumnos quedan bloqueados', () => {
    const lye = buildDocenteBrandContext({ role: 'LYE', admin: true });
    lye.ctx.ui.modalEditStartupLogo('CO_A1');
    assert.ok(lye.ctx._lastModal && lye.ctx._lastModal.body.includes('startupslogan-input'), 'LYE debe poder abrir el modal');
    assert.equal(lye.ctx._lastNotify, undefined, 'LYE no debe recibir toast de acceso denegado');

    const fyq = buildDocenteBrandContext({ role: 'FYQ', admin: true });
    fyq.ctx.ui.modalEditStartupLogo('CO_A1');
    assert.equal(fyq.ctx._lastModal, undefined, 'FYQ no debe poder abrir el modal');
    assert.equal(fyq.ctx._lastNotify.type, 'error');

    const stu = buildDocenteBrandContext({ role: 'MARKETING', admin: false });
    stu.ctx.ui.modalEditStartupLogo('CO_A1');
    assert.equal(stu.ctx._lastModal, undefined, 'Alumno no debe poder abrir el modal');
});

test('Visor Split-Screen muestra botón 🖼️ Logo y Eslogan solo en LYE c1/c2 (1A/1B Marca)', () => {
    const lye = buildDocenteBrandContext({ role: 'LYE', admin: true });
    lye.ctx.ui.openRubricGrader('CO_A1', 'LYE', 'c1');
    assert.ok(lye.rubricOverlay.innerHTML.includes('modalEditStartupLogo'), 'LYE c1 debe mostrar botón Logo y Eslogan');

    lye.ctx.ui.openRubricGrader('CO_A1', 'LYE', 'c2');
    assert.ok(lye.rubricOverlay.innerHTML.includes('modalEditStartupLogo'), 'LYE c2 debe mostrar botón Logo y Eslogan');

    lye.ctx.ui.openRubricGrader('CO_A1', 'LYE', 'c3');
    assert.ok(!lye.rubricOverlay.innerHTML.includes('modalEditStartupLogo'), 'LYE c3 no debe mostrar botón Logo y Eslogan');

    const fyq = buildDocenteBrandContext({ role: 'FYQ', admin: true });
    fyq.ctx.ui.openRubricGrader('CO_A1', 'FYQ', 'c1');
    assert.ok(!fyq.rubricOverlay.innerHTML.includes('modalEditStartupLogo'), 'FYQ c1 no debe mostrar botón Logo y Eslogan');
});

test('api/index.php SET_COMPANY_LOGO autoriza COORD y LYE y soporta slogan independiente', () => {
    const php = fs.readFileSync(path.join(ROOT, 'api/index.php'), 'utf8');
    const idx = php.indexOf("case 'SET_COMPANY_LOGO':");
    const block = php.slice(idx, idx + 4500);
    assert.ok(block.includes("!empty(\$isTeacherAdmin)"), 'Servidor debe usar $isTeacherAdmin para LYE');
    assert.ok(block.includes("=== 'LYE'"), 'Servidor debe autorizar LYE');
    assert.ok(block.includes("array_key_exists('slogan', \$inner)"), 'Servidor debe soportar slogan');
    assert.ok(block.includes("\$co['slogan'] = \$sloganVal"), 'Servidor debe persistir slogan');
});
