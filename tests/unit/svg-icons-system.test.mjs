// tests/unit/svg-icons-system.test.mjs
// Verificación del catálogo SVG central (js/icons.js) y migración de HUD y Login (v2.1.86).

import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { createMarsketContext, ROOT_DIR } from '../helpers/marsket-vm.mjs';

test('MARSKET_ICONS y marsIcon están disponibles y devuelven SVG limpio y seguro', () => {
    const ctx = createMarsketContext();
    assert.equal(typeof ctx.marsIcon, 'function', 'marsIcon debe estar definida en el contexto global');
    assert.equal(typeof ctx.MARSKET_ICONS, 'object', 'MARSKET_ICONS debe existir');

    const keys = Object.keys(ctx.MARSKET_ICONS);
    assert.ok(keys.length >= 45, `Se esperan al menos 45 iconos, hay ${keys.length}`);

    for (const key of keys) {
        const svg = ctx.marsIcon(key, 'w-4 h-4');
        assert.ok(svg.startsWith('<svg '), `El icono "${key}" debe empezar por <svg`);
        assert.ok(svg.includes('viewBox="0 0 24 24"'), `El icono "${key}" debe tener viewBox 24x24`);
        assert.ok(svg.includes('stroke="currentColor"'), `El icono "${key}" debe usar stroke="currentColor"`);
        assert.ok(svg.includes('aria-hidden="true"'), `El icono "${key}" debe incluir aria-hidden="true"`);
        assert.ok(svg.endsWith('</svg>'), `El icono "${key}" debe cerrar con </svg>`);
    }

    // Seguridad: claves inexistentes o de prototipo
    assert.equal(ctx.marsIcon('no-existe'), '');
    assert.equal(ctx.marsIcon('toString'), '');
    assert.equal(ctx.marsIcon('__proto__'), '');
    assert.equal(ctx.marsIcon('constructor'), '');
    assert.equal(ctx.marsIcon(null), '');

    // Seguridad: sanitización de cls (no rompe comillas ni inyecta atributos HTML)
    const sanitized = ctx.marsIcon('moon', 'w-5 h-5" onclick="alert(1)');
    assert.ok(!sanitized.includes('onclick='), 'No debe inyectar atributos HTML vía cls');
    assert.ok(!sanitized.includes('""'), 'No debe haber comillas dobles rotas en class');
    const classMatch = sanitized.match(/class="([^"]*)"/);
    assert.ok(classMatch && !classMatch[1].includes('='), 'El atributo class debe quedar estrictamente contenido');
});

test('js/icons.js solo usa clases Tailwind compiladas y está registrado en infraestructura', () => {
    const tailwindCss = fs.readFileSync(path.join(ROOT_DIR, 'css/tailwind.css'), 'utf8');
    const iconsJs = fs.readFileSync(path.join(ROOT_DIR, 'js/icons.js'), 'utf8');

    // Comprobar clases base emitidas por marsIcon con límite exacto de selector
    for (const cls of ['inline-block', 'shrink-0', 'w-4', 'h-4']) {
        const re = new RegExp(`\\.${cls}(?=[{,:\\s])`);
        assert.ok(re.test(tailwindCss), `La clase Tailwind .${cls} debe existir en css/tailwind.css`);
    }

    // Comprobar que no se usan clases ausentes conocidas en css/tailwind.css
    for (const forbidden of ['w-3.5', 'h-3.5', 'align-text-bottom', 'stroke-current']) {
        assert.equal(iconsJs.includes(forbidden), false, `js/icons.js no debe usar la clase no compilada ${forbidden}`);
    }

    // Presencia en los 4 archivos de infraestructura
    for (const rel of ['index.html', 'sw.js', 'tools/deploy-cdmon.mjs', 'tools/audit-integrity.mjs']) {
        const content = fs.readFileSync(path.join(ROOT_DIR, rel), 'utf8');
        assert.ok(content.includes('js/icons.js'), `${rel} debe referenciar js/icons.js`);
    }

    // Orden en index.html: js/icons.js antes de js/config.js
    const html = fs.readFileSync(path.join(ROOT_DIR, 'index.html'), 'utf8');
    assert.ok(
        html.indexOf('js/icons.js') < html.indexOf('js/config.js'),
        'index.html debe cargar js/icons.js antes de js/config.js'
    );
});

