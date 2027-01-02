import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';

const ROOT = path.resolve(import.meta.dirname, '..', '..');

const read = (rel) => fs.readFileSync(path.join(ROOT, rel), 'utf8');

test('DT-1A [index.html]: :where(.terminal-border) no pisa sm:sticky, #login-screen usa 100dvh y shell usa dvh', () => {
    const html = read('index.html');
    assert.match(html, /:where\(\.terminal-border\)\s*\{\s*position:\s*relative;\s*\}/);
    const tbMatch = html.match(/\.terminal-border\s*\{([^}]*)\}/);
    assert.ok(tbMatch, 'Debe existir regla .terminal-border');
    assert.doesNotMatch(tbMatch[1], /position\s*:\s*relative/, '.terminal-border directo no debe fijar position: relative');

    const loginMatch = html.match(/#login-screen\s*\{([^}]*)\}/);
    assert.ok(loginMatch, 'Debe existir regla #login-screen');
    assert.match(loginMatch[1], /height:\s*100vh;\s*height:\s*100dvh;/);
    assert.doesNotMatch(loginMatch[1], /min-height:\s*100vh;/);

    const bodyMatch = html.match(/body\s*\{([^}]*)\}/);
    assert.ok(bodyMatch, 'Debe existir regla body');
    assert.match(bodyMatch[1], /min-height:\s*100dvh;/);

    assert.match(html, /id="hud-student-gear-popover"[^>]*max-h-\[75dvh\]/);
    assert.match(html, /id="hud-drawer-sheet"[^>]*sm:max-h-\[85dvh\]/);
});

test('DT-1A [ui-core.js]: syncHudStickyOffset cachea --hud-h y evita thrashing en scroll si HUD es sticky', () => {
    const src = read('js/ui-core.js');
    const setCalls = [];
    let scrollCb = null;
    let hudPos = 'sticky';
    let rectCalls = 0;

    const hudEl = {
        classList: { contains: () => false },
        getBoundingClientRect: () => {
            rectCalls++;
            return { height: 96, bottom: 96 };
        },
        offsetHeight: 96
    };

    const sandbox = {
        console,
        setTimeout,
        clearTimeout,
        getComputedStyle: (el) => {
            if (el === hudEl) return { position: hudPos };
            return { getPropertyValue: () => '96px' };
        },
        window: {
            addEventListener(evt, cb) {
                if (evt === 'scroll') scrollCb = cb;
            },
            requestAnimationFrame(cb) { cb(); return 1; }
        },
        document: {
            documentElement: {
                style: {
                    setProperty(k, v) {
                        if (k === '--hud-h') setCalls.push(v);
                    }
                }
            },
            getElementById(id) {
                return id === 'hud-header' ? hudEl : null;
            },
            addEventListener() {}
        }
    };

    vm.createContext(sandbox);
    vm.runInContext(src + '\nthis.__ui = ui;', sandbox);
    const uiObj = sandbox.__ui;

    uiObj.syncHudStickyOffset();
    uiObj.syncHudStickyOffset();
    assert.deepEqual(setCalls, ['96px'], 'No debe llamar setProperty dos veces con el mismo valor');

    assert.equal(typeof scrollCb, 'function');
    const rectBefore = rectCalls;
    scrollCb();
    assert.equal(rectCalls, rectBefore, 'Cuando HUD es sticky no debe recalcular en cada frame de scroll');

    hudPos = 'relative';
    scrollCb();
    assert.ok(rectCalls > rectBefore, 'Cuando HUD es relative sí debe actualizar en scroll');
});

