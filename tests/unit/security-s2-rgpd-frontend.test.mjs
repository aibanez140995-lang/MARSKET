import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createMarsketContext } from '../helpers/marsket-vm.mjs';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT_DIR = path.resolve(__dirname, '../..');

function readUtf8(rel) {
    return fs.readFileSync(path.join(ROOT_DIR, rel), 'utf8');
}

function extractBlock(src, marker, len = 10000) {
    const idx = src.indexOf(marker);
    assert.ok(idx !== -1, `No se encontró el bloque: ${marker}`);
    return src.slice(idx, idx + len);
}

test('SEC-07: updatedAt acotado al reloj servidor y prevalencia de estados terminales docentes en specialItemRequests', () => {
    const php = readUtf8('api/index.php');
    assert.ok(php.includes('// SEC-07: prevalencia incondicional de estados terminales docentes en specialItemRequests'));
    assert.ok(php.includes("'updatedAt' => \$nowFtStuMs"));
    assert.ok(php.includes("'updatedAt' => \$srvNowStudentMs"));
    assert.ok(php.includes('$smMatch[\'updatedAt\'] = $srvNowStudentMs;'));
    assert.ok(!php.includes("$smMatch['updatedAt'] = max((int)($smMatch['updatedAt'] ?? 0), (int)($im['updatedAt'] ?? 0));"));
    assert.ok(!php.includes("'date' => substr(trim((string)($im['date'] ?? date('d/m/Y, H:i:s'))), 0, 40),"));
});

test('SEC-08: CREATE_B2C_ORDER ignora orderId de no-COORD y UPDATE_MARKETING aplica whitelist + motivos cerrados + Drive', () => {
    const php = readUtf8('api/index.php');
    const b2cBlock = extractBlock(php, "case 'CREATE_B2C_ORDER':", 6500);
    assert.ok(b2cBlock.includes("$ordId = \$isCoord ? trim((string)(\$inner['orderId'] ?? '')) : '';"));

    const mktBlock = extractBlock(php, "case 'UPDATE_MARKETING':", 24000);
    assert.ok(mktBlock.includes('$MKT_STD_ACTIONS_ALLOWED'));
    assert.ok(mktBlock.includes("'INVALID_MKT_ACTION_TYPE'"));
    assert.ok(mktBlock.includes('$CEO_MKT_RETURN_REASONS_ALLOWED'));
    assert.ok(mktBlock.includes("'INVALID_MKT_RETURN_REASON'"));
    assert.ok(mktBlock.includes('isValidDriveUrlServer($daRetUrlCand)'));
});

test('SEC-10: moderation/report es Zero-PII, aplica rate-limit 429 y purga > 30 días', () => {
    const php = readUtf8('api/index.php');
    const modBlock = extractBlock(php, "if (\$endpoint === 'moderation/report')", 3000);
    assert.ok(modBlock.includes('DELETE FROM moderation_alerts WHERE timestamp < :cutoff'));
    assert.ok(modBlock.includes("'MODERATION_RATE_LIMITED'"));
    assert.ok(modBlock.includes('[REDACTADO_LOPD] len='));
    assert.ok(modBlock.includes("'[FILTRO:' . \$safeModCat . ']'"));

    const uiCore = readUtf8('js/ui-core.js');
    const recBlock = extractBlock(uiCore, 'recordSecurityIncident(', 1800);
    assert.ok(recBlock.includes("offending_text: '[REDACTADO_LOPD]'"));
    assert.ok(!recBlock.includes('offending_text: offendingText'));
});

test('SEC-11: sanitizeStateForClient elimina auxRoleRequest.pin incondicionalmente y fetchAdminCredentials lo hidrata para Coordinación', () => {
    const php = readUtf8('api/index.php');
    const sanBlock = extractBlock(php, 'function sanitizeStateForClient(', 12500);
    assert.ok(sanBlock.includes("if (isset(\$co['auxRoleRequest']) && is_array(\$co['auxRoleRequest'])) {\n                    unset(\$co['auxRoleRequest']['pin']);\n                }"));
    assert.ok(!sanBlock.includes("if (!\$includeContestDraft && isset(\$co['auxRoleRequest'])"));

    const stateJs = readUtf8('js/state.js');
    const fetchCredsBlock = extractBlock(stateJs, 'async fetchAdminCredentials(', 5000);
    assert.ok(fetchCredsBlock.includes('sCred.auxRoleRequest'), 'fetchAdminCredentials debe hidratar auxRoleRequest.pin desde /api/admin/credentials');
    assert.ok(fetchCredsBlock.includes("ui.adminTab === 'dash'"), 'fetchAdminCredentials debe refrescar dash para mostrar el PIN solicitado');
});

