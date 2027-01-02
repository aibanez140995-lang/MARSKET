// tests/unit/drive-verifier-subblock-a.test.mjs
// Pruebas del Sub-bloque A: motor backend seguro en api/index.php y panel de Coordinación en Ajustes.

import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { createMarsketContext, ROOT_DIR } from '../helpers/marsket-vm.mjs';

const read = (rel) => fs.readFileSync(path.join(ROOT_DIR, rel), 'utf8');

function mkEl(tag = 'div') {
    return {
        tagName: String(tag).toUpperCase(),
        id: '',
        className: '',
        innerHTML: '',
        textContent: '',
        value: '',
        checked: false,
        disabled: false,
        style: {},
        dataset: {},
        focused: false,
        classList: {
            _set: new Set(),
            add(...cls) { cls.forEach(c => this._set.add(c)); },
            remove(...cls) { cls.forEach(c => this._set.delete(c)); },
            toggle(c, force) {
                const next = force !== undefined ? Boolean(force) : !this._set.has(c);
                if (next) this._set.add(c); else this._set.delete(c);
                return next;
            },
            contains(c) { return this._set.has(c); }
        },
        focus() { this.focused = true; },
        setAttribute() {},
        getAttribute: () => null,
        removeAttribute() {},
        querySelector: () => null,
        querySelectorAll: () => []
    };
}

function setupCtx(role, opts = {}) {
    const ctx = createMarsketContext();
    const byId = new Map();
    const notices = [];
    ctx.document.getElementById = (id) => {
        if (!byId.has(id)) byId.set(id, mkEl());
        return byId.get(id);
    };
    ctx.document.createElement = (tag) => mkEl(tag);
    ctx.state.data = ctx.state.migrate({ config: { currentPhase: 'II', deliverableSchedule: {} }, companies: {} });
    ctx.state.user = {
        role,
        admin: true,
        isCoordinator: role.startsWith('COORD'),
        authToken: opts.token || 'MKT2.test.sig'
    };
    ctx.ui.notify = (msg, type) => notices.push({ msg: String(msg), type });
    ctx.ui.render = () => {};
    if (opts.fetchImpl) ctx.fetch = opts.fetchImpl;
    return { ctx, byId, notices };
}

test('A1: COORD_GENERAL renderiza Verificador Drive con XSS escapado; docentes de materia están bloqueados', () => {
    const xssPayload = '"><img src=x onerror=alert(1)>';
    const { ctx } = setupCtx('COORD_GENERAL');
    ctx.ui.adminSettingsSubTab = 'drive_verifier';
    ctx.ui._driveVerifierAdmin = {
        enabled: true,
        scriptUrl: `https://script.google.com/macros/s/ABC12345678901234567890/exec${xssPayload}`,
        hasToken: true,
        tokenPreview: `••••••••${xssPayload}`,
        updatedAt: Date.now(),
        updatedBy: `COORD_TEST${xssPayload}`
    };
    const html = ctx.ui.renderAdminSettings();
    assert.ok(html.length > 400, 'Debe renderizar el panel completo');
    assert.ok(html.includes('Verificador Automático de Permisos Google Drive'));
    assert.ok(html.includes('id="drv-verif-enabled"'));
    assert.ok(html.includes('id="drv-verif-url"'));
    assert.ok(html.includes('id="drv-verif-token"'));
    assert.ok(html.includes('id="drv-verif-test-doc"'));
    assert.ok(!html.includes('<img src=x onerror=alert(1)>'), 'Debe escapar payloads XSS');
    assert.ok(html.includes('flex-nowrap overflow-x-auto'), 'Las pestañas de Ajustes deben permitir scroll horizontal en 360px');

    // Profesor de materia (FYQ): ni ve la pestaña ni puede abrir ni invocar métodos mutadores
    const fyq = setupCtx('FYQ');
    fyq.ctx.ui.adminSettingsSubTab = 'drive_verifier';
    const fyqHtml = fyq.ctx.ui.renderAdminSettings();
    assert.ok(!fyqHtml.includes('drv-verif-enabled'), 'FYQ no debe ver el panel de Verificador Drive');
    assert.ok(!fyqHtml.includes("adminSettingsSubTab = 'drive_verifier'"), 'FYQ no debe ver el botón de la subpestaña');
    assert.equal(fyq.ctx.ui.renderAdminDriveVerifierSubTab(), '');
    assert.equal(fyq.ctx.ui.generateDriveVerifierSecretToken(), undefined);
});

