import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';

const ROOT = process.cwd();
const read = (rel) => fs.readFileSync(path.join(ROOT, rel), 'utf8');

test('DT-4 state.js: fetchWithTimeout, safeJson, formatNetworkError and _handleHttpAuthFailure exist and work', async () => {
    const src = read('js/state.js');
    assert.match(src, /_hasWarnedServerError:\s*false/, 'must declare _hasWarnedServerError inside const state for Object.seal');
    assert.doesNotMatch(src, /await this\.fetchAdminCredentials\(\)\.catch\(\(\) => \{\}\);\s*\n\s*\}\s*\n\s*if \(typeof ui !== 'undefined' && typeof ui\._restoreNavContext/, 'state.init() must not block ui.render() on fetchAdminCredentials');

    const sandbox = {
        console,
        AbortController,
        setTimeout,
        clearTimeout,
        fetch: async (_url, opts) => {
            if (_url === '/slow') {
                return new Promise((_res, rej) => {
                    opts.signal.addEventListener('abort', () => {
                        const err = new Error('aborted');
                        err.name = 'AbortError';
                        rej(err);
                    });
                });
            }
            return { ok: false, status: 502, json: async () => { throw new SyntaxError('Unexpected token <'); } };
        }
    };
    sandbox.globalThis = sandbox;
    vm.createContext(sandbox);
    vm.runInContext(read('js/state.js'), sandbox, { filename: 'js/state.js' });
    const st = vm.runInContext('state', sandbox);

    await assert.rejects(() => st.fetchWithTimeout('/slow', {}, 25), (err) => err.name === 'AbortError');
    const badRes = await st.fetchWithTimeout('/bad', {}, 1000);
    assert.equal(await st.safeJson(badRes, null), null);
    assert.equal(st.formatNetworkError({ name: 'AbortError', message: 'aborted' }).includes('tardó demasiado'), true);
    assert.equal(st.formatNetworkError({ name: 'TypeError', message: 'Failed to fetch' }).includes('Failed to fetch'), false);
    assert.equal(st.formatNetworkError({ message: "Unexpected token '<'" }).includes('Unexpected token'), false);
});