test('SEC-12: ui.clearAllSessionState() purga cachés RAM, ventana compañera y temporizadores; invocado en logout y revokeSession', () => {
    const ctx = createMarsketContext();
    const { ui } = ctx;
    let companionClosed = false;
    ui._lastContestDocHtml = '<div>secret</div>';
    ui._lastCatalogDocHtml = '<div>cat</div>';
    ui._adminVipTelemetry = { x: 1 };
    ui._adminNewsTelemetryItems = [1];
    ui._rubricEditorState = { a: 1 };
    ui._evalDrafts = { k: 1 };
    ui._pendingCustomDrafts = { p: 1 };
    ui._pendingCredentialsPrintHtml = '<div>PIN</div>';
    ui._rubricCompanionWin = { closed: false, close() { companionClosed = true; } };

    ui.clearAllSessionState();
    assert.equal(ui._lastContestDocHtml, null);
    assert.equal(ui._lastCatalogDocHtml, null);
    assert.equal(ui._adminVipTelemetry, null);
    assert.equal(ui._adminNewsTelemetryItems, null);
    assert.equal(ui._rubricEditorState, null);
    assert.equal(Object.keys(ui._evalDrafts).length, 0);
    assert.equal(Object.keys(ui._pendingCustomDrafts).length, 0);
    assert.equal(ui._pendingCredentialsPrintHtml, null);
    assert.equal(ui._rubricCompanionWin, null);
    assert.equal(companionClosed, true);

    assert.ok(readUtf8('js/auth.js').includes('ui.clearAllSessionState()'));
    const stateJs = readUtf8('js/state.js');
    assert.ok(stateJs.includes('ui.clearAllSessionState()'));
    assert.ok(extractBlock(stateJs, 'revokeSession(reason)', 1500).includes('DEFAULT_STATE'));
});

test('SEC-13: todos los popups window.open(\'\', \'_blank\') desacoplan opener = null', () => {
    const files = [
        'js/ui-core.js',
        'js/ui-docente-contest.js',
        'js/ui-docente-core.js',
        'js/ui-docente-eval.js',
        'js/ui-docente-management.js',
        'js/ui-print-newspaper.js'
    ];
    for (const f of files) {
        const src = readUtf8(f);
        const openCount = (src.match(/window\.open\('', '_blank'/g) || []).length;
        const openerNullCount = (src.match(/\.opener = null/g) || []).length;
        assert.ok(openCount > 0, `${f} debe contener al menos un window.open`);
        assert.ok(openerNullCount >= openCount, `${f}: ${openerNullCount} opener=null < ${openCount} window.open`);
    }
});

test('SEC-14 + previewNanoBananaUrl: getDeliverableTemplateUrl bloquea esquemas inseguros, renderDocTemplateBtn escapa y loadProxiedPreviewImage existe', () => {
    const ctx = createMarsketContext();
    const { ui, state } = ctx;
    state.data = state.data || {};
    state.data.config = state.data.config || {};
    state.data.config.deliverableSchedule = {
        DOC_TEST_XSS: { guideDocUrl: 'javascript:alert(1)' }
    };
    assert.equal(ui.getDeliverableTemplateUrl('DOC_TEST_XSS'), '');
    assert.equal(ui.renderDocTemplateBtn('DOC_TEST_XSS', '<img src=x onerror=alert(1)>'), '');

    state.data.config.deliverableSchedule.DOC_TEST_OK = {
        guideDocUrl: 'https://docs.google.com/document/d/1AbCdEfGhIjKlMnOpQrStUvWxYz/edit'
    };
    const btnHtml = ui.renderDocTemplateBtn('DOC_TEST_OK', '<b>Guía</b>');
    assert.ok(btnHtml.includes('&lt;b&gt;Guía&lt;/b&gt;'), 'customLabel debe ir escapado');
    assert.ok(!btnHtml.includes('<b>Guía</b>'));

    const empCore = readUtf8('js/ui-empresa-core.js');
    assert.ok(empCore.includes('async loadProxiedPreviewImage(imgEl)'));
    assert.ok(empCore.includes('ui.loadProxiedPreviewImage(this)'));
});