test('DT-1A [ui-core.js]: scrollToElement suma barras .sticky-below-hud (excluyendo ASIDE) y omite hudH si HUD es relative', () => {
    const src = read('js/ui-core.js');
    const scrollCalls = [];
    let hudPos = 'sticky';

    const targetEl = {
        parentElement: null,
        getBoundingClientRect: () => ({ top: 400, height: 100 }),
        contains: () => false,
        classList: { contains: () => false, add() {}, remove() {} }
    };
    const hudEl = {
        classList: { contains: () => false },
        getBoundingClientRect: () => ({ height: 80, bottom: 80 })
    };
    const asideBar = {
        tagName: 'ASIDE',
        offsetParent: {},
        contains: () => false,
        getBoundingClientRect: () => ({ height: 120 })
    };
    const topBar = {
        tagName: 'DIV',
        offsetParent: {},
        contains: () => false,
        getBoundingClientRect: () => ({ height: 56 })
    };

    const sandbox = {
        console,
        setTimeout,
        clearTimeout,
        getComputedStyle: (el) => {
            if (el === hudEl) return { position: hudPos };
            return { getPropertyValue: (k) => (k === '--hud-h' ? '80px' : '') };
        },
        window: {
            scrollY: 200,
            scrollTo(opts) { scrollCalls.push(opts.top); }
        },
        document: {
            documentElement: {},
            getElementById: (id) => (id === 'hud-header' ? hudEl : id === 'target' ? targetEl : null),
            querySelectorAll: () => [asideBar, topBar],
            addEventListener() {}
        }
    };

    vm.createContext(sandbox);
    vm.runInContext(src + '\nthis.__ui = ui;', sandbox);
    const uiObj = sandbox.__ui;

    uiObj.scrollToElement(targetEl, { highlight: false });
    // 200 + 400 - 80 (hud) - 56 (topBar, excluye aside) - 12 = 452
    assert.equal(scrollCalls[0], 452);

    hudPos = 'relative';
    uiObj.scrollToElement(targetEl, { highlight: false });
    // 200 + 400 - 0 (hud relative) - 56 (topBar) - 12 = 532
    assert.equal(scrollCalls[1], 532);
});

test('DT-1A [ui-core.js]: #hud-top-row usa flex-wrap en alumno y chip permite >= 135px en móvil', () => {
    const src = read('js/ui-core.js');
    assert.match(src, /hudTopRowEl\.classList\.remove\('flex-nowrap'\);\s*hudTopRowEl\.classList\.add\('flex-wrap'\);/);
    assert.match(src, /min-h-\[44px\] min-w-\[140px\] max-w-full/);
    assert.match(src, /truncate max-w-\[135px\] sm:max-w-\[220px\]/);
});