test('A2: Flujos JS (load, generate, save, test) envían X-Marsket-Auth y pintan diagnóstico', async () => {
    const calls = [];
    const mockFetch = async (url, init = {}) => {
        calls.push({ url, method: init.method || 'GET', headers: init.headers || {}, body: init.body ? JSON.parse(init.body) : null });
        if (init.method === 'GET') {
            return {
                ok: true,
                json: async () => ({
                    ok: true,
                    enabled: false,
                    scriptUrl: 'https://script.google.com/macros/s/ABCDEFGHIJKLMNOPQRSTUVWX/exec',
                    hasToken: true,
                    tokenPreview: '••••••••abcd',
                    updatedAt: 1700000000000,
                    updatedBy: 'COORD_ALEX'
                })
            };
        }
        const parsed = JSON.parse(init.body || '{}');
        if (parsed.action === 'save') {
            return {
                ok: true,
                json: async () => ({
                    ok: true,
                    enabled: parsed.enabled,
                    scriptUrl: parsed.scriptUrl,
                    hasToken: true,
                    tokenPreview: '••••••••9999',
                    updatedAt: 1700000001000,
                    updatedBy: 'COORD_ALEX'
                })
            };
        }
        return {
            ok: true,
            json: async () => ({
                ok: true,
                diagCode: 'OK_DOMAIN',
                status: 'OK_DOMAIN',
                access: 'DOMAIN_WITH_LINK',
                perm: 'VIEW',
                latencyMs: 420,
                message: 'Conexión perfecta. <script>alert(1)</script>'
            })
        };
    };

    const { ctx, byId } = setupCtx('COORD_ALEX', { token: 'MKT2.coord.tok', fetchImpl: mockFetch });

    // Load
    await ctx.ui.loadDriveVerifierConfig();
    assert.equal(calls[0].url, '/api/admin/drive-verifier');
    assert.equal(calls[0].method, 'GET');
    assert.equal(calls[0].headers['X-Marsket-Auth'], 'MKT2.coord.tok');
    assert.equal(ctx.ui._driveVerifierAdmin.tokenPreview, '••••••••abcd');

    // Generate token
    const gen = ctx.ui.generateDriveVerifierSecretToken();
    assert.ok(typeof gen === 'string' && gen.startsWith('MKT_drv_') && gen.length >= 30);
    assert.equal(byId.get('drv-verif-token').value, gen);
    assert.equal(byId.get('drv-verif-generated-value').textContent, gen);

    // Save with empty token (conserva la clave guardada)
    ctx.document.getElementById('drv-verif-enabled').checked = true;
    ctx.document.getElementById('drv-verif-url').value = 'https://script.google.com/macros/s/ABCDEFGHIJKLMNOPQRSTUVWX/exec';
    ctx.document.getElementById('drv-verif-token').value = '';
    const saved = await ctx.ui.saveDriveVerifierConfig();
    assert.equal(saved.enabled, true);
    assert.equal(calls[1].body.action, 'save');
    assert.equal(calls[1].body.token, '');
    assert.equal(calls[1].headers['X-Marsket-Auth'], 'MKT2.coord.tok');

    // Test connection escapes HTML in result box
    ctx.document.getElementById('drv-verif-test-doc').value = 'https://docs.google.com/document/d/1t5YdQXjPQrgeFUGtylsM8N89kq5s3oMY-58xtrvPQlw/edit';
    const tested = await ctx.ui.testDriveVerifierConnection();
    assert.equal(tested.status, 'OK_DOMAIN');
    const outHtml = ctx.document.getElementById('drv-verif-test-result').innerHTML;
    assert.ok(outHtml.includes('bg-emerald-950/60'));
    assert.ok(!outHtml.includes('<script>alert(1)</script>'));
    assert.ok(outHtml.includes('420 ms'));
});