test('updateCalmButtonUI, updateZoomButtonUI y syncStudentGearPopover renderizan SVG sin emojis en sus botones', () => {
    const ctx = createMarsketContext();
    const elements = new Map();
    const makeEl = (id) => {
        const el = {
            id,
            innerHTML: '',
            innerText: '',
            title: '',
            className: '',
            classList: {
                _set: new Set(),
                add(...c) { c.forEach((x) => this._set.add(x)); },
                remove(...c) { c.forEach((x) => this._set.delete(x)); },
                toggle(x, force) {
                    if (force === true) { this._set.add(x); return true; }
                    if (force === false) { this._set.delete(x); return false; }
                    if (this._set.has(x)) { this._set.delete(x); return false; }
                    this._set.add(x); return true;
                },
                contains(x) { return this._set.has(x); }
            },
            setAttribute() {},
            removeAttribute() {}
        };
        elements.set(id, el);
        return el;
    };

    const origGet = ctx.document.getElementById;
    ctx.document.getElementById = (id) => elements.get(id) || makeEl(id);

    ctx.state.user = { admin: false, coId: 'co1', role: 'CEO', isVip: false, isStockGuest: false };
    ctx.state.isCloudOnline = true;
    ctx.state.isSyncing = false;
    ctx.state._hasUnsyncedChanges = false;
    ctx.state.data = { companies: { co1: { name: 'Alpha' } } };

    ctx.ui.updateCalmButtonUI('calm');
    const calmBtn = elements.get('hud-btn-calm');
    const loginCalmBtn = elements.get('login-btn-calm');
    assert.ok(calmBtn.innerHTML.includes('<svg '), 'hud-btn-calm debe renderizar SVG');
    assert.ok(loginCalmBtn.innerHTML.includes('<svg '), 'login-btn-calm debe renderizar SVG');
    assert.equal(calmBtn.innerHTML.includes('🌙'), false, 'hud-btn-calm no debe contener emoji');
    assert.equal(loginCalmBtn.innerHTML.includes('🌙'), false, 'login-btn-calm no debe contener emoji');

    ctx.ui.updateZoomButtonUI('large');
    const loginZoomBtn = elements.get('login-btn-zoom');
    assert.ok(loginZoomBtn.innerHTML.includes('<svg '), 'login-btn-zoom debe renderizar SVG');
    assert.ok(loginZoomBtn.innerHTML.includes('110%'), 'login-btn-zoom debe mostrar 110%');
    assert.equal(loginZoomBtn.innerHTML.includes('🔠'), false, 'login-btn-zoom no debe contener emoji');

    ctx.ui.syncStudentGearPopover();
    const gearPop = elements.get('hud-student-gear-popover');
    assert.ok(gearPop.innerHTML.includes('<svg '), 'syncStudentGearPopover debe renderizar iconos SVG');
    const emojiRe = /[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/u;
    assert.equal(emojiRe.test(gearPop.innerHTML), false, 'syncStudentGearPopover no debe contener emojis');

    // Regresión Goldfish #4: en modo docente (admin), updateCalmButtonUI y updateZoomButtonUI
    // deben mantener ocultos los botones heredados del HUD compacto (viven dentro del engranaje)
    ctx.state.user = { admin: true, role: 'COORD_FYQ', isVip: false, isStockGuest: false };
    ctx.ui.updateCalmButtonUI('calm');
    ctx.ui.updateZoomButtonUI('xlarge');
    assert.ok(elements.get('hud-btn-calm').className.includes('hidden'), 'admin debe mantener hud-btn-calm en hidden');
    assert.ok(elements.get('hud-btn-zoom').className.includes('hidden'), 'admin debe mantener hud-btn-zoom en hidden');

    // En VIP o invitado de Bolsa sí se muestran
    ctx.state.user = { admin: false, role: 'VIP', isVip: true, isStockGuest: false };
    ctx.ui.updateCalmButtonUI('standard');
    ctx.ui.updateZoomButtonUI('constructor'); // clave de prototipo -> fallback seguro 100%
    assert.ok(!elements.get('hud-btn-calm').className.includes('hidden'), 'VIP debe mostrar hud-btn-calm');
    assert.ok(!elements.get('hud-btn-zoom').className.includes('hidden'), 'VIP debe mostrar hud-btn-zoom');
    assert.equal(elements.get('hud-zoom-label').innerText, '100%', 'zoom inválido/prototipo debe caer en 100%');

    ctx.document.getElementById = origGet;
});
