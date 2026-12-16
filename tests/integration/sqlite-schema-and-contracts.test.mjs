// tests/integration/sqlite-schema-and-contracts.test.mjs
// Pruebas de integración sobre el esquema real SQLite (node:sqlite), la BD local descargada y contratos críticos PHP.

import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { ROOT_DIR } from '../helpers/marsket-vm.mjs';

const EXPECTED_TABLES = [
    'state',
    'company_state',
    'moderation_alerts',
    'news_views',
    'news_cache',
    'state_meta',
    'orbita_reads',
    'bitacora_ia_urls'
];

test('Esquema SQLite en memoria (réplica exacta de api/db.php): 8 tablas, UTF-8, json_extract y PKs compuestas', () => {
    const db = new DatabaseSync(':memory:');
    try {
        db.exec(`
            CREATE TABLE IF NOT EXISTS state (
                id TEXT PRIMARY KEY,
                data TEXT NOT NULL,
                updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
            );
            CREATE TABLE IF NOT EXISTS company_state (
                company_id VARCHAR(100) PRIMARY KEY,
                data LONGTEXT NOT NULL,
                version INT NOT NULL DEFAULT 1,
                updated_at BIGINT NOT NULL
            );
            CREATE TABLE IF NOT EXISTS moderation_alerts (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                team_id TEXT,
                student_alias TEXT,
                offending_text TEXT,
                matched_term TEXT,
                timestamp TEXT
            );
            CREATE TABLE IF NOT EXISTS news_views (
                article_id TEXT PRIMARY KEY,
                views INTEGER NOT NULL DEFAULT 0,
                vip_views INTEGER NOT NULL DEFAULT 0,
                updated_at INTEGER NOT NULL
            );
            CREATE TABLE IF NOT EXISTS news_cache (
                cache_key TEXT PRIMARY KEY,
                payload LONGTEXT NOT NULL,
                updated_at INTEGER NOT NULL
            );
            CREATE TABLE IF NOT EXISTS state_meta (
                id TEXT PRIMARY KEY,
                version INTEGER NOT NULL DEFAULT 1,
                last_updated INTEGER NOT NULL DEFAULT 0,
                config_updated_at INTEGER NOT NULL DEFAULT 0,
                shared_updated_at INTEGER NOT NULL DEFAULT 0,
                reset_epoch INTEGER NOT NULL DEFAULT 0
            );
            CREATE TABLE IF NOT EXISTS orbita_reads (
                article_id TEXT NOT NULL,
                company_id TEXT NOT NULL,
                role TEXT NOT NULL,
                phase TEXT NOT NULL DEFAULT 'II',
                read_at INTEGER NOT NULL,
                PRIMARY KEY (article_id, company_id, role)
            );
            CREATE TABLE IF NOT EXISTS bitacora_ia_urls (
                company_id TEXT NOT NULL,
                normalized_url TEXT NOT NULL,
                prompt_id TEXT NOT NULL,
                created_at INTEGER NOT NULL,
                PRIMARY KEY (company_id, normalized_url)
            );
        `);

        const tables = db.prepare("SELECT name FROM sqlite_master WHERE type='table'").all().map((r) => r.name);
        for (const t of EXPECTED_TABLES) {
            assert.equal(tables.includes(t), true, `Falta la tabla ${t}`);
        }

        const payload = JSON.stringify({ name: 'Cohete Órbita 🚀', balance: 2322.5 });
        db.prepare('INSERT INTO company_state (company_id, data, version, updated_at) VALUES (?, ?, ?, ?)')
            .run('CO-TEST', payload, 1, Date.now());

        const extracted = db.prepare("SELECT json_extract(data, '$.name') AS n, json_extract(data, '$.balance') AS b FROM company_state WHERE company_id = ?")
            .get('CO-TEST');
        assert.equal(extracted.n, 'Cohete Órbita 🚀');
        assert.equal(extracted.b, 2322.5);

        // Unicidad en bitacora_ia_urls
        db.prepare('INSERT INTO bitacora_ia_urls (company_id, normalized_url, prompt_id, created_at) VALUES (?, ?, ?, ?)')
            .run('CO-TEST', 'https://docs.google.com/document/d/1abc', 'P1', 1000);
        assert.throws(() => {
            db.prepare('INSERT INTO bitacora_ia_urls (company_id, normalized_url, prompt_id, created_at) VALUES (?, ?, ?, ?)')
                .run('CO-TEST', 'https://docs.google.com/document/d/1abc', 'P2', 1001);
        }, /UNIQUE|PRIMARY KEY/i);
    } finally {
        db.close();
    }
});

