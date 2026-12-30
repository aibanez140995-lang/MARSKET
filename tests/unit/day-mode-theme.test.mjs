// tests/unit/day-mode-theme.test.mjs
// Pruebas del Modo Día (Propuesta A · Laboratorio NASA), zonas inmunes, gráficas SVG, PWA y deploy (v2.1.89).

import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { createMarsketContext, ROOT_DIR } from '../helpers/marsket-vm.mjs';

const read = (rel) => fs.readFileSync(path.join(ROOT_DIR, rel), 'utf8');

test('index.html precarga marsket_theme, carga css/theme-day.css tras </style> y protege credenciales PDF', () => {
    const configJs = read('js/config.js');
    const verMatch = configJs.match(/const\s+APP_VERSION\s*=\s*["']([^"']+)["']/);
    assert.ok(verMatch, 'No se pudo leer APP_VERSION en js/config.js');
    const version = verMatch[1];

    const html = read('index.html');
    assert.ok(html.includes("localStorage.getItem('marsket_theme') === 'day'"), 'Falta precarga Zero-Shift de marsket_theme en <head>');
    const styleCloseIdx = html.indexOf('</style>');
    const themeLinkIdx = html.indexOf(`href="css/theme-day.css?v=${version}"`);
    assert.ok(styleCloseIdx > 0, 'Falta cierre </style> en index.html');
    assert.ok(themeLinkIdx > styleCloseIdx, 'css/theme-day.css debe cargarse DESPUÉS de </style> para dominar la cascada');
    assert.ok(html.includes('id="credentials-print-area" data-preserve-theme="true"'), 'credentials-print-area debe llevar data-preserve-theme="true"');
    assert.ok(html.includes('id="hud-btn-theme"'), 'Falta botón #hud-btn-theme en index.html');
});

test('css/theme-day.css está registrado en sw.js y deploy-cdmon.mjs, encapsulado en @media screen y sin fugas', () => {
    const swJs = read('sw.js');
    const deployJs = read('tools/deploy-cdmon.mjs');
    const themeCss = read('css/theme-day.css');

    assert.ok(swJs.includes("'./css/theme-day.css?v="), 'sw.js debe cachear css/theme-day.css');
    assert.ok(deployJs.includes("'css/theme-day.css'"), 'tools/deploy-cdmon.mjs debe subir css/theme-day.css');

    const idxHtmlPos = deployJs.indexOf("'index.html'");
    const swJsPos = deployJs.indexOf("'sw.js'");
    const themePos = deployJs.indexOf("'css/theme-day.css'");
    assert.ok(themePos > 0 && themePos < idxHtmlPos && idxHtmlPos < swJsPos, 'css/theme-day.css debe subirse antes de index.html y sw.js');

    assert.ok(themeCss.includes('@media screen'), 'css/theme-day.css debe encapsularse en @media screen');
    assert.ok(themeCss.includes('html[data-theme="day"][data-focus-mode="calm"] .text-slate-400'), 'Debe proteger .text-slate-400 cuando coinciden Día y Calma');
    assert.ok(themeCss.includes('color-scheme: light;'), 'Debe activar color-scheme: light en Modo Día');
    assert.ok(themeCss.includes('--mars-chart-cyan:'), 'Debe definir variables --mars-chart-*');
});

