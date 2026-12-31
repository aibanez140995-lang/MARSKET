import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createMarsketContext } from '../helpers/marsket-vm.mjs';
import { buildDbDownloadInvocation, isDbFtpTlsEnabled } from '../../tools/download-cdmon-db.mjs';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT_DIR = path.resolve(__dirname, '../..');

function readUtf8(rel) {
    return fs.readFileSync(path.join(ROOT_DIR, rel), 'utf8');
}

function makeFakeElement(id = '') {
    const classes = new Set();
    return {
        id,
        innerHTML: '',
        textContent: '',
        classList: {
            add: (...c) => c.forEach(x => classes.add(x)),
            remove: (...c) => c.forEach(x => classes.delete(x)),
            contains: (c) => classes.has(c)
        },
        focus() {}
    };
}

test('SEC-03: showCredentialsModal no deja PINs en #credentials-print-area en reposo, soporta doble impresión y closeModal/clearSensitiveDomOnExit limpian el DOM', () => {
    const els = new Map();
    const getEl = (id) => {
        if (!els.has(id)) els.set(id, makeFakeElement(id));
        return els.get(id);
    };
    const ctx = createMarsketContext();
    const origGetById = ctx.document.getElementById;
    ctx.document.getElementById = (id) => getEl(id);
    ctx.document.querySelector = () => makeFakeElement('modal-box');
    ctx.document.fullscreenElement = null;
    let printCalls = 0;
    const afterPrintHandlers = [];
    ctx.window.print = () => { printCalls++; };
    ctx.window.addEventListener = (evt, fn) => {
        if (evt === 'afterprint') afterPrintHandlers.push(fn);
    };

    const { ui, state } = ctx;
    state.user = { role: 'COORD_MARIO', admin: true };
    ui.checkCoordinatorAccess = () => true;
    ui.showModal = (title, body, actions) => {
        getEl('modal-title').textContent = title;
        getEl('modal-body').innerHTML = body;
        getEl('modal-actions').innerHTML = actions;
        getEl('modal-overlay').classList.remove('hidden');
    };

    ui.showCredentialsModal('CREDENCIALES', '<div>PREVIEW PIN 9876</div>', '<div>CARD PIN 9876</div>');
    assert.equal(ui._pendingCredentialsPrintHtml, '<div>CARD PIN 9876</div>');
    assert.equal(getEl('credentials-print-area').innerHTML, '', 'Nunca debe quedar HTML con PINs estacionado en #credentials-print-area');

    // Doble impresión consecutiva dentro del mismo modal
    ui.printCredentialCards();
    assert.equal(printCalls, 1);
    while (afterPrintHandlers.length) afterPrintHandlers.shift()();
    assert.equal(getEl('credentials-print-area').innerHTML, '', 'afterprint debe vaciar #credentials-print-area');
    ui.printCredentialCards();
    assert.equal(printCalls, 2);
    while (afterPrintHandlers.length) afterPrintHandlers.shift()();
    assert.equal(getEl('credentials-print-area').innerHTML, '');

    ui.closeModal(true);
    assert.equal(ui._pendingCredentialsPrintHtml, null);
    assert.equal(getEl('credentials-print-area').innerHTML, '');
    assert.equal(getEl('modal-body').innerHTML, '');
    assert.equal(getEl('modal-actions').innerHTML, '');

    // Prueba de clearSensitiveDomOnExit
    ui._pendingCredentialsPrintHtml = '<div>SECRET</div>';
    getEl('credentials-print-area').innerHTML = '<div>PIN 1234</div>';
    getEl('hud-drawer-body').innerHTML = '<div>DRAWER</div>';
    getEl('onboarding-body').innerHTML = '<div>ONB</div>';
    getEl('hud-student-chip').innerHTML = '<div>CHIP</div>';
    getEl('nav-container').innerHTML = '<div>NAV</div>';
    getEl('student-nav-more-popover').innerHTML = '<div>MORE</div>';
    getEl('hud-toast-container').innerHTML = '<div>TOAST</div>';

    ui.clearSensitiveDomOnExit();
    assert.equal(ui._pendingCredentialsPrintHtml, null);
    for (const id of ['credentials-print-area', 'modal-body', 'modal-actions', 'hud-drawer-body', 'onboarding-body', 'hud-student-chip', 'nav-container', 'student-nav-more-popover', 'hud-toast-container']) {
        assert.equal(getEl(id).innerHTML, '', `${id} debe quedar vacío tras clearSensitiveDomOnExit()`);
    }
    ctx.document.getElementById = origGetById;

    const authJs = readUtf8('js/auth.js');
    const stateJs = readUtf8('js/state.js');
    assert.ok(authJs.includes('ui.clearSensitiveDomOnExit()'), 'auth.logout() debe invocar ui.clearSensitiveDomOnExit()');
    assert.ok(stateJs.includes('ui.clearSensitiveDomOnExit()'), 'state.revokeSession() debe invocar ui.clearSensitiveDomOnExit()');
});

