import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

const ROOT = path.resolve(import.meta.dirname, '..', '..');
const read = (rel) => fs.readFileSync(path.join(ROOT, rel), 'utf8');

test('DT-2A [index.html]: @media print usa blanco por defecto y body.printing-credentials para tarjetas', () => {
    const html = read('index.html');
    const printIdx = html.indexOf('@media print {');
    assert.ok(printIdx > 0, 'Debe existir @media print');
    const printBlock = html.slice(printIdx, printIdx + 3200);
    assert.match(printBlock, /background:\s*#ffffff !important;/);
    assert.doesNotMatch(printBlock, /body\s*\{\s*background:\s*#07090E !important;/);
    assert.match(printBlock, /body\.printing-credentials\s*>\s*\*:not\(#credentials-print-area\)/);
    assert.match(printBlock, /#hud-header,\s*#hud-nav/);

    const mgmt = read('js/ui-docente-management.js');
    assert.match(mgmt, /document\.body\.classList\.add\('printing-credentials'\)/);
    assert.match(mgmt, /document\.body\.classList\.remove\('printing-credentials'\)/);
    assert.match(mgmt, /window\.addEventListener\('focus', onFocusClear, \{ once: true \}\)/);
    assert.match(mgmt, /setTimeout\(clearPrintArea,\s*60000\)/);
});

test('DT-2A [index.html, input.css, tailwind.config.js]: tipografía sin !important, Modo Calma, #login-screen.hidden y checkboxes excluidos', () => {
    const inputCss = read('css/input.css');
    assert.doesNotMatch(inputCss, /orbitron\.woff2'\) format\('woff2'\),[^;]*sans-serif/);

    const tw = read('tailwind.config.js');
    assert.doesNotMatch(tw, /blue-300|blue-400|blue-500|purple-400/);
    assert.match(tw, /'xs':\s*\['0\.8125rem'/);

    const html = read('index.html');
    assert.doesNotMatch(html, /\.text-xs\s*\{[^}]*!important/);
    assert.doesNotMatch(html, /\.max-w-md\s*\{\s*max-width:\s*28rem !important;\s*\}/);
    assert.match(html, /#login-screen\.hidden\s*\{\s*display:\s*none !important;\s*\}/);
    assert.match(html, /--mars-zoom:\s*1\.1;/);
    assert.match(html, /--mars-zoom:\s*1\.2;/);
    assert.match(html, /html\[data-focus-mode="calm"\] \.fade-in/);
    assert.match(html, /html\[data-focus-mode="calm"\] \[class\*="drop-shadow-\[0_0_"\]/);
    assert.match(html, /html\[data-focus-mode="calm"\] \.hover\\:scale-105:hover/);
    assert.equal(html.includes('input:not([type="hidden"])\n'), false);
    assert.equal(html.includes("onerror=\"this.onerror=null;this.src='logo.png';\""), false);
});

test('DT-2A [css/theme-day.css]: frontera de clase en fondos, :hover AA/AAA, #CD7F32 y logo sin halo', () => {
    const css = read('css/theme-day.css');
    assert.equal(css.includes('[class*="bg-slate-900/"]'), false, 'No debe coincidir con hover:bg-slate-900/ en reposo');
    assert.equal(css.includes('[class*="bg-red-900"]'), false, 'No debe coincidir con hover:bg-red-900/ en reposo');
    for (const token of [
        '.hover\\:bg-mars-magenta:hover',
        '.hover\\:bg-mars-pink:hover',
        '.hover\\:bg-mars-yellow:hover',
        '.hover\\:bg-mars-green:hover',
        '.hover\\:bg-mars-cyan:hover',
        'color: #CD7F32',
        'border-color: #CD7F32',
        'mix-blend-mode: multiply'
    ]) {
        assert.ok(css.includes(token), `Falta en css/theme-day.css: ${token}`);
    }
});

test('DT-2B [BYOD, paleta rose-* y Modo Día inline]: correcciones verificadas', () => {
    assert.doesNotMatch(read('js/gamification.js'), /bg-rose-|border-rose-|text-rose-/);
    assert.doesNotMatch(read('js/ui-print-newspaper.js'), /bg-rose-|border-rose-|text-rose-|hover:bg-rose-/);

    const evalJs = read('js/ui-docente-eval.js');
    assert.match(evalJs, /flex flex-col min-h-\[44px\] text-left p-2 rounded border/);

    const mgmtJs = read('js/ui-docente-management.js');
    assert.match(mgmtJs, /min-h-\[44px\] flex flex-col text-left p-3 rounded border/);
    assert.equal(mgmtJs.includes('background: #000;" ${currentTier === t.id'), false);

    const empCore = read('js/ui-empresa-core.js');
    assert.equal(empCore.includes('#f59e0b !important'), false);
    assert.equal(empCore.includes('#ef4444 !important'), false);
    assert.equal(empCore.includes("onerror=\"this.onerror=null;this.src='logo.png';\""), false);

    const mkt = read('js/ui-empresa-market.js');
    assert.match(mkt, /\$\{co \? 'grid-cols-2' : 'grid-cols-1'\}/);
});

test('DT-2C [Popups window.print() / PDF]: print-color-adjust, break-inside, Orbitron y baseHref relativo', () => {
    const docCore = read('js/ui-docente-core.js');
    assert.ok((docCore.match(/print-color-adjust:\s*exact !important/g) || []).length >= 2);
    assert.ok((docCore.match(/onerror="this\.onerror=null;this\.style\.display='none';"/g) || []).length >= 2);

    const core = read('js/ui-core.js');
    assert.match(core, /@font-face \{ font-family: 'Orbitron'/);
    assert.match(core, /@media print \{ \.toolbar \{ display: none !important; \} body \{ background: #ffffff !important; padding: 0; \} \}/);
    assert.ok((core.match(/print-color-adjust:\s*exact !important/g) || []).length >= 2);

    const evalJs = read('js/ui-docente-eval.js');
    assert.match(evalJs, /alt="MARS-KET" onerror="this\.onerror=null;this\.style\.display='none';"/);
    assert.ok((evalJs.match(/print-color-adjust:\s*exact !important/g) || []).length >= 2);

    const contest = read('js/ui-docente-contest.js');
    assert.ok((contest.match(/print-color-adjust:\s*exact !important/g) || []).length >= 2);

    const mgmt = read('js/ui-docente-management.js');
    assert.ok((mgmt.match(/print-color-adjust:\s*exact !important/g) || []).length >= 3);

    const printNews = read('js/ui-print-newspaper.js');
    assert.match(printNews, /const baseHref = new URL\('\.', window\.location\.href\)\.href;/);
    assert.match(printNews, /href="\$\{this\.escapeAttr\(baseHref\)\}css\/tailwind\.css\?v=\$\{cssVer\}"/);
});