test('Ciclo completo de tema en VM: toggle, persistencia, meta theme-color, HUD compacto y popover sin emojis', () => {
    const ctx = createMarsketContext();
    const attrs = new Map();
    const store = new Map();
    const elements = new Map();

    const makeEl = (id) => ({
        id,
        innerHTML: '',
        innerText: '',
        title: '',
        className: '',
        dataset: {},
        attrs: {},
        setAttribute(k, v) { this.attrs[k] = v; },
        getAttribute(k) { return this.attrs[k]; },
        removeAttribute(k) { delete this.attrs[k]; },
        classList: {
            _set: new Set(),
            add(...cls) { cls.forEach(c => this._set.add(c)); },
            remove(...cls) { cls.forEach(c => this._set.delete(c)); },
            toggle(c, force) {
                if (force === undefined) {
                    if (this._set.has(c)) { this._set.delete(c); return false; }
                    this._set.add(c); return true;
                }
                if (force) this._set.add(c); else this._set.delete(c);
                return force;
            },
            contains(c) { return this._set.has(c); }
        }
    });

    for (const id of ['hud-btn-theme', 'login-btn-theme', 'hud-btn-calm', 'login-btn-calm', 'hud-btn-zoom', 'hud-student-gear-popover', 'hud-gear-offline-dot']) {
        elements.set(id, makeEl(id));
    }
    const metaTheme = makeEl('meta-theme-color');

    ctx.localStorage = {
        getItem: (k) => (store.has(k) ? store.get(k) : null),
        setItem: (k, v) => { store.set(k, String(v)); },
        removeItem: (k) => { store.delete(k); },
        clear: () => { store.clear(); },
        get length() { return store.size; },
        key: (i) => Array.from(store.keys())[i] ?? null
    };
    ctx.window.localStorage = ctx.localStorage;
    ctx.document.documentElement = {
        setAttribute: (k, v) => attrs.set(k, v),
        getAttribute: (k) => (attrs.has(k) ? attrs.get(k) : null),
        removeAttribute: (k) => attrs.delete(k)
    };
    ctx.document.getElementById = (id) => elements.get(id) || null;
    ctx.document.querySelector = (sel) => (sel === 'meta[name="theme-color"]' ? metaTheme : null);

    // 1. Por defecto: Modo Noche
    ctx.ui.initThemeMode();
    assert.equal(ctx.ui.isDayMode(), false);
    assert.equal(metaTheme.getAttribute('content'), '#05070f');

    // 2. Activar Modo Día
    ctx.ui.toggleThemeMode();
    assert.equal(ctx.ui.isDayMode(), true);
    assert.equal(attrs.get('data-theme'), 'day');
    assert.equal(store.get('marsket_theme'), 'day');
    assert.equal(metaTheme.getAttribute('content'), '#f1f5f9');

    // 3. setupNavigationHistory respeta el Modo Día
    ctx.ui.setupNavigationHistory();
    assert.equal(metaTheme.getAttribute('content'), '#f1f5f9');

    // 4. HUD compacto: admin y student ocultan #hud-btn-theme; VIP e invitado Bolsa lo muestran
    ctx.state.user = { admin: true, role: 'COORD_FYQ', isVip: false, isStockGuest: false };
    ctx.ui.updateThemeButtonUI('day');
    assert.ok(elements.get('hud-btn-theme').className.includes('hidden'), 'admin debe ocultar #hud-btn-theme');

    ctx.state.user = { admin: false, coId: 'co1', role: 'CEO', isVip: false, isStockGuest: false };
    ctx.ui.updateThemeButtonUI('day');
    assert.ok(elements.get('hud-btn-theme').className.includes('hidden'), 'student debe ocultar #hud-btn-theme');

    // Popover muestra DÍA y no contiene emojis Unicode
    const emojiRe = /[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/u;
    ctx.ui.syncStudentGearPopover();
    const popHtml = elements.get('hud-student-gear-popover').innerHTML;
    assert.ok(popHtml.includes('id="gear-btn-toggle-theme"'), 'Popover debe incluir #gear-btn-toggle-theme');
    assert.ok(popHtml.includes('>DÍA<'), 'Popover debe mostrar estado DÍA');
    assert.equal(emojiRe.test(popHtml), false, 'Popover no debe contener emojis Unicode');

    ctx.state.user = { admin: false, isVip: true, isStockGuest: false };
    ctx.ui.updateThemeButtonUI('day');
    assert.ok(!elements.get('hud-btn-theme').className.includes('hidden'), 'VIP debe mostrar #hud-btn-theme');

    // 5. Volver a Modo Noche
    ctx.ui.applyThemeMode('night');
    assert.equal(ctx.ui.isDayMode(), false);
    assert.equal(attrs.has('data-theme'), false);
    assert.equal(metaTheme.getAttribute('content'), '#05070f');
});

test('Preservación de marsket_theme en logout/epoch, zonas inmunes y variables CSS en gráficas SVG', () => {
    const authJs = read('js/auth.js');
    const stateJs = read('js/state.js');
    const orbitaJs = read('js/ui-orbita.js');
    const printJs = read('js/ui-print-newspaper.js');
    const uiCoreJs = read('js/ui-core.js');
    const stockJs = read('js/ui-stock-market.js');
    const gamJs = read('js/gamification.js');

    assert.ok(authJs.includes("localStorage.getItem('marsket_theme')") && authJs.includes("localStorage.setItem('marsket_theme', savedTheme)"), 'auth.logout() debe preservar marsket_theme');
    assert.ok(stateJs.includes("localStorage.getItem('marsket_theme')") && stateJs.includes("localStorage.setItem('marsket_theme', savedTheme)"), 'state.js epoch reset debe preservar marsket_theme');

    assert.ok(orbitaJs.includes("wrap.setAttribute('data-preserve-theme', 'true')"), 'Lector de Órbita debe llevar data-preserve-theme');
    assert.ok(orbitaJs.includes("wrapper.setAttribute('data-preserve-theme', 'true')"), 'Portada de Órbita debe llevar data-preserve-theme');
    assert.ok(orbitaJs.includes('<article data-preserve-theme="true"'), 'Vista previa editor de Órbita debe llevar data-preserve-theme');

    const printPreserveMatches = printJs.match(/data-print-scale-outer data-preserve-theme="true"/g) || [];
    assert.equal(printPreserveMatches.length, 2, 'Los 2 lienzos A3/A4 de ui-print-newspaper.js deben llevar data-preserve-theme="true"');
    assert.ok(uiCoreJs.includes('id="company-card-stage" data-preserve-theme="true"'), 'company-card-stage debe llevar data-preserve-theme="true"');

    assert.ok(stockJs.includes('var(--mars-chart-up, #34d399)') && stockJs.includes('var(--mars-chart-muted, #94a3b8)'), 'renderStockHistorySvg debe usar variables --mars-chart-*');
    assert.ok(gamJs.includes('var(--mars-chart-cyan, #00f0ff)') && gamJs.includes('var(--mars-chart-amber, #fbbf24)'), 'renderBrentSparklineSvg debe usar variables --mars-chart-*');

    // Regresiones del Tribunal Goldfish Final (v2.1.89)
    const mgmtJs = read('js/ui-docente-management.js');
    const empCoreJs = read('js/ui-empresa-core.js');
    const themeCss = read('css/theme-day.css');
    const credPreserveMatches = mgmtJs.match(/data-preserve-theme="true" class="credential-card-pair/g) || [];
    assert.equal(credPreserveMatches.length, 2, 'Las 2 vistas previas de credenciales deben llevar data-preserve-theme="true"');
    assert.ok(empCoreJs.includes('var(--mars-inline-inner-bg, rgba(0, 0, 0, 0.7))'), 'innerBoxStyle del contrato firmado debe usar --mars-inline-inner-bg');
    assert.ok(themeCss.includes('--mars-inline-inner-bg: #f1f5f9;'), 'theme-day.css debe definir --mars-inline-inner-bg');
    for (const token of ['.text-amber-100', '.text-cyan-100', '.text-red-100', '.mars-checkbox-label', 'bg-\\[#07090E\\]']) {
        assert.ok(themeCss.includes(token.replace(/\\/g, '')), `theme-day.css debe cubrir ${token}`);
    }

    // Regresiones Sub-bloque A v2.1.91: toasts safe-area, opacidad /xx y corner brackets
    const html = read('index.html');
    assert.ok(html.includes('#hud-toast-container') && html.includes('env(safe-area-inset-bottom'), 'index.html debe posicionar #hud-toast-container respetando env(safe-area-inset-bottom)');
    assert.equal(html.includes('id="hud-toast-container" role="status" aria-live="polite" class="fixed top-3'), false, '#hud-toast-container no debe llevar top-3 fijo en móvil');
    for (const prefix of ['[class*="text-amber-200/"]', '[class*="text-mars-yellow/"]', '[class*="text-mars-cyan/"]', '[class*="text-red-300/"]', '[class*="text-emerald-400/"]']) {
        assert.ok(themeCss.includes(prefix), `theme-day.css debe cubrir prefijo de opacidad ${prefix}`);
    }
    assert.ok(themeCss.includes('::before {\n        display: none !important;') || themeCss.includes('::before {\r\n        display: none !important;'), 'theme-day.css debe ocultar esquinas decorativas ::before de .terminal-border');
    assert.ok(themeCss.includes('::after {\n        display: none !important;') || themeCss.includes('::after {\r\n        display: none !important;'), 'theme-day.css debe ocultar esquinas decorativas ::after de .terminal-border');
});
