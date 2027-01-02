import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

const ROOT = process.cwd();
const read = (rel) => fs.readFileSync(path.join(ROOT, rel), 'utf8');

test('DT-6 manifest.json: id, start_url, current version logo and separate any/maskable icons', () => {
    const manifest = JSON.parse(read('manifest.json'));
    assert.equal(manifest.id, '/');
    assert.equal(manifest.start_url, '/');
    assert.equal(manifest.scope, '/');
    assert.ok(Array.isArray(manifest.icons) && manifest.icons.length >= 4);
    for (const ic of manifest.icons) {
        assert.match(ic.src, /^\/logo\.jpg\?v=\d+\.\d+\.\d+$/);
        assert.notEqual(ic.purpose, 'any maskable', 'must split any and maskable into separate icon entries');
        assert.ok(ic.purpose === 'any' || ic.purpose === 'maskable');
    }
    assert.ok(manifest.icons.some(i => i.sizes === '192x192' && i.purpose === 'any'));
    assert.ok(manifest.icons.some(i => i.sizes === '192x192' && i.purpose === 'maskable'));
    assert.ok(manifest.icons.some(i => i.sizes === '512x512' && i.purpose === 'any'));
    assert.ok(manifest.icons.some(i => i.sizes === '512x512' && i.purpose === 'maskable'));
});

test('DT-6 index.html: mobile-web-app-capable, Orbitron preload, 20 deferred scripts and safe-area polish', () => {
    const html = read('index.html');
    assert.match(html, /<meta name="mobile-web-app-capable" content="yes">/);
    assert.match(html, /<link rel="preload" href="css\/fonts\/orbitron\.woff2" as="font" type="font\/woff2" crossorigin>/);
    const deferredScripts = html.match(/<script defer src="js\/[^"]+"><\/script>/g) || [];
    const syncScripts = html.match(/<script src="js\/[^"]+"><\/script>/g) || [];
    assert.equal(deferredScripts.length, 20, 'all 20 JS scripts must use defer');
    assert.equal(syncScripts.length, 0, 'no blocking sync script tags allowed for js/*');
    assert.match(html, /#modal-overlay\s*\{[^}]*padding-bottom:\s*max\(0\.75rem,\s*env\(safe-area-inset-bottom/s);
    assert.match(html, /#hud-header\s*\{\s*top:\s*env\(safe-area-inset-top,\s*0px\);/s);
});

test('DT-6 .htaccess: Brotli, woff2 1-year expires and immutable static cache overridden by no-cache SW/manifest/index', () => {
    const ht = read('.htaccess');
    assert.match(ht, /<IfModule mod_brotli\.c>[\s\S]*?BROTLI_COMPRESS/);
    assert.match(ht, /ExpiresByType font\/woff2 "access plus 1 year"/);
    assert.match(ht, /ExpiresByType font\/woff "access plus 1 year"/);
    const staticIdx = ht.indexOf('Header set Cache-Control "public, max-age=31536000, immutable"');
    const swIdx = ht.indexOf('Header set Cache-Control "no-cache, no-store, must-revalidate"');
    assert.ok(staticIdx > 0, 'must set immutable Cache-Control on versioned static assets');
    assert.ok(swIdx > staticIdx, 'no-cache rule for sw.js/manifest.json/index.html must appear AFTER static immutable rule');
});

test('DT-6 CLS, lazy/async images, tabular-nums and compiled Tailwind utilities', () => {
    const orbita = read('js/ui-orbita.js');
    assert.match(orbita, /class="w-full aspect-video max-h-80/);
    assert.match(orbita, /class="w-full min-h-\[180px\] max-h-\[460px\]/);
    assert.ok((orbita.match(/loading="lazy" decoding="async"/g) || []).length >= 4);

    const emp = read('js/ui-empresa-core.js');
    assert.match(emp, /alt="Logo Patrocinador" width="48" height="48" loading="lazy" decoding="async"/);
    assert.ok((emp.match(/tabular-nums/g) || []).length >= 8);

    const mgmt = read('js/ui-docente-management.js');
    assert.ok((mgmt.match(/text-2xl font-orbitron [^"]*tabular-nums/g) || []).length >= 3);

    const core = read('js/ui-core.js');
    assert.ok((core.match(/loading="lazy" decoding="async"/g) || []).length >= 3);

    const tw = read('css/tailwind.css');
    assert.ok(tw.includes('.aspect-video'), 'aspect-video must be compiled');
    assert.ok(tw.includes('min-h-\\[180px\\]'), 'min-h-[180px] must be compiled');
    assert.ok(tw.includes('.tabular-nums'), 'tabular-nums must be compiled');
});