test('SEC-04: anti-SSRF IPv6/CGNAT/NAT64, tope de bytes en vuelo, firma HMAC/BD y cuota en news_cache', () => {
    const php = readUtf8('api/index.php');

    // CGNAT 100.64.0.0/10 y NAT64 64:ff9b::/96
    assert.ok(php.includes('($ipLong & 0xFFC00000) === 0x64400000'), 'Debe bloquear CGNAT 100.64.0.0/10');
    assert.ok(php.includes('\\x00\\x64\\xff\\x9b\\x00\\x00\\x00\\x00\\x00\\x00\\x00\\x00'), 'Debe bloquear NAT64 well-known 64:ff9b::/96');
    assert.ok(php.includes('\\x00\\x64\\xff\\x9b\\x00\\x01'), 'Debe bloquear NAT64 local 64:ff9b:1::/48');

    // IPv6 con corchetes en CURLOPT_RESOLVE y progreso cURL en ambos helpers
    const resolveMatches = php.match(/\$resolveIp = \(strpos\(\$target\['ip'\], ':'\) !== false\)/g) || [];
    assert.ok(resolveMatches.length >= 2, 'saveRemoteImageUrlToMedia y $httpGetServer deben envolver IPv6 con corchetes');
    const progressMatches = php.match(/CURLOPT_PROGRESSFUNCTION/g) || [];
    assert.ok(progressMatches.length >= 2, 'saveRemoteImageUrlToMedia y $httpGetServer deben limitar bytes en vuelo');

    // Firma HMAC, allowlist BD y poda LRU
    assert.ok(php.includes('$signNewsProxyUrl = function'));
    assert.ok(php.includes('$isRegisteredNewsUrlInDb = function'));
    assert.ok(php.includes('$pruneNewsImageCache = function'));
    assert.ok(php.includes("hash_equals(\$signNewsProxyUrl(\$imgUrl), \$imgSig)"), 'news/image debe verificar firma HMAC con hash_equals');
    assert.ok(php.includes('$pruneNewsImageCache($cacheDir);'), 'news/image debe podar la caché LRU');
    assert.ok(php.includes("'ARTICLE_URL_NOT_IN_WIRE'"), 'news/article debe restringir URLs externas para no-Coord');
    assert.ok(php.includes("&sig=' . rawurlencode(\$signNewsProxyUrl("), 'news/wire y news/article deben firmar proxy_image_url');
});

test('SEC-06: tools/download-cdmon-db.mjs exige FTPS por defecto, pasa credenciales por stdin y no hardcodea IP', () => {
    assert.equal(isDbFtpTlsEnabled(undefined), true);
    assert.equal(isDbFtpTlsEnabled(''), true);
    assert.equal(isDbFtpTlsEnabled('1'), true);
    assert.equal(isDbFtpTlsEnabled('0'), false);
    assert.equal(isDbFtpTlsEnabled('false'), false);

    const inv = buildDbDownloadInvocation({
        host: 'ftp.example.com',
        port: '21',
        remoteFile: '/web/data/marsket.sqlite',
        user: 'usuario',
        pass: 'secretoSuper123',
        localDest: 'data/marsket_cdmon.sqlite.tmp',
        ftpTls: true
    });
    assert.ok(inv.args.includes('--ssl-reqd'), 'Debe exigir --ssl-reqd por defecto');
    assert.ok(inv.args.includes('--globoff'), 'Debe incluir --globoff');
    assert.ok(inv.args.includes('-K') && inv.args.includes('-'), 'Debe pasar credenciales vía stdin (-K -)');
    assert.ok(!inv.args.includes('-u'), 'No debe pasar -u en argumentos CLI');
    assert.ok(!inv.args.join(' ').includes('secretoSuper123'), 'La contraseña nunca debe aparecer en args CLI');
    assert.equal(inv.stdinConfig, 'user = "usuario:secretoSuper123"\n');

    const src = readUtf8('tools/download-cdmon-db.mjs');
    assert.ok(!src.includes('185.42.104.199'), 'No debe mantener la IP hardcodeada como fallback');
});