test('A3: Contratos de seguridad en api/index.php, ausencia de UTF-8 BOM y llaves balanceadas', () => {
    for (const rel of ['api/index.php', 'js/ui-docente-management.js']) {
        const buf = fs.readFileSync(path.join(ROOT_DIR, rel));
        const hasBom = buf.length >= 3 && buf[0] === 0xEF && buf[1] === 0xBB && buf[2] === 0xBF;
        assert.equal(hasBom, false, `${rel} no debe contener UTF-8 BOM`);
    }

    const php = read('api/index.php');

    // Helpers obligatorios
    for (const fnName of [
        'isValidAppsScriptExecUrlServer',
        'extractGoogleDriveFileIdServer',
        'getDriveVerifierConfigServer',
        'saveDriveVerifierConfigServer',
        'callAppsScriptDriveVerifierServer'
    ]) {
        assert.ok(php.includes(`function ${fnName}(`), `Falta función ${fnName} en api/index.php`);
    }

    // Aislamiento de fila privada en SQLite
    assert.ok(php.includes("'_drive_verifier_config'"), 'Configuración debe guardarse en fila privada _drive_verifier_config');

    // Anti-SSRF estricto en cURL
    const fnStart = php.indexOf('function callAppsScriptDriveVerifierServer(');
    const fnEnd = php.indexOf('function externalizeBase64ImagesRecursive(');
    assert.ok(fnStart > 0 && fnEnd > fnStart);
    const fnBody = php.slice(fnStart, fnEnd);
    assert.ok(fnBody.includes('CURLOPT_FOLLOWLOCATION => false'), 'Debe desactivar seguimiento automático de redirecciones');
    assert.ok(fnBody.includes("'script.google.com', 'script.googleusercontent.com'"), 'Debe restringir hosts de redirección');
    assert.ok(fnBody.includes('resolveSafePublicHttpTargetServer'), 'Debe validar IP pública contra SSRF');
    assert.ok(fnBody.includes('$budgetMs = 4000;') && fnBody.includes('CURLOPT_TIMEOUT_MS'), 'Presupuesto global de timeout debe ser 4000 ms');

    // admin/drive-verifier exige Coordinación y no expone clave en claro
    const adminStart = php.indexOf("if ($endpoint === 'admin/drive-verifier')");
    const checkStart = php.indexOf("if ($endpoint === 'drive/check-access')");
    assert.ok(adminStart > 0 && checkStart > adminStart);
    const adminBlock = php.slice(adminStart, checkStart);
    assert.ok(adminBlock.includes("empty($auth['authorized']) || empty($auth['isCoordinator'])"));
    assert.ok(!adminBlock.includes("'token' => $"), 'admin/drive-verifier no debe devolver token en claro');
    assert.ok(!adminBlock.includes("'tokenEnc' =>"), 'admin/drive-verifier no debe devolver tokenEnc');

    // drive/check-access: autoriza docente o alumno (excluye anónimo y VIP), Zero-PII, caché solo positiva y fail-open
    const checkEnd = php.indexOf('// 404 para cualquier endpoint de API no reconocido', checkStart);
    assert.ok(checkEnd > checkStart);
    const checkBlock = php.slice(checkStart, checkEnd);
    assert.ok(checkBlock.includes("$isTeacherOrCoord = !empty($auth['isTeacher']) || !empty($auth['isCoordinator']);"));
    assert.ok(checkBlock.includes("$isStudent = !empty($auth['isStudent']) && !empty($auth['coId']);"));
    assert.ok(!checkBlock.includes('REMOTE_ADDR'), 'Zero-PII: no debe usar REMOTE_ADDR en drive/check-access');
    assert.ok(checkBlock.includes("if ($allowSubmit)"), 'Solo debe cachear respuestas positivas');
    assert.ok(checkBlock.includes("'status' => 'UNAVAILABLE'"));
    assert.ok(checkBlock.includes("'allowSubmit' => true"));

    // Balanceo de llaves y paréntesis en los dos bloques nuevos de PHP
    const checkBalance = (code, label) => {
        let braces = 0;
        let parens = 0;
        let inSingle = false;
        let inDouble = false;
        for (let i = 0; i < code.length; i++) {
            const ch = code[i];
            const prev = code[i - 1];
            if (inSingle) {
                if (ch === "'" && prev !== '\\') inSingle = false;
                continue;
            }
            if (inDouble) {
                if (ch === '"' && prev !== '\\') inDouble = false;
                continue;
            }
            if (ch === "'") { inSingle = true; continue; }
            if (ch === '"') { inDouble = true; continue; }
            if (ch === '/' && code[i + 1] === '/') {
                while (i < code.length && code[i] !== '\n') i++;
                continue;
            }
            if (ch === '{') braces++;
            else if (ch === '}') braces--;
            else if (ch === '(') parens++;
            else if (ch === ')') parens--;
        }
        assert.equal(braces, 0, `${label}: llaves desbalanceadas (${braces})`);
        assert.equal(parens, 0, `${label}: paréntesis desbalanceados (${parens})`);
    };
    checkBalance(fnBody, 'Helpers Drive Verifier');
    checkBalance(adminBlock + checkBlock, 'Endpoints Drive Verifier');
});
