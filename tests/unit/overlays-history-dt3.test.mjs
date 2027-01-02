import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';

const ROOT = process.cwd();
const read = (rel) => fs.readFileSync(path.join(ROOT, rel), 'utf8');

function createClassList(initial = []) {
    const set = new Set(initial);
    return {
        add: (...cls) => cls.forEach(c => set.add(c)),
        remove: (...cls) => cls.forEach(c => set.delete(c)),
        contains: (c) => set.has(c),
        toggle: (c, force) => {
            if (force === undefined) {
                if (set.has(c)) { set.delete(c); return false; }
                set.add(c); return true;
            }
            if (force) { set.add(c); return true; }
            set.delete(c); return false;
        },
        [Symbol.iterator]: () => set.values()
    };
}

function createFakeEl(id, tag = 'div', initialClasses = []) {
    const attrs = new Map();
    const children = [];
    const el = {
        id,
        tagName: tag.toUpperCase(),
        classList: createClassList(initialClasses),
        style: {},
        dataset: {},
        innerHTML: '',
        innerText: '',
        textContent: '',
        value: '',
        checked: false,
        type: '',
        children,
        get firstElementChild() { return children[0] || null; },
        parentElement: null,
        offsetParent: {},
        getAttribute: (k) => attrs.has(k) ? attrs.get(k) : null,
        setAttribute: (k, v) => attrs.set(k, String(v)),
        removeAttribute: (k) => attrs.delete(k),
        hasAttribute: (k) => attrs.has(k),
        contains: (other) => other === el || children.includes(other),
        appendChild: (child) => { child.parentElement = el; children.push(child); return child; },
        removeChild: (child) => {
            const idx = children.indexOf(child);
            if (idx >= 0) children.splice(idx, 1);
            child.parentElement = null;
        },
        insertBefore: (child, ref) => {
            child.parentElement = el;
            const idx = children.indexOf(ref);
            if (idx >= 0) children.splice(idx, 0, child);
            else children.push(child);
            return child;
        },
        remove: () => {
            if (el.parentElement) el.parentElement.removeChild(el);
        },
        addEventListener: () => {},
        removeEventListener: () => {},
        focus: () => { el._focusedCount = (el._focusedCount || 0) + 1; if (el._ownerDoc) el._ownerDoc.activeElement = el; },
        querySelector: () => null,
        querySelectorAll: () => [],
        _focusedCount: 0,
        _ownerDoc: null
    };
    return el;
}