test('DT-1A [ui-orbita.js & ui-print-newspaper.js]: anclas usan scrollToElement, setNewsSectionTab resetea scroll sin scrollIntoView vertical', () => {
    const orbita = read('js/ui-orbita.js');
    assert.match(orbita, /id="orbita-sections-bar" class="sticky sticky-below-hud z-20/);
    assert.match(orbita, /scrollToOrbitaColophon\(\)[\s\S]*?this\.scrollToElement\(target/);
    assert.doesNotMatch(orbita, /activeTab\.scrollIntoView/);
    assert.match(orbita, /max-h-\[75dvh\]/);
    assert.match(orbita, /max-h-\[70dvh\]/);
    assert.match(orbita, /max-h-\[55dvh\]/);

    const printNews = read('js/ui-print-newspaper.js');
    assert.match(printNews, /ui\.scrollToElement\(document\.querySelector\('\[data-print-page-box=\\\\'\$\{idx\}\\\\'\]'\)/);
});

test('DT-1A [tools/dev-server.mjs]: validate_company_code y verify_student_login decodifican VLT_ con XOR decodeSecret', () => {
    const srv = read('tools/dev-server.mjs');
    assert.match(srv, /function decodeSecret\(str\)/);
    assert.match(srv, /coCode = decodeSecret\(co\.authVault\.code\);/);
    assert.match(srv, /expectedPin = String\(decodeSecret\(co\.authVault\.roles\[incoming\.role\]\) \|\| ''\)\.trim\(\);/);

    // Extraer decodeSecret/encodeSecret para verificar round-trip real con TEST-0000 / 1234
    const keyMatch = srv.match(/const VAULT_KEY = '([^']+)';/);
    assert.ok(keyMatch, 'VAULT_KEY debe existir');
    const decMatch = srv.match(/function decodeSecret\(str\) \{[\s\S]*?\n\}/);
    const encMatch = srv.match(/function encodeSecret\(str\) \{[\s\S]*?\n\}/);
    assert.ok(decMatch && encMatch, 'decodeSecret y encodeSecret deben estar en ámbito de módulo');
    const fn = new Function('Buffer', `const VAULT_KEY = '${keyMatch[1]}';\n${encMatch[0]}\n${decMatch[0]}\nreturn { encodeSecret, decodeSecret };`);
    const { encodeSecret, decodeSecret } = fn(Buffer);
    assert.equal(decodeSecret(encodeSecret('TEST-0000')), 'TEST-0000');
    assert.equal(decodeSecret(encodeSecret('1234')), '1234');
});

test('DT-1A [css/tailwind.css]: nuevas clases dvh y max-w/min-w están compiladas', () => {
    const css = read('css/tailwind.css');
    for (const token of [
        'max-h-\\[75dvh\\]',
        'max-h-\\[70dvh\\]',
        'max-h-\\[55dvh\\]',
        'sm\\:max-h-\\[85dvh\\]',
        'max-w-\\[135px\\]',
        'sm\\:max-w-\\[220px\\]',
        'min-w-\\[140px\\]'
    ]) {
        assert.ok(css.includes(token), `Falta clase compilada en css/tailwind.css: ${token}`);
    }
});

test('DT-1B [Llavero, Sidebar, Tablas sticky y Modo Día]: correcciones estructurales verificadas', () => {
    const themeDay = read('css/theme-day.css');
    assert.match(themeDay, /html\[data-theme="day"\] th\.sticky\.left-0:not\(\[data-preserve-theme="true"\]\):not\(\[data-preserve-theme="true"\] \*\) \{\s*background-color:\s*#e2e8f0 !important;/);

    const docCore = read('js/ui-docente-core.js');
    assert.match(docCore, /max-h-\[calc\(100dvh-var\(--hud-h,76px\)-1\.5rem\)\] overflow-y-auto z-20/);
    assert.equal(docCore.includes('sticky left-0 bg-slate-950/95'), false);
    assert.match(docCore, /sticky top-0 z-10 bg-mars-card pb-2 pt-0\.5/);

    const docMgmt = read('js/ui-docente-management.js');
    assert.match(docMgmt, /<div class="terminal-border bg-mars-card p-5 sm:p-6 w-full border-t-4 border-t-mars-yellow">/);
    assert.match(docMgmt, /<div class="sticky sticky-below-hud z-20 bg-mars-card py-2 flex flex-wrap items-center justify-between gap-2 mb-2">/);
    assert.equal(docMgmt.includes('sticky left-0 bg-slate-950/95'), false);
    assert.equal(docMgmt.includes('flex items-center gap-1.5 sm:gap-2 sticky left-0'), false);
    assert.match(docMgmt, /<td class="py-2\.5 px-3 text-center font-mono text-slate-400 whitespace-nowrap sticky left-0 bg-slate-950 z-10">\$\{idx \+ 1\}<\/td>/);
    assert.match(docMgmt, /bg-slate-950 border border-slate-800 rounded-xl overflow-x-auto max-h-\[65dvh\] overflow-y-auto/);
    assert.equal(docMgmt.includes('credential-card relative w-[300px]'), false);

    const docEval = read('js/ui-docente-eval.js');
    assert.match(docEval, /role="menu" aria-label="Herramientas del Acta General" class="absolute left-0 right-auto xl:left-auto xl:right-0 mt-1\.5 w-64 max-w-\[calc\(100vw-2rem\)\]/);
    assert.match(docEval, /max-h-\[42dvh\] overflow-y-auto overflow-x-auto border border-slate-800 rounded">\s*<table class="w-full text-xs text-left border-separate border-spacing-0">\s*<thead class="sticky top-0 z-10 bg-slate-950/);
    assert.match(docEval, /lg:max-h-\[calc\(100dvh-var\(--hud-h,76px\)-2rem\)\] lg:overflow-y-auto/);
    assert.match(docEval, /this\.scrollToElement\(panel, \{ behavior: 'smooth', highlight: false \}\)/);

    const docContest = read('js/ui-docente-contest.js');
    assert.match(docContest, /md:overflow-x-auto md:max-h-\[65dvh\] md:overflow-y-auto border border-mars-border rounded/);

    const stock = read('js/ui-stock-market.js');
    assert.match(stock, /bg-slate-950 border border-slate-800 rounded-xl overflow-x-auto max-h-\[65dvh\] overflow-y-auto/);

    const empCore = read('js/ui-empresa-core.js');
    assert.match(empCore, /overflow-x-auto max-h-\[60dvh\] overflow-y-auto border border-slate-800 rounded/);

    const css = read('css/tailwind.css');
    for (const token of [
        'max-h-\\[65dvh\\]',
        'max-h-\\[60dvh\\]',
        'max-h-\\[42dvh\\]',
        'max-w-\\[calc\\(100vw-2rem\\)\\]',
        'md\\:max-h-\\[65dvh\\]',
        'xl\\:right-0'
    ]) {
        assert.ok(css.includes(token), `Falta clase compilada en css/tailwind.css: ${token}`);
    }
});