test('Base de datos descargada de CDMON (si existe localmente) contiene todas las tablas y registros válidos', (t) => {
    const dbPath = path.join(ROOT_DIR, 'data', 'marsket_cdmon.sqlite');
    if (!fs.existsSync(dbPath)) {
        t.skip('data/marsket_cdmon.sqlite no descargado localmente');
        return;
    }

    const dbUri = 'file:///' + dbPath.replace(/\\/g, '/').replace(/^\/+/, '') + '?immutable=1';
    const db = new DatabaseSync(dbUri, { readOnly: true });
    try {
        const tables = db.prepare("SELECT name FROM sqlite_master WHERE type='table'").all().map((r) => r.name);
        for (const tName of EXPECTED_TABLES) {
            assert.equal(tables.includes(tName), true, `La BD de CDMON debe incluir la tabla ${tName}`);
        }
        const coCount = db.prepare('SELECT COUNT(*) AS c FROM company_state').get().c;
        const stateCount = db.prepare('SELECT COUNT(*) AS c FROM state').get().c;
        assert.equal(coCount > 0, true, 'company_state debe tener al menos 1 startup');
        assert.equal(stateCount > 0, true, 'state debe tener registros');
    } finally {
        db.close();
    }
});

test('Contratos críticos en api/index.php: aislamiento HR confidencial y endpoints atómicos presentes', () => {
    const phpIndex = fs.readFileSync(path.join(ROOT_DIR, 'api/index.php'), 'utf8');
    assert.equal(phpIndex.includes("unset(\$co['inactivityReports']);"), true, 'sanitizeStateForClient debe ocultar inactivityReports');
    assert.equal(phpIndex.includes("unset(\$co['authVault'], \$co['roles'], \$co['accessCode']);"), true);
    for (const route of ['/api/orbita/save', '/api/config/update', '/api/contest/save', '/api/company/']) {
        assert.equal(phpIndex.includes(route), true, `Falta ruta atómica ${route} en api/index.php`);
    }
});

test('Contratos DOC_11 en servidor: acciones atómicas de marca, $evalTriggers, $bumpSharedAct y $studentUsefulTriggers', () => {
    const phpIndex = fs.readFileSync(path.join(ROOT_DIR, 'api/index.php'), 'utf8');
    const phpGam = fs.readFileSync(path.join(ROOT_DIR, 'api/gamification.php'), 'utf8');

    for (const act of [
        "case 'SUBMIT_BRAND_PROPOSAL':",
        "case 'WITHDRAW_BRAND_PROPOSAL':",
        "case 'ENDORSE_BRAND_PROPOSAL':",
        "case 'RETURN_BRAND_PROPOSAL':",
        "case 'COORDINATOR_DECIDE_BRAND':"
    ]) {
        assert.equal(phpIndex.includes(act), true, `Falta ${act} en api/index.php`);
    }

    const evalTriggersMatch = phpIndex.match(/\$evalTriggers\s*=\s*\[([^\]]+)\]/);
    assert.ok(evalTriggersMatch, 'Debe existir $evalTriggers en api/index.php');
    for (const trig of ['SUBMIT_BRAND_PROPOSAL', 'ENDORSE_BRAND_PROPOSAL', 'RETURN_BRAND_PROPOSAL', 'COORDINATOR_DECIDE_BRAND']) {
        assert.equal(evalTriggersMatch[1].includes(`'${trig}'`), true, `Falta ${trig} en $evalTriggers`);
    }

    const bumpMatch = phpIndex.match(/\$bumpSharedAct\s*=\s*in_array\(\$action,\s*\[([^\]]+)\]/);
    assert.ok(bumpMatch, 'Debe existir $bumpSharedAct en api/index.php');
    assert.equal(bumpMatch[1].includes("'ENDORSE_BRAND_PROPOSAL'"), true, 'ENDORSE_BRAND_PROPOSAL debe estar en $bumpSharedAct');

    const usefulMatch = phpGam.match(/\$studentUsefulTriggers\s*=\s*\[([^\]]+)\]/);
    assert.ok(usefulMatch, 'Debe existir $studentUsefulTriggers en api/gamification.php');
    for (const trig of ['SUBMIT_BRAND_PROPOSAL', 'ENDORSE_BRAND_PROPOSAL', 'RETURN_BRAND_PROPOSAL', 'UPDATE_CART', 'UPDATE_BOM']) {
        assert.equal(usefulMatch[1].includes(`'${trig}'`), true, `Falta ${trig} en $studentUsefulTriggers`);
    }
});

