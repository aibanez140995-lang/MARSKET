// tests/unit/utf8-and-version.test.mjs
// Seguro anti-corrupción UTF-8, consistencia de versión en 5 archivos y detección de funciones PHP duplicadas.

import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { ROOT_DIR } from '../helpers/marsket-vm.mjs';

function collectFiles(dirRel, extensions) {
    const base = path.join(ROOT_DIR, dirRel);
    if (!fs.existsSync(base)) return [];
    const results = [];
    for (const entry of fs.readdirSync(base, { withFileTypes: true })) {
        const rel = path.join(dirRel, entry.name);
        if (entry.isDirectory()) {
            results.push(...collectFiles(rel, extensions));
        } else if (extensions.some((ext) => entry.name.endsWith(ext))) {
            results.push(rel);
        }
    }
    return results;
}

test('Todos los archivos clave del proyecto están en UTF-8 estricto sin caracteres de reemplazo (\\uFFFD)', () => {
    const targets = [
        'index.html',
        'sw.js',
        '.htaccess',
        'manifest.json',
        ...collectFiles('js', ['.js']),
        ...collectFiles('css', ['.css']),
        ...collectFiles('api', ['.php']),
        ...collectFiles('docs', ['.md', '.html']),
        ...collectFiles('tools', ['.mjs'])
    ];

    const decoder = new TextDecoder('utf-8', { fatal: true });
    const badUtf8 = [];
    const hasReplacement = [];

    for (const rel of targets) {
        const buf = fs.readFileSync(path.join(ROOT_DIR, rel));
        try {
            const text = decoder.decode(buf);
            if (text.includes('\uFFFD')) {
                hasReplacement.push(rel);
            }
        } catch {
            badUtf8.push(rel);
        }
    }

    assert.deepEqual(badUtf8, [], `Archivos con UTF-8 inválido: ${badUtf8.join(', ')}`);
    assert.deepEqual(hasReplacement, [], `Archivos con carácter corrupto \\uFFFD: ${hasReplacement.join(', ')}`);
});

test('index.html conserva sus iconos SVG del HUD, tildes y flecha de navegación sin signos ?? ni GUA', () => {
    const html = fs.readFileSync(path.join(ROOT_DIR, 'index.html'), 'utf8');
    for (const expected of ['<svg', 'aria-hidden="true"', 'stroke="currentColor"', 'Menú', 'Novedades', 'Sugerir', 'Guía', 'Salir', '›']) {
        assert.equal(html.includes(expected), true, `Falta el símbolo o texto "${expected}" en index.html`);
    }
    assert.equal(html.includes('js/icons.js'), true, 'index.html debe cargar js/icons.js');
    assert.equal(/\?\?\s*<\/button>|\?\?\s*<span/i.test(html), false, 'Se detectó "??" en botones de index.html');
    assert.equal(html.includes('GUA'), false, 'Se detectó "GUA" corrupto en lugar de "Guía" en index.html');
});

test('La versión coincide en js/config.js, APP_CHANGELOG, index.html, sw.js, .htaccess y api/index.php', () => {
    const configJs = fs.readFileSync(path.join(ROOT_DIR, 'js/config.js'), 'utf8');
    const verMatch = configJs.match(/const\s+APP_VERSION\s*=\s*["']([^"']+)["']/);
    assert.ok(verMatch, 'No se pudo leer APP_VERSION en js/config.js');
    const version = verMatch[1];

    const firstChangelogMatch = configJs.match(/const\s+APP_CHANGELOG\s*=\s*\[\s*\{\s*version:\s*["']([^"']+)["']/);
    assert.ok(firstChangelogMatch, 'No se pudo leer la primera entrada de APP_CHANGELOG');
    assert.equal(firstChangelogMatch[1], version, 'APP_CHANGELOG no empieza por APP_VERSION');

    const indexHtml = fs.readFileSync(path.join(ROOT_DIR, 'index.html'), 'utf8');
    const swJs = fs.readFileSync(path.join(ROOT_DIR, 'sw.js'), 'utf8');
    const htaccess = fs.readFileSync(path.join(ROOT_DIR, '.htaccess'), 'utf8');
    const apiIndex = fs.readFileSync(path.join(ROOT_DIR, 'api/index.php'), 'utf8');

    assert.equal(indexHtml.includes(`?v=${version}`), true, `index.html debe referenciar ?v=${version}`);
    assert.equal(swJs.includes(`marsket-cache-v${version}`), true, `sw.js debe usar CACHE_NAME marsket-cache-v${version}`);
    assert.equal(swJs.includes(`?v=${version}`), true, `sw.js debe versionar sus assets con ?v=${version}`);
    assert.equal(htaccess.includes(`v${version}`), true, `.htaccess debe incluir v${version}`);
    assert.equal(apiIndex.includes(`v${version}`), true, `api/index.php debe incluir v${version}`);
});

test('Cero funciones PHP duplicadas entre todos los módulos de api/*.php', () => {
    const phpFiles = collectFiles('api', ['.php']);
    const decls = new Map();

    for (const rel of phpFiles) {
        const src = fs.readFileSync(path.join(ROOT_DIR, rel), 'utf8');
        const matches = src.matchAll(/^\s*function\s+([a-zA-Z_][a-zA-Z0-9_]*)\s*\(/gm);
        for (const m of matches) {
            const fnName = m[1];
            if (!decls.has(fnName)) decls.set(fnName, []);
            decls.get(fnName).push(rel);
        }
    }

    const duplicates = [];
    for (const [fnName, files] of decls.entries()) {
        if (files.length > 1) {
            duplicates.push(`${fnName} (${files.join(', ')})`);
        }
    }

    assert.deepEqual(duplicates, [], `Funciones PHP redeclaradas: ${duplicates.join('; ')}`);
});
