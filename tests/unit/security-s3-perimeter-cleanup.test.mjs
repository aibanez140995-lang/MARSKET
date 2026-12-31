import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT_DIR = path.resolve(__dirname, '../..');

function readUtf8(rel) {
    return fs.readFileSync(path.join(ROOT_DIR, rel), 'utf8');
}

test('SEC-15 y SEC-23: .htaccess fuerza HTTPS, añade HSTS y amplía bloqueos de archivos/carpetas no productivas', () => {
    const ht = readUtf8('.htaccess');
    assert.ok(ht.includes('RewriteCond %{HTTPS} !=on'));
    assert.ok(ht.includes('RewriteRule ^ https://%{HTTP_HOST}%{REQUEST_URI} [R=301,L]'));
    assert.ok(ht.includes('Strict-Transport-Security "max-age=31536000; includeSubDomains" env=HTTPS'));
    assert.ok(ht.includes('RewriteRule ^(tools|tests|docs|apps-script|node_modules)(/.*)?$ - [F,L]'));
    assert.ok(ht.includes('sqlite-wal|sqlite-shm'));
    assert.ok(ht.includes('|zip|mjs'));
});

test('SEC-16, SEC-18 y SEC-22: api/index.php desactiva display_errors, unifica Vary/X-Frame-Options y corrige variables/poda/reset', () => {
    const php = readUtf8('api/index.php');
    assert.ok(php.includes("ini_set('display_errors', '0');"));
    assert.ok(php.includes("ini_set('display_startup_errors', '0');"));
    assert.ok(php.includes("ini_set('log_errors', '1');"));
    assert.ok(php.includes("header('X-Frame-Options: DENY');"));
    assert.ok(!php.includes("header('X-Frame-Options: SAMEORIGIN');"));
    assert.ok(!php.includes("header('Vary: X-Marsket-Auth');"));
    assert.ok(php.includes("header('Vary: Origin, X-Marsket-Auth, Authorization');"));
    assert.ok(!php.includes('|| $isTeacher ||'), 'VOTE_MOTION debe usar $isTeacherAdmin');
    assert.ok(php.includes('UPDATE stock_guests SET active = 0, token_version = token_version + 1'), 'admin/reset debe revocar stock_guests');
    assert.ok(php.includes("($nItem['coId'] ?? $nItem['companyId'] ?? '') === $targetCid"));
    assert.ok(php.includes("unset($respConfig['orbita']);"));
});

test('SEC-25: api/gamification.php endurece cURL de Brent y mueve el lock a /data/', () => {
    const gam = readUtf8('api/gamification.php');
    assert.ok((gam.match(/CURLOPT_PROTOCOLS => CURLPROTO_HTTPS/g) || []).length >= 2);
    assert.ok((gam.match(/CURLOPT_REDIR_PROTOCOLS => CURLPROTO_HTTPS/g) || []).length >= 2);
    assert.ok((gam.match(/CURLOPT_SSL_VERIFYPEER => true/g) || []).length >= 2);
    assert.ok(gam.includes("brent_auto.lock"));
});

test('SEC-19: favoritos de STOCK_GUEST en sessionStorage, isStockGuest excluido de aviso de fase y sin claves de sesión legacy en resetEpoch', () => {
    const stk = readUtf8('js/ui-stock-market.js');
    assert.ok(stk.includes('_getStockFavStorage()'));
    assert.ok(stk.includes('sessionStorage'));
    const auth = readUtf8('js/auth.js');
    assert.ok(auth.includes("!lk.startsWith('marsket_stock_favs_guest_')"));
    const core = readUtf8('js/ui-core.js');
    assert.ok(core.includes('state.user.isVip || state.user.isStockGuest'));
    const st = readUtf8('js/state.js');
    assert.ok(!st.includes("localStorage.getItem('marsket_session')"));
    assert.ok(!st.includes("localStorage.getItem('marsket_user_role')"));
});

test('SEC-17 (local): tools/dev-server.mjs restringe CORS a localhost, usa path.relative, bloquea BD/.env y captura decodeURIComponent', () => {
    const ds = readUtf8('tools/dev-server.mjs');
    assert.ok(ds.includes('LOCAL_CORS_ORIGIN'));
    assert.ok(ds.includes('path.relative(ROOT_DIR, filePath)'));
    assert.ok(ds.includes('BAD_URL_ENCODING'));
    assert.ok(ds.includes('sqlite-wal|sqlite-shm'));
});