function loadUiCore({ innerWidth = 1280, user = null } = {}) {
    const elements = new Map();
    const listeners = { doc: new Map(), win: new Map() };
    const historyCalls = { push: [], replace: [], back: 0 };
    const sessionStore = new Map();

    const doc = {
        activeElement: null,
        title: 'MARS-KET OS',
        body: createFakeEl('body', 'body'),
        contains: (el) => Boolean(el && (elements.get(el.id) === el || el._inDoc)),
        getElementById: (id) => elements.get(id) || null,
        querySelector: (sel) => {
            if (sel === '#modal-overlay > div') return elements.get('modal-box') || null;
            return null;
        },
        querySelectorAll: () => [],
        createElement: (tag) => {
            const e = createFakeEl('', tag);
            e._ownerDoc = doc;
            e._inDoc = true;
            return e;
        },
        addEventListener: (ev, fn) => {
            if (!listeners.doc.has(ev)) listeners.doc.set(ev, []);
            listeners.doc.get(ev).push(fn);
        },
        removeEventListener: () => {},
        exitFullscreen: () => Promise.resolve()
    };

    const registerEl = (id, tag = 'div', classes = []) => {
        const el = createFakeEl(id, tag, classes);
        el._ownerDoc = doc;
        el._inDoc = true;
        elements.set(id, el);
        return el;
    };

    registerEl('app-container');
    registerEl('hud-header');
    registerEl('hud-btn-mobile-more', 'button');
    registerEl('hud-action-bar');
    registerEl('hud-student-gear-popover', 'div', ['hidden']);
    registerEl('hud-btn-gear', 'button');
    registerEl('student-nav-more-popover', 'div', ['hidden']);
    registerEl('nav-btn-student-more', 'button');
    registerEl('modal-overlay', 'div', ['hidden']);
    const modalBox = registerEl('modal-box', 'div', ['max-w-lg']);
    registerEl('modal-title', 'h3');
    const modalBody = registerEl('modal-body', 'div');
    const modalDirtyGuard = registerEl('modal-dirty-guard', 'div', ['hidden']);
    const modalActions = registerEl('modal-actions', 'div');
    modalBox.appendChild(modalBody);
    modalBox.appendChild(modalDirtyGuard);
    modalBox.appendChild(modalActions);
    registerEl('hud-drawer-overlay', 'div', ['hidden']);
    registerEl('hud-drawer-title', 'h3');
    registerEl('hud-drawer-body', 'div');
    registerEl('hud-drawer-sheet', 'div');
    registerEl('hud-drawer-handle-zone', 'div');
    registerEl('hud-drawer-header-bar', 'div');
    registerEl('onboarding-overlay', 'div', ['hidden']);
    registerEl('onboarding-title', 'h2');
    registerEl('onboarding-body', 'div');
    registerEl('rubric-grader-overlay', 'div', ['hidden']);
    registerEl('hud-offline-containment', 'div', ['hidden']);
    registerEl('hud-toast-container', 'div');
    registerEl('credentials-print-area', 'div');
    registerEl('coord-mobile-drawer', 'div');
    const triggerA = registerEl('trigger-a', 'button');
    const triggerB = registerEl('trigger-b', 'button');
    doc.activeElement = triggerA;

    const sandbox = {
        console,
        document: doc,
        window: {
            innerWidth,
            scrollY: 0,
            history: {
                state: null,
                pushState: (s, t) => { historyCalls.push.push(s); sandbox.window.history.state = s; },
                replaceState: (s, t) => { historyCalls.replace.push(s); sandbox.window.history.state = s; },
                back: () => { historyCalls.back++; }
            },
            addEventListener: (ev, fn) => {
                if (!listeners.win.has(ev)) listeners.win.set(ev, []);
                listeners.win.get(ev).push(fn);
            },
            removeEventListener: () => {}
        },
        sessionStorage: {
            getItem: (k) => sessionStore.has(k) ? sessionStore.get(k) : null,
            setItem: (k, v) => sessionStore.set(k, String(v)),
            removeItem: (k) => sessionStore.delete(k),
            clear: () => sessionStore.clear()
        },
        localStorage: {
            getItem: () => null,
            setItem: () => {},
            removeItem: () => {}
        },
        setTimeout: (fn, delay) => {
            if (delay >= 1000) return 1; // keep toast timers pending during assertions
            fn();
            return 1;
        },
        clearTimeout: () => {},
        requestAnimationFrame: (fn) => { fn(); return 1; },
        state: {
            user,
            data: { companies: {}, config: {}, b2bMarket: [] },
            pausePolling: false,
            isCloudOnline: true
        },
        APP_VERSION: 'v2.1.95'
    };
    sandbox.globalThis = sandbox;
    vm.createContext(sandbox);
    vm.runInContext(read('js/ui-core.js'), sandbox, { filename: 'js/ui-core.js' });
    const ui = vm.runInContext('ui', sandbox);
    ui.render = () => { ui._renderCalls = (ui._renderCalls || 0) + 1; };
    ui.syncStudentGearPopover = () => {};
    return { ui, sandbox, doc, elements, listeners, historyCalls, sessionStore, triggerA, triggerB };
}