test('Contratos Tanda 6 en servidor: UPDATE_CART, UPDATE_BOM, MARK_MEDALS_SEEN y blindaje GENERIC_PATCH', () => {
    const phpIndex = fs.readFileSync(path.join(ROOT_DIR, 'api/index.php'), 'utf8');
    for (const act of [
        "case 'UPDATE_CART':",
        "case 'UPDATE_BOM':",
        "case 'MARK_MEDALS_SEEN':"
    ]) {
        assert.equal(phpIndex.includes(act), true, `Falta ${act} en api/index.php`);
    }
    assert.equal(phpIndex.includes("mergeMedalsSeenByRoleServer"), true, 'Debe existir mergeMedalsSeenByRoleServer');
    assert.equal(
        phpIndex.includes("\$coT['medalsSeenByRole'] = [];") || phpIndex.includes("\$coT['medalsSeenByRole'] = new \\stdClass();"),
        true,
        'resetTestCompany debe limpiar medalsSeenByRole'
    );
    assert.equal(phpIndex.includes("if (!\$isCoord && (!\$isStudentOfCompany || \$effectiveRole !== 'CEO' || isset(\$inner['cart']) || isset(\$inner['bom'])))"), true, 'GENERIC_PATCH debe restringir cart/bom a COORD_*');
});

test('Contratos Tanda 7 en servidor: api/contracts.php, triggers, reconcile-contracts y deploy', () => {
    const phpContracts = fs.readFileSync(path.join(ROOT_DIR, 'api/contracts.php'), 'utf8');
    const phpIndex = fs.readFileSync(path.join(ROOT_DIR, 'api/index.php'), 'utf8');
    const deployJs = fs.readFileSync(path.join(ROOT_DIR, 'tools/deploy-cdmon.mjs'), 'utf8');

    for (const cid of [
        'F1-C02', 'F1-C03', 'F1-C04',
        'F2-C01', 'F2-C02', 'F2-C03', 'F2-C04',
        'F3-C01', 'F3-C03', 'F3-C05',
        'F4-C01', 'F4-C02', 'F4-C03', 'F4-C04', 'F4-C05'
    ]) {
        assert.equal(phpContracts.includes(`case '${cid}':`), true, `Falta ${cid} en api/contracts.php`);
    }
    assert.equal(phpContracts.includes('TX-AUTO-CTR-'), true, 'Debe usar ID determinista idempotente TX-AUTO-CTR-');
    assert.equal(phpContracts.includes("\$status !== 'EN_CURSO' || !empty(\$cRecord['settledAt'])"), true, 'Debe respetar contratos ya dictaminados');
    assert.equal(phpContracts.includes('$score >= 5.0'), true, 'F2-C04 debe aprobar con >= 5.0');

    assert.equal(phpIndex.includes("require_once __DIR__ . '/contracts.php';"), true);
    assert.equal(phpIndex.includes("endpoint === 'admin/reconcile-contracts'"), true);
    assert.equal(phpIndex.includes("'autoSettledContracts' => $autoSettledContracts"), true);
    assert.equal(deployJs.includes("'api/contracts.php'"), true);
});
