import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

const ROOT = process.cwd();
const JS_DIR = path.join(ROOT, 'js');
const INDEX_HTML = path.join(ROOT, 'index.html');

// Solo se permite `overscroll-contain` en capas raíz flotantes/fijas para evitar
// que el scroll de la página o de un modal quede atrapado al llegar al tope.
const ALLOWED_JS_MATCHES = [
    {
        file: 'js/ui-docente-core.js',
        hint: 'w-72 max-w-[85vw] bg-slate-950 border-r border-mars-border h-full overflow-y-auto overscroll-contain',
        label: 'Menú lateral móvil de Coordinación'
    },
    {
        file: 'js/ui-docente-eval.js',
        hint: 'id="rubric-grader-right-scroll"',
        label: 'Panel derecho del visor split-screen de rúbricas'
    }
];

const ALLOWED_INDEX_HINTS = [
    'id="login-screen"',
    'id="modal-body"',
    'id="onboarding-body"',
    'id="hud-offline-containment"',
    'id="hud-drawer-sheet"',
    'id="hud-drawer-body"'
];

function collectOverscrollLines(filePath) {
    const raw = fs.readFileSync(filePath, 'utf8');
    const lines = raw.split(/\r?\n/);
    const hits = [];
    for (let i = 0; i < lines.length; i++) {
        if (lines[i].includes('overscroll-contain')) {
            hits.push({ line: i + 1, text: lines[i].trim() });
        }
    }
    return hits;
}

test('overscroll-contain solo se permite en las 2 capas raíz de js/*.js', () => {
    const jsFiles = fs.readdirSync(JS_DIR).filter(f => f.endsWith('.js')).sort();
    const unexpected = [];
    const matchedAllowed = new Set();

    for (const file of jsFiles) {
        const rel = `js/${file}`;
        const hits = collectOverscrollLines(path.join(JS_DIR, file));
        for (const hit of hits) {
            const allowed = ALLOWED_JS_MATCHES.find(a => a.file === rel && hit.text.includes(a.hint));
            if (allowed) {
                matchedAllowed.add(`${allowed.file}::${allowed.hint}`);
            } else {
                unexpected.push(`${rel}:${hit.line} -> ${hit.text}`);
            }
        }
    }

    assert.deepEqual(
        unexpected,
        [],
        `Se detectó overscroll-contain en contenedores no permitidos:\n${unexpected.join('\n')}`
    );

    assert.equal(
        matchedAllowed.size,
        ALLOWED_JS_MATCHES.length,
        'Debe mantenerse overscroll-contain en las 2 capas raíz permitidas de js/*.js'
    );
});

test('overscroll-contain solo se permite en las 6 capas raíz de index.html', () => {
    const lines = fs.readFileSync(INDEX_HTML, 'utf8').split(/\r?\n/);
    const unexpected = [];
    const matchedAllowed = new Set();

    for (let i = 0; i < lines.length; i++) {
        const line = lines[i];
        if (!line.includes('overscroll-contain')) continue;
        const context = `${lines[i - 1] || ''}\n${line}`;
        const hint = ALLOWED_INDEX_HINTS.find(h => context.includes(h));
        if (hint) {
            matchedAllowed.add(hint);
        } else {
            unexpected.push(`index.html:${i + 1} -> ${line.trim()}`);
        }
    }

    assert.deepEqual(
        unexpected,
        [],
        `Se detectó overscroll-contain en index.html fuera de las capas raíz permitidas:\n${unexpected.join('\n')}`
    );

    assert.equal(
        matchedAllowed.size,
        ALLOWED_INDEX_HINTS.length,
        'Deben mantenerse las 6 capas raíz con overscroll-contain en index.html'
    );
});
