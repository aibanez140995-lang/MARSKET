import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';

const ROOT = process.cwd();
const read = (rel) => fs.readFileSync(path.join(ROOT, rel), 'utf8');

const UI_FILES = [
    'index.html',
    'js/auth.js',
    'js/ui-core.js',
    'js/ui-empresa-core.js',
    'js/ui-empresa-market.js',
    'js/ui-empresa-tech.js',
    'js/ui-empresa-finance.js',
    'js/ui-empresa-ops.js',
    'js/ui-empresa-gov-brand.js',
    'js/ui-stock-market.js',
    'js/ui-docente-core.js',
    'js/ui-docente-eval.js',
    'js/ui-docente-management.js',
    'js/ui-docente-contest.js',
    'js/ui-orbita.js',
    'js/ui-print-newspaper.js'
];

test('DT-5 index.html: skip-link, HUD aria-labels, footer logo keyboard role and Tailwind compiled', () => {
    const html = read('index.html');
    assert.match(html, /href="#viewport"[^>]*sr-only focus:not-sr-only/);
    assert.match(html, /\[role="button"\]:not\(\.hidden\):not\(\.justify-start\):not\(\.items-start\):not\(img\):not\(tr\):not\(#company-card-stage\)/);
    const uiCore = read('js/ui-core.js');
    assert.match(uiCore, /id="company-card-front" class="w-full/);
    assert.match(uiCore, /id="company-card-back" class="w-full/);
    for (const id of ['hud-btn-ia', 'hud-btn-gear', 'hud-btn-calm', 'hud-btn-theme', 'hud-btn-zoom', 'hud-btn-mobile-more', 'hud-btn-vip-exit']) {
        const re = new RegExp(`id="${id}"[^>]*aria-label=`);
        assert.match(html, re, `${id} must have aria-label`);
    }
    assert.match(html, /alt="Logo Institucional MARS-KET 2\.0"[\s\S]{0,180}role="button" tabindex="0" aria-label="Volver arriba"/);

    const tw = read('css/tailwind.css');
    assert.ok(tw.includes('.sr-only'), 'sr-only must be compiled');
    assert.ok(tw.includes('not-sr-only'), 'focus:not-sr-only must be compiled');
});

test('DT-5 Login semantics & live PIN status in ui-empresa-core.js and auth.js', () => {
    const emp = read('js/ui-empresa-core.js');
    const auth = read('js/auth.js');
    assert.equal((emp.match(/<main id="login-box"/g) || []).length, 2, 'Step 1 and Step 2 must use <main id="login-box">');
    assert.equal((emp.match(/<h1 id="login-title"/g) || []).length, 2, 'Step 1 and Step 2 must use <h1 id="login-title">');
    assert.match(emp, /id="marsket-logo"[\s\S]{0,220}role="button" tabindex="0"/);
    assert.match(emp, /id="marsket-logo-step2"[\s\S]{0,220}role="button" tabindex="0"/);
    assert.match(emp, /id="login-pin-status" class="sr-only" aria-live="polite"/);
    assert.match(auth, /getElementById\('login-pin-status'\)/);
});

test('DT-5 Coord sidebar removes duplicate tab-badge-inbox, adds collapsed aria-label and Stock Market uses role="tab"', () => {
    const docCore = read('js/ui-docente-core.js');
    assert.match(docCore, /isMobileDrawer \? `<span data-tab-badge="inbox" class="hidden"><\/span>` : `<span id="tab-badge-inbox" class="hidden"><\/span>`/);
    assert.match(docCore, /aria-current="\$\{isActive \? 'page' : 'false'\}" aria-label="\$\{this\.escapeAttr\(it\.label\)\}"/);
    assert.match(docCore, /buildNavTree\(false, true\)/);
    assert.match(docCore, /buildNavTree\(isCollapsed, false\)/);

    const stock = read('js/ui-stock-market.js');
    assert.match(stock, /role="tablist" aria-label="Clasificaciones de la Bolsa"/);
    assert.match(stock, /role="tab" aria-selected="\$\{subTab === 'market'\}"/);
    assert.match(stock, /role="tab" aria-selected="\$\{subTab === 'portfolio'\}"/);
    assert.match(stock, /role="tab" aria-selected="\$\{subTab === 'ranking'\}"/);
});

test('DT-5 static scan: 0 unlabeled form controls, 0 non-interactive onclicks, 0 missing SVG aria-hidden', () => {
    let unlabeled = [];
    for (const f of UI_FILES) {
        if (f === 'index.html' || f === 'js/auth.js') continue;
        const txt = read(f);
        const labelForIds = new Set([...txt.matchAll(/<label\b[^>]*for=["']([^"']+)["']/gi)].map(m => m[1]));
        const lines = txt.split(/\r?\n/);
        lines.forEach((l, i) => {
            const matches = [...l.matchAll(/<(input|select|textarea)\b([^>]*)>/gi)];
            for (const m of matches) {
                const attrs = m[2];
                if (/type=["']hidden["']/i.test(attrs)) continue;
                if (/aria-label=|aria-labelledby=/i.test(attrs)) continue;
                const idM = attrs.match(/\bid=["']([^"']+)["']/i);
                if (idM && labelForIds.has(idM[1])) continue;
                const prev = (lines[i - 1] || '') + ' ' + l.slice(0, m.index);
                if (/<label\b[^>]*>(?![\s\S]*<\/label>)/i.test(prev)) continue;
                unlabeled.push(`${f}:${i + 1}`);
            }
        });
    }
    assert.deepEqual(unlabeled, [], `Unlabeled controls remain: ${unlabeled.join(', ')}`);

    let missingRole = [];
    for (const f of UI_FILES) {
        const lines = read(f).split(/\r?\n/);
        lines.forEach((l, i) => {
            if (/<(img|tr|div)\b[^>]*\bonclick=/i.test(l) && !/role=|tabindex=|modal-overlay|onboarding-overlay|hud-drawer-overlay|closeCoordMobileDrawer|stopPropagation/.test(l)) {
                missingRole.push(`${f}:${i + 1}`);
            }
        });
    }
    assert.deepEqual(missingRole, [], `Non-interactive onclicks remain: ${missingRole.join(', ')}`);

    const mgmt = read('js/ui-docente-management.js');
    const badSvgs = [...mgmt.matchAll(/<svg\b[^>]*>/gi)].map(m => m[0]).filter(tag => !/aria-hidden|role=/.test(tag));
    assert.deepEqual(badSvgs, [], `SVGs without aria-hidden/role: ${badSvgs.join(', ')}`);
    assert.match(mgmt, /id="drv-verif-test-doc"[^>]*aria-label=/);
    const orbita = read('js/ui-orbita.js');
    assert.match(orbita, /id="offnews-edit-img-preview"[\s\S]{0,180}alt="Vista previa de imagen"/);
});

test('DT-5 runtime keyboard handlers (role=button Enter/Space, tablist arrows, menu arrows) and error toast alert', () => {
    const docListeners = new Map();
    const toasts = [];
    const container = {
        children: toasts,
        get firstElementChild() { return toasts[0] || null; },
        appendChild: (el) => { el.parentElement = container; toasts.push(el); return el; },
        removeChild: (el) => { const idx = toasts.indexOf(el); if (idx >= 0) toasts.splice(idx, 1); }
    };
    const mkInteractive = (tag, role, handlers = {}) => {
        const attrs = new Map();
        if (role) attrs.set('role', role);
        const listeners = new Map();
        const el = {
            tagName: tag.toUpperCase(),
            offsetParent: {},
            classList: { contains: () => false },
            getAttribute: (k) => attrs.has(k) ? attrs.get(k) : null,
            setAttribute: (k, v) => attrs.set(k, String(v)),
            removeAttribute: (k) => attrs.delete(k),
            addEventListener: (ev, fn) => listeners.set(ev, fn),
            click: () => { if (handlers.onClick) handlers.onClick(); },
            focus: () => { sandbox.document.activeElement = el; },
            closest: (sel) => handlers.closest ? handlers.closest(sel) : null,
            remove: () => { if (el.parentElement) el.parentElement.removeChild(el); },
            innerHTML: '',
            className: '',
            _listeners: listeners
        };
        return el;
    };

    const sandbox = {
        console,
        document: {
            activeElement: null,
            getElementById: (id) => {
                if (id === 'hud-toast-container') return container;
                return null;
            },
            querySelector: () => null,
            querySelectorAll: () => [],
            createElement: (tag) => mkInteractive(tag, null),
            addEventListener: (ev, fn) => {
                if (!docListeners.has(ev)) docListeners.set(ev, []);
                docListeners.get(ev).push(fn);
            },
            body: { appendChild: () => {} }
        },
        window: { addEventListener: () => {}, innerWidth: 1280 },
        state: { user: { admin: false, role: 'CEO', coId: 'C1' }, pin: '', data: { companies: {}, config: {} } },
        setTimeout: () => 1,
        clearTimeout: () => {}
    };
    sandbox.globalThis = sandbox;
    vm.createContext(sandbox);
    vm.runInContext(read('js/ui-core.js'), sandbox, { filename: 'js/ui-core.js' });
    const ui = vm.runInContext('ui', sandbox);
    ui.setupKeyboardListeners();
    const keydown = docListeners.get('keydown')[0];

    // 1. role="button" div activates on Enter
    let clicked = false;
    const cardDiv = mkInteractive('div', 'button', { onClick: () => { clicked = true; } });
    sandbox.document.activeElement = cardDiv;
    let prevented = false;
    keydown({ key: 'Enter', preventDefault: () => { prevented = true; }, stopImmediatePropagation: () => {} });
    assert.equal(clicked, true);
    assert.equal(prevented, true);

    // 2. role="tablist" ArrowRight / Home / End
    const tab1 = mkInteractive('button', 'tab');
    const tab2 = mkInteractive('button', 'tab');
    const tab3 = mkInteractive('button', 'tab');
    const tablist = { querySelectorAll: () => [tab1, tab2, tab3] };
    [tab1, tab2, tab3].forEach(t => { t.closest = (sel) => sel === '[role="tablist"]' ? tablist : null; });
    sandbox.document.activeElement = tab1;
    keydown({ key: 'ArrowRight', preventDefault: () => {}, stopImmediatePropagation: () => {} });
    assert.equal(sandbox.document.activeElement, tab2);
    keydown({ key: 'End', preventDefault: () => {}, stopImmediatePropagation: () => {} });
    assert.equal(sandbox.document.activeElement, tab3);
    keydown({ key: 'Home', preventDefault: () => {}, stopImmediatePropagation: () => {} });
    assert.equal(sandbox.document.activeElement, tab1);
    keydown({ key: 'ArrowLeft', preventDefault: () => {}, stopImmediatePropagation: () => {} });
    assert.equal(sandbox.document.activeElement, tab3);

    // 2b. role="button" div activates on Space
    clicked = false;
    sandbox.document.activeElement = cardDiv;
    keydown({ key: ' ', preventDefault: () => {}, stopImmediatePropagation: () => {} });
    assert.equal(clicked, true);

    // 2c. role="menu" ArrowDown / ArrowUp
    const m1 = mkInteractive('button', 'menuitem');
    const m2 = mkInteractive('button', 'menuitem');
    const menu = { querySelectorAll: () => [m1, m2] };
    [m1, m2].forEach(m => { m.closest = (sel) => sel === '[role="menu"]' ? menu : null; });
    sandbox.document.activeElement = m1;
    keydown({ key: 'ArrowDown', preventDefault: () => {}, stopImmediatePropagation: () => {} });
    assert.equal(sandbox.document.activeElement, m2);
    keydown({ key: 'ArrowUp', preventDefault: () => {}, stopImmediatePropagation: () => {} });
    assert.equal(sandbox.document.activeElement, m1);

    // 3. Error toast gets role="alert", aria-live="assertive" and hover pause listeners
    ui.notify('Error crítico de prueba', 'error');
    assert.equal(toasts.length, 1);
    assert.equal(toasts[0].getAttribute('role'), 'alert');
    assert.equal(toasts[0].getAttribute('aria-live'), 'assertive');
    assert.ok(toasts[0]._listeners.has('mouseenter'));
    assert.ok(toasts[0]._listeners.has('mouseleave'));
});