test('DT-4 state.js: checkFastVersion avoids double-fetch on 5xx/429 and fetchFromCloud keeps failure counter on 5xx', async () => {
    const src = read('js/state.js');
    assert.match(src, /else if \(res\.status === 401 \|\| res\.status === 403\)\s*\{\s*return await this\.fetchFromCloud\(\);/s);
    assert.match(src, /if \(res\.status >= 500 \|\| res\.status === 429\)\s*\{\s*this\.consecutiveNetworkFailures\+\+;/s);
    assert.match(src, /pushToCloudKeepalive\(\)/);
    assert.match(src, /keepalive:\s*true/);
    assert.match(src, /isDrawerOpen/);
    assert.match(src, /isOnbOpen/);
    assert.match(src, /hasDirtyViewportField/);
});

test('DT-4 index.html & sw.js: non-destructive controllerchange, read-only offline button, no MutationObserver', () => {
    const html = read('index.html');
    const sw = read('sw.js');
    assert.match(sw, /event\.data\.type === 'SKIP_WAITING'/);
    assert.doesNotMatch(html, /new MutationObserver\(/);
    assert.match(html, /ui\.dismissOfflineContainmentReadOnly\(\)/);
    assert.match(html, /hasActiveSession/);
    assert.match(html, /hasOpenOverlay/);
    assert.match(html, /ui\.showSwUpdateNotice\(\)/);
    assert.match(html, /'login-company-code', 'login-role', 'teacher-master-code-input'/);
});

test('DT-4 ui-core.js: withActionLock holds mutex during slow async, dismissOfflineContainmentReadOnly keeps write lock, dead onCleanup removed', async () => {
    const src = read('js/ui-core.js');
    assert.doesNotMatch(src, /\bonCleanup\s*\(/);
    assert.doesNotMatch(src, /\bbeforeRenderCleanup\s*\(/);
    assert.match(src, /async withActionLock\(/);
    assert.match(src, /showSwUpdateNotice\(\)/);
    assert.match(src, /dismissOfflineContainmentReadOnly\(\)/);
    assert.match(src, /savedOpenDetails/);
    assert.match(src, /this\._hudResizeObserver\.disconnect\(\)/);

    const elements = new Map();
    const mkEl = (id, classes = []) => {
        const set = new Set(classes);
        const el = {
            id,
            disabled: false,
            classList: {
                add: (...c) => c.forEach(x => set.add(x)),
                remove: (...c) => c.forEach(x => set.delete(x)),
                contains: (x) => set.has(x)
            },
            setAttribute: () => {},
            removeAttribute: () => {},
            addEventListener: () => {},
            removeEventListener: () => {},
            querySelector: () => null,
            querySelectorAll: () => []
        };
        elements.set(id, el);
        return el;
    };
    mkEl('hud-offline-containment');
    mkEl('login-screen', ['hidden']);
    mkEl('app-container');
    mkEl('hud-toast-container');

    const sandbox = {
        console,
        document: {
            getElementById: (id) => elements.get(id) || null,
            querySelector: () => null,
            querySelectorAll: () => [],
            createElement: () => mkEl('tmp'),
            addEventListener: () => {},
            body: mkEl('body')
        },
        window: { addEventListener: () => {}, innerWidth: 1280 },
        state: { user: { admin: false, role: 'CEO', coId: 'C1' }, isOfflineContained: true, data: { companies: {}, config: {} } },
        setTimeout,
        clearTimeout
    };
    sandbox.globalThis = sandbox;
    vm.createContext(sandbox);
    vm.runInContext(src, sandbox, { filename: 'js/ui-core.js' });
    const ui = vm.runInContext('ui', sandbox);
    ui.notify = () => {};

    let runs = 0;
    const btn = { disabled: false, setAttribute() {}, removeAttribute() {} };
    const p1 = ui.withActionLock('slow-op', async () => {
        runs++;
        assert.equal(btn.disabled, true);
        assert.equal(ui.acquireActionLock('slow-op', 100), false, 'in-flight lock must reject concurrent calls');
        await new Promise(r => setTimeout(r, 30));
        return 'ok';
    }, { cooldownMs: 0, btnEl: btn });
    const p2 = ui.withActionLock('slow-op', async () => { runs++; }, { cooldownMs: 0, btnEl: btn });
    const [r1, r2] = await Promise.all([p1, p2]);
    assert.equal(runs, 1);
    assert.equal(r1, 'ok');
    assert.equal(r2, undefined);
    assert.equal(btn.disabled, false);

    ui.dismissOfflineContainmentReadOnly();
    assert.equal(elements.get('hud-offline-containment').classList.contains('hidden'), true);
    assert.equal(sandbox.state.isOfflineContained, true, 'write-blocking flag must stay true in read-only offline mode');
});

test('DT-4 auth.js & UI modules: no raw err.message shown to users in patched handlers', () => {
    const authSrc = read('js/auth.js');
    assert.match(authSrc, /_authInFlight\.has\('verify_master'\)/);
    assert.match(authSrc, /_authInFlight\.has\('validate_company'\)/);
    assert.match(authSrc, /_authInFlight\.has\('verify_login'\)/);
    const docCore = read('js/ui-docente-core.js');
    assert.doesNotMatch(docCore, /"Error al leer o restaurar el archivo JSON: " \+ err\.message/);
    assert.doesNotMatch(docCore, /"Error al ejecutar el reset: " \+ err\.message/);
    assert.doesNotMatch(docCore, /Error de renderizado en pestaña \$\{this\.escapeHTML\(currentTab\)\}: \$\{this\.escapeHTML\(err\.message\)\}/);
    const printSrc = read('js/ui-print-newspaper.js');
    assert.doesNotMatch(printSrc, /Launch Library 2 \(\$\{err\.message\}\)/);
});