test('DT-3 index.html: safe-area rubric grader, summary layout, modal/onboarding shrink-0 and dirty-guard wiring', () => {
    const html = read('index.html');
    assert.match(html, /#rubric-grader-overlay\s*\{[^}]*padding-bottom:\s*env\(safe-area-inset-bottom,\s*0px\)/s);
    assert.doesNotMatch(html, /summary:not\(\.hidden\),\s*\n\s*a:not\(\.hidden\)/);
    assert.match(html, /id="modal-overlay"[^>]*ui\.requestCloseModal\('backdrop'\)/);
    assert.match(html, /onclick="ui\.requestCloseModal\('close_btn'\)"/);
    assert.match(html, /id="modal-title"[^>]*leading-snug break-words/);
    assert.match(html, /id="modal-actions"[^>]*shrink-0/);
    assert.match(html, /id="onboarding-overlay"[\s\S]*?aria-label="Cerrar bienvenida"/);
});

test('DT-3 ui-docente-core & ui-orbita: coord-mobile-drawer id, pr-10 and reader sticky spacing', () => {
    const docCore = read('js/ui-docente-core.js');
    assert.match(docCore, /id="coord-mobile-drawer"/);
    const orbita = read('js/ui-orbita.js');
    assert.match(orbita, /nav class="relative pr-10 sm:pr-0/);
    assert.match(orbita, /pt-3 pb-3 sm:pb-4 mb-5 sm:mb-6 flex flex-nowrap/);
});

test('DT-3 scroll-lock, inert isolation, and focus-stack restore', () => {
    const { ui, doc, elements, triggerA, triggerB } = loadUiCore({ user: { admin: false, role: 'CEO', coId: 'C1' } });
    const app = elements.get('app-container');

    doc.activeElement = triggerA;
    ui.showModal('Test', '<p>Hola</p>', '');
    assert.equal(doc.body.style.overflow, 'hidden');
    assert.equal(app.getAttribute('inert'), '');

    doc.activeElement = triggerB;
    ui.openDrawer('Drawer', '<p>Detalle</p>');
    assert.equal(doc.body.style.overflow, 'hidden');
    assert.equal(app.getAttribute('inert'), '');

    ui.closeDrawer(true);
    assert.equal(doc.activeElement, triggerB);
    assert.equal(doc.body.style.overflow, 'hidden', 'modal still open keeps scroll locked');
    assert.equal(app.getAttribute('inert'), '', 'modal still open keeps inert');

    ui.closeModal(true);
    assert.equal(doc.activeElement, triggerA);
    assert.equal(doc.body.style.overflow, '');
    assert.equal(app.getAttribute('inert'), null);

    // coordMobileDrawerOpen locks body scroll without inerting #app-container (drawer lives inside #app-container)
    ui.coordMobileDrawerOpen = true;
    ui._syncOverlayBackdropLock();
    assert.equal(doc.body.style.overflow, 'hidden');
    assert.equal(app.getAttribute('inert'), null);
});

test('DT-3 dirty-guard protects modified modal inputs without wiping #modal-body', () => {
    const { ui, elements } = loadUiCore({ user: { admin: false, role: 'CEO', coId: 'C1' } });
    const fakeInput = createFakeEl('demo-input', 'input');
    fakeInput.value = 'inicial';
    const modalBody = elements.get('modal-body');
    modalBody.querySelectorAll = (sel) => sel.includes('input') ? [fakeInput] : [];

    ui.showModal('Form', '<input id="demo-input" value="inicial" />', '');
    assert.ok(ui._modalInitialFormSnapshot);

    // Simulate user edit
    fakeInput.value = 'modificado';
    const originalBody = modalBody.innerHTML;
    ui.requestCloseModal('backdrop');
    assert.equal(elements.get('modal-overlay').classList.contains('hidden'), false, 'dirty modal must stay open');
    assert.equal(modalBody.innerHTML, originalBody, 'dirty guard must not overwrite #modal-body');
    assert.equal(ui._modalDirtyPending, true);

    ui.cancelModalDirtyGuard();
    assert.equal(ui._modalDirtyPending, false);
});

test('DT-3 selectCoordTab closes coord-drawer layer before navigateAdmin', () => {
    const { ui, historyCalls } = loadUiCore({ user: { admin: true, isCoordinator: true, role: 'COORD' } });
    const replaceBefore = historyCalls.replace.length;
    const focusBefore = ui._focusStack.length;
    ui.openCoordMobileDrawer();
    assert.equal(ui.coordMobileDrawerOpen, true);
    assert.ok(ui._layerStack.some(l => l.type === 'coord-drawer'));
    ui.selectCoordTab('startups');
    assert.equal(ui.coordMobileDrawerOpen, false);
    assert.equal(ui._layerStack.some(l => l.type === 'coord-drawer'), false);
    assert.equal(ui.adminTab, 'startups');
    assert.equal(ui.adminMode, 'coord');
    assert.equal(historyCalls.replace.length, replaceBefore + 1, 'selectCoordTab replaces coord-drawer history entry');
    assert.equal(ui._focusStack.length, focusBefore, 'selectCoordTab drops drawer focus origin');
});

test('DT-3 dirty modal aborted on popstate re-pushes layer and pushedHistory guards extra back()', () => {
    const { ui, elements, historyCalls, listeners } = loadUiCore({ user: { admin: false, role: 'CEO', coId: 'C1' } });
    ui.setupNavigationHistory();
    const fakeInput = createFakeEl('demo-input-pop', 'input');
    fakeInput.value = 'v1';
    const modalBody = elements.get('modal-body');
    modalBody.querySelectorAll = (sel) => sel.includes('input') ? [fakeInput] : [];

    ui.showModal('Form', '<input id="demo-input-pop" value="v1" />', '');
    assert.equal(ui._layerStack.length, 1);
    fakeInput.value = 'v2';

    const popListeners = listeners.win.get('popstate') || [];
    popListeners.forEach(fn => fn({ state: null }));
    assert.equal(ui._modalDirtyPending, true);
    assert.ok(ui._layerStack.some(l => l.type === 'modal'), 'modal layer must be re-pushed after dirty popstate abort');

    // Confirm modal opened inside _isPoppingState must NOT call window.history.back() on close
    const backsBefore = historyCalls.back;
    ui._isPoppingState = true;
    ui.pushLayer('modal', () => {});
    ui._isPoppingState = false;
    ui.closeLayer('modal', false);
    assert.equal(historyCalls.back, backsBefore, 'layer that did not pushState must not call history.back()');
});

test('DT-3 mutually exclusive popovers close on toggle and navigate', () => {
    const { ui, elements } = loadUiCore({ user: { admin: false, role: 'CEO', coId: 'C1' } });
    ui.toggleStudentGearMenu();
    assert.equal(elements.get('hud-student-gear-popover').classList.contains('hidden'), false);

    ui.toggleStudentNavMore();
    assert.equal(elements.get('student-nav-more-popover').classList.contains('hidden'), false);
    assert.equal(elements.get('hud-student-gear-popover').classList.contains('hidden'), true);

    ui.toggleHudMobileMenu();
    assert.equal(elements.get('hud-header').getAttribute('data-mobile-menu'), 'open');
    assert.equal(elements.get('student-nav-more-popover').classList.contains('hidden'), true);

    ui.navigate('home');
    assert.equal(elements.get('hud-header').getAttribute('data-mobile-menu'), null);
});

test('DT-3 F5 nav context persistence, role/uid isolation and popstate back navigation', () => {
    const student = { admin: false, role: 'CEO', coId: 'C1' };
    const { ui, listeners, historyCalls, sessionStore } = loadUiCore({ user: student });
    ui.setupNavigationHistory();

    ui.navigate('contracts', { subTab: 'league', leagueSubTab: 'duels' });
    ui.navigate('finance', { subTab: 'ledger' });
    assert.ok(historyCalls.push.length >= 2);
    assert.ok(sessionStore.has('marsket_nav_ctx'));

    // popstate restores previous marsNav entry
    const prevEntry = historyCalls.push[0];
    const popListeners = listeners.win.get('popstate') || [];
    popListeners.forEach(fn => fn({ state: prevEntry }));
    assert.equal(ui.current, 'contracts');
    assert.equal(ui.contractsSubTab, 'league');
    assert.equal(ui.leagueSubTab, 'duels');

    // Cross-user isolation: another student or role must NOT inherit context
    sessionStore.set('marsket_nav_ctx', JSON.stringify({ uid: 'C1:CEO', admin: false, isVip: false, isStockGuest: false, view: 'finance' }));
    assert.equal(ui._restoreNavContext({ admin: false, role: 'CEO', coId: 'C2' }), false);
    assert.equal(ui._restoreNavContext({ admin: true, role: 'FYQ' }), false);

    // Matching user restores cleanly
    ui.current = 'home';
    assert.equal(ui._restoreNavContext(student), true);
    assert.equal(ui.current, 'finance');

    // clearSensitiveDomOnExit purges marsket_nav_ctx
    ui.clearSensitiveDomOnExit();
    assert.equal(sessionStore.has('marsket_nav_ctx'), false);
});

test('DT-3 toast deduplication and mobile cap (2 on <640px, 3 on desktop)', () => {
    const mobile = loadUiCore({ innerWidth: 360 });
    mobile.ui.notify('Aviso repetido', 'info');
    mobile.ui.notify('Aviso repetido', 'info');
    assert.equal(mobile.elements.get('hud-toast-container').children.length, 1);

    mobile.ui.notify('Aviso 2', 'info');
    mobile.ui.notify('Aviso 3', 'info');
    assert.equal(mobile.elements.get('hud-toast-container').children.length, 2);

    const desktop = loadUiCore({ innerWidth: 1280 });
    desktop.ui.notify('A', 'info');
    desktop.ui.notify('B', 'info');
    desktop.ui.notify('C', 'info');
    desktop.ui.notify('D', 'info');
    assert.equal(desktop.elements.get('hud-toast-container').children.length, 3);
});

test('DT-3 rubric grader dirty back-nav re-pushes layer and restores focus on close', () => {
    const evalSrc = read('js/ui-docente-eval.js');
    assert.match(evalSrc, /_pushFocusOrigin\(\)/);
    assert.match(evalSrc, /_popFocusOrigin\(\)/);
    assert.match(evalSrc, /this\._pendingConfirmCancelFn\s*=\s*\(\)\s*=>\s*\{[\s\S]*?pushLayer\('rubric_grader'/);
});
