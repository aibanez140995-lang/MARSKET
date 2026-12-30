<?php
// api/db.php
// Capa de Persistencia SQLite3 (PDO) en modo WAL para Hosting CDMON (v2.0.114)

declare(strict_types=1);

const MARS_VAULT_KEY = 'MARS_AEE_2026_SECRET_KEY';
const MARS_TEACHER_MASTER_CODE = 'KetMars02';

/**
 * Cifra una cadena con XOR simétrico y prefijo VLT_ (idéntico a la especificación JS)
 */
function encodeSecret(?string $str, string $key = MARS_VAULT_KEY): string {
    if ($str === null || $str === '') {
        return '';
    }
    $s = (string)$str;
    $res = '';
    $kLen = strlen($key);
    for ($i = 0; $i < strlen($s); $i++) {
        $res .= chr(ord($s[$i]) ^ ord($key[$i % $kLen]));
    }
    return 'VLT_' . base64_encode($res);
}

/**
 * Descifra una cadena VLT_ usando XOR con MARS_VAULT_KEY
 */
function decodeSecret(?string $enc, string $key = MARS_VAULT_KEY): string {
    if (!$enc || !is_string($enc)) {
        return '';
    }
    if (strpos($enc, 'VLT_') !== 0) {
        return $enc;
    }
    $b64 = substr($enc, 4);
    $raw = base64_decode($b64, true);
    if ($raw === false) {
        return '';
    }
    $res = '';
    $kLen = strlen($key);
    for ($i = 0; $i < strlen($raw); $i++) {
        $res .= chr(ord($raw[$i]) ^ ord($key[$i % $kLen]));
    }
    return $res;
}

/**
 * Obtiene la conexión PDO a SQLite con configuración de alta concurrencia WAL (180 alumnos)
 */
function base64UrlEncodeStr(string $raw): string {
    return rtrim(strtr(base64_encode($raw), '+/', '-_'), '=');
}

function base64UrlDecodeStr(string $b64): string {
    $pad = strlen($b64) % 4;
    if ($pad > 0) {
        $b64 .= str_repeat('=', 4 - $pad);
    }
    $res = base64_decode(strtr($b64, '-_', '+/'), true);
    return $res === false ? '' : $res;
}

/**
 * Obtiene o inicializa el secreto HMAC-SHA256 privado del servidor en SQLite (nunca expuesto por API)
 */
function getServerSigningSecret(PDO $pdo): string {
    static $cached = null;
    if ($cached !== null && $cached !== '') {
        return $cached;
    }
    try {
        $stmt = $pdo->query("SELECT data FROM state WHERE id = '_server_hmac_secret'");
        $row = $stmt ? $stmt->fetch() : null;
        if ($stmt) $stmt->closeCursor();
        if ($row && !empty($row['data']) && strlen((string)$row['data']) >= 32) {
            $cached = (string)$row['data'];
            return $cached;
        }
        $generated = bin2hex(random_bytes(32));
        $ins = $pdo->prepare("INSERT OR IGNORE INTO state (id, data, updated_at) VALUES ('_server_hmac_secret', :sec, CURRENT_TIMESTAMP)");
        $ins->execute([':sec' => $generated]);
        $stmt2 = $pdo->query("SELECT data FROM state WHERE id = '_server_hmac_secret'");
        $row2 = $stmt2 ? $stmt2->fetch() : null;
        if ($stmt2) $stmt2->closeCursor();
        $cached = ($row2 && !empty($row2['data'])) ? (string)$row2['data'] : $generated;
        return $cached;
    } catch (\Throwable $e) {
        return hash('sha256', MARS_VAULT_KEY . '|' . __DIR__);
    }
}

/**
 * Emite un token de sesión firmado HMAC-SHA256 (formato MKT2.<payload>.<sig>)
 */
function issueSignedSessionToken(PDO $pdo, array $claims): string {
    $now = time();
    $payload = array_merge([
        'ver' => 2,
        'iat' => $now,
        'exp' => $now + 43200
    ], $claims);
    $b64Payload = base64UrlEncodeStr((string)json_encode($payload, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES));
    $secret = getServerSigningSecret($pdo);
    $sig = hash_hmac('sha256', $b64Payload, $secret, true);
    return 'MKT2.' . $b64Payload . '.' . base64UrlEncodeStr($sig);
}

/**
 * Verifica firma HMAC-SHA256 y expiración de un token MKT2
 */
function verifySignedSessionToken(PDO $pdo, string $token): ?array {
    if (strpos($token, 'MKT2.') !== 0) {
        return null;
    }
    $parts = explode('.', $token);
    if (count($parts) !== 3 || $parts[1] === '' || $parts[2] === '') {
        return null;
    }
    $secret = getServerSigningSecret($pdo);
    $expectedSig = base64UrlEncodeStr(hash_hmac('sha256', $parts[1], $secret, true));
    if (!hash_equals($expectedSig, $parts[2])) {
        return null;
    }
    $decodedJson = base64UrlDecodeStr($parts[1]);
    if ($decodedJson === '') {
        return null;
    }
    $claims = json_decode($decodedJson, true);
    if (!is_array($claims) || empty($claims['exp']) || (int)$claims['exp'] < time()) {
        return null;
    }
    return $claims;
}

function getDatabaseConnection(): PDO {
    static $pdo = null;
    if ($pdo !== null) {
        return $pdo;
    }

    $dataDir = dirname(__DIR__) . '/data';
    if (!is_dir($dataDir)) {
        @mkdir($dataDir, 0755, true);
    }

    // Asegurar protección del directorio de datos mediante .htaccess
    $dataHtaccess = $dataDir . '/.htaccess';
    if (!file_exists($dataHtaccess)) {
        @file_put_contents($dataHtaccess, "<IfModule mod_authz_core.c>\n    Require all denied\n</IfModule>\n<IfModule !mod_authz_core.c>\n    Order allow,deny\n    Deny from all\n</IfModule>\n");
    }

    $dbPath = $dataDir . '/marsket.sqlite';
    $isNewDb = !file_exists($dbPath);

    $pdo = new PDO('sqlite:' . $dbPath, null, null, [
        PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION,
        PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
        PDO::ATTR_TIMEOUT => 10
    ]);

    // Concurrencia crítica: Pragmas para soporte de 180 alumnos concurrentes en CDMON
    $pdo->exec("PRAGMA busy_timeout = 10000;");
    $curJournalMode = strtolower((string)($pdo->query("PRAGMA journal_mode;")->fetchColumn() ?: ''));
    if ($isNewDb || $curJournalMode !== 'wal') { $pdo->exec("PRAGMA journal_mode = WAL;"); $pdo->exec("PRAGMA wal_autocheckpoint = 1000;"); }
    $pdo->exec("PRAGMA synchronous = NORMAL;");
    $pdo->exec("PRAGMA foreign_keys = ON;");
    $pdo->exec("PRAGMA temp_store = MEMORY;");
    
    if ($isNewDb) {
        // Auto-creación de tablas solo si la BD es nueva
        $pdo->exec("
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
        ");
    }

    $userVersion = (int)($pdo->query("PRAGMA user_version;")->fetchColumn() ?: 0);
    if ($isNewDb || $userVersion < 1131) {
    // Tabla analítica independiente para «Las 10 más leídas» de Órbita. (idempotente fuera de $isNewDb; no toca state.version)
    $pdo->exec("
        CREATE TABLE IF NOT EXISTS news_views (
            article_id TEXT PRIMARY KEY,
            views INTEGER NOT NULL DEFAULT 0,
            updated_at INTEGER NOT NULL
        );
    ");

    // Inicialización del estado base virgen o migración puntual sin leer todo el JSON en cada petición
    $stmt = $pdo->query("SELECT json_extract(data, '$.config.catalogBaselineVersion') AS cat_ver FROM state WHERE id = 'current'");
    $row = $stmt ? $stmt->fetch() : null;
    if (!$row) {
        seedInitialState($pdo);
    } elseif ((int)($row['cat_ver'] ?? 0) < 1131) {
        $stateStmt = $pdo->query("SELECT data FROM state WHERE id = 'current'");
        $stateRow = $stateStmt->fetch();
        if ($stateRow && !empty($stateRow['data'])) {
            $st = json_decode($stateRow['data'], true);
            if (is_array($st)) {
                $catVer = (int)($st['config']['catalogBaselineVersion'] ?? 0);
                if ($catVer < 1131) {
                    $st['config']['catalogBaselineVersion'] = 1131;
                    $st['catalog'] = getOfficialCatalogDefinition();
                    $updateStmt = $pdo->prepare("UPDATE state SET data = :data, updated_at = CURRENT_TIMESTAMP WHERE id = 'current'");
                    $updateStmt->execute([':data' => json_encode($st, JSON_UNESCAPED_UNICODE)]);
                }
            }
        }
    }

        $pdo->exec("PRAGMA user_version = 1131;");
    }

    if ($isNewDb || $userVersion < 1132) {
        $pdo->exec("
            CREATE TABLE IF NOT EXISTS news_cache (
                cache_key TEXT PRIMARY KEY,
                payload LONGTEXT NOT NULL,
                updated_at INTEGER NOT NULL
            );
            CREATE TABLE IF NOT EXISTS news_views (
                article_id TEXT PRIMARY KEY,
                views INTEGER NOT NULL DEFAULT 0,
                vip_views INTEGER NOT NULL DEFAULT 0,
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
        ");
        try {
            $pdo->exec("ALTER TABLE news_views ADD COLUMN vip_views INTEGER NOT NULL DEFAULT 0");
        } catch (\Throwable $e) {}
        $pdo->exec("PRAGMA user_version = 1132;");
    }

    if ($isNewDb || $userVersion < 1133) {
        $pdo->exec("
            CREATE TABLE IF NOT EXISTS orbita_reads (
                article_id TEXT NOT NULL,
                company_id TEXT NOT NULL,
                role TEXT NOT NULL,
                phase TEXT NOT NULL DEFAULT 'II',
                read_at INTEGER NOT NULL,
                PRIMARY KEY (article_id, company_id, role)
            );
            CREATE INDEX IF NOT EXISTS idx_orbita_reads_co ON orbita_reads(company_id);
            CREATE TABLE IF NOT EXISTS bitacora_ia_urls (
                company_id TEXT NOT NULL,
                normalized_url TEXT NOT NULL,
                prompt_id TEXT NOT NULL,
                created_at INTEGER NOT NULL,
                PRIMARY KEY (company_id, normalized_url)
            );
        ");
        $pdo->exec("PRAGMA user_version = 1133;");
    }

    if ($isNewDb || $userVersion < 1140) {
        try {
            $pdo->exec("ALTER TABLE orbita_reads ADD COLUMN phase TEXT NOT NULL DEFAULT 'II'");
        } catch (\Throwable $e) {}
        $pdo->exec("CREATE INDEX IF NOT EXISTS idx_orbita_reads_co_phase ON orbita_reads(company_id, phase);");
        $pdo->exec("PRAGMA user_version = 1140;");
    }

    if ($isNewDb || $userVersion < 1141) {
        $pdo->exec("
            CREATE TABLE IF NOT EXISTS peer_evaluations (
                company_id TEXT NOT NULL,
                phase TEXT NOT NULL,
                rater_role TEXT NOT NULL,
                target_role TEXT NOT NULL,
                score INTEGER NOT NULL,
                reason_code TEXT DEFAULT NULL,
                is_mvp INTEGER NOT NULL DEFAULT 0,
                created_at INTEGER NOT NULL,
                PRIMARY KEY (company_id, phase, rater_role, target_role)
            );
            CREATE INDEX IF NOT EXISTS idx_peer_eval_phase_co ON peer_evaluations(phase, company_id);
        ");
        $pdo->exec("PRAGMA user_version = 1141;");
    }

    if ($isNewDb || $userVersion < 1142) {
        $pdo->exec("
            CREATE TABLE IF NOT EXISTS stock_sessions (
                scope TEXT NOT NULL,
                session_seq INTEGER NOT NULL,
                session_key TEXT NOT NULL,
                cutoff_ms INTEGER NOT NULL,
                executed_at INTEGER NOT NULL,
                status TEXT NOT NULL DEFAULT 'EXECUTED',
                phase TEXT NOT NULL DEFAULT 'III',
                prices_json TEXT NOT NULL,
                meta_json TEXT NOT NULL,
                PRIMARY KEY (scope, session_key),
                UNIQUE (scope, session_seq)
            );
            CREATE INDEX IF NOT EXISTS idx_stock_sessions_scope_seq ON stock_sessions(scope, session_seq DESC);

            CREATE TABLE IF NOT EXISTS stock_portfolios (
                scope TEXT NOT NULL,
                investor_id TEXT NOT NULL,
                investor_kind TEXT NOT NULL,
                company_id TEXT DEFAULT NULL,
                role_key TEXT DEFAULT NULL,
                display_label TEXT NOT NULL,
                class_group TEXT NOT NULL DEFAULT '',
                cash_usd REAL NOT NULL DEFAULT 1000.0,
                holdings_json TEXT NOT NULL DEFAULT '{}',
                executed_buys INTEGER NOT NULL DEFAULT 0,
                active_sessions INTEGER NOT NULL DEFAULT 0,
                ui_enabled INTEGER NOT NULL DEFAULT 0,
                welcome_seen INTEGER NOT NULL DEFAULT 0,
                updated_at INTEGER NOT NULL DEFAULT 0,
                PRIMARY KEY (scope, investor_id)
            );
            CREATE INDEX IF NOT EXISTS idx_stock_portfolios_scope_kind ON stock_portfolios(scope, investor_kind);

            CREATE TABLE IF NOT EXISTS stock_orders (
                id TEXT NOT NULL,
                scope TEXT NOT NULL,
                investor_id TEXT NOT NULL,
                investor_kind TEXT NOT NULL,
                company_id TEXT NOT NULL,
                side TEXT NOT NULL,
                amount_usd REAL DEFAULT NULL,
                qty_req INTEGER DEFAULT NULL,
                status TEXT NOT NULL DEFAULT 'PENDING',
                session_key TEXT DEFAULT NULL,
                exec_price REAL DEFAULT NULL,
                exec_qty INTEGER DEFAULT NULL,
                fee_usd REAL DEFAULT NULL,
                refund_usd REAL DEFAULT NULL,
                note TEXT DEFAULT NULL,
                created_at INTEGER NOT NULL,
                executed_at INTEGER DEFAULT NULL,
                PRIMARY KEY (id)
            );
            CREATE INDEX IF NOT EXISTS idx_stock_orders_scope_status ON stock_orders(scope, status, created_at ASC);
            CREATE INDEX IF NOT EXISTS idx_stock_orders_investor ON stock_orders(scope, investor_id, created_at DESC);
        ");
        $pdo->exec("PRAGMA user_version = 1142;");
    }

    if ($isNewDb || $userVersion < 1143) {
        $pdo->exec("
            CREATE TABLE IF NOT EXISTS stock_guests (
                id TEXT PRIMARY KEY,
                code TEXT NOT NULL UNIQUE,
                alias TEXT NOT NULL,
                pin_hash TEXT NOT NULL,
                active INTEGER NOT NULL DEFAULT 1,
                revoked_at INTEGER DEFAULT NULL,
                token_version INTEGER NOT NULL DEFAULT 1,
                created_at INTEGER NOT NULL,
                updated_at INTEGER NOT NULL
            );
            CREATE UNIQUE INDEX IF NOT EXISTS idx_stock_guests_code ON stock_guests(code);
        ");
        $pdo->exec("PRAGMA user_version = 1143;");
    }

    return $pdo;
}

/**
 * Catálogo Oficial Maestro de MARS-KET OS (24 artículos en 6 categorías técnicas)
 */
function getOfficialCatalogDefinition(): array {
    return [
        ['id' => 'F01', 'name' => 'Botella de 500 ml', 'price' => 97.0, 'unit' => 'Unidad', 'category' => 'Cuerpo del Cohete (Estructura Principal)', 'origin' => 'España'],
        ['id' => 'F02', 'name' => 'Botella de 1 L', 'price' => 120.0, 'unit' => 'Unidad', 'category' => 'Cuerpo del Cohete (Estructura Principal)', 'origin' => 'España'],
        ['id' => 'F03', 'name' => 'Botella de 1,5 L', 'price' => 165.0, 'unit' => 'Unidad', 'category' => 'Cuerpo del Cohete (Estructura Principal)', 'origin' => 'Portugal'],
        ['id' => 'F04', 'name' => 'Botella de 2 L', 'price' => 200.0, 'unit' => 'Unidad', 'category' => 'Cuerpo del Cohete (Estructura Principal)', 'origin' => 'Italia'],
        ['id' => 'P01', 'name' => 'Bicarbonato de Sodio', 'price' => 10.0, 'unit' => 'Gramo', 'category' => 'Propulsión y Reactivos', 'origin' => 'España'],
        ['id' => 'P02', 'name' => 'Vinagre', 'price' => 5.0, 'unit' => '10 ml', 'category' => 'Propulsión y Reactivos', 'origin' => 'España'],
        ['id' => 'A01', 'name' => 'Cartulina (Aletas)', 'price' => 15.0, 'unit' => 'Unidad', 'category' => 'Aerodinámica', 'origin' => 'España'],
        ['id' => 'A02', 'name' => 'Cartón Básico', 'price' => 30.0, 'unit' => 'Unidad', 'category' => 'Aerodinámica', 'origin' => 'Portugal'],
        ['id' => 'A03', 'name' => 'Aletas de Plástico', 'price' => 45.0, 'unit' => 'Unidad', 'category' => 'Aerodinámica', 'origin' => 'Alemania'],
        ['id' => 'A04', 'name' => 'Aletas de PVC Rígido', 'price' => 85.0, 'unit' => 'Unidad', 'category' => 'Aerodinámica', 'origin' => 'Polonia'],
        ['id' => 'A05', 'name' => 'Suplemento: Plastificado de Aletas', 'price' => 5.0, 'unit' => 'Unidad', 'category' => 'Aerodinámica', 'origin' => 'España'],
        ['id' => 'O01', 'name' => 'Punta de Cartulina', 'price' => 25.0, 'unit' => 'Unidad', 'category' => 'Aerodinámica', 'origin' => 'España'],
        ['id' => 'O02', 'name' => 'Punta de Cartón (Estándar)', 'price' => 55.0, 'unit' => 'Unidad', 'category' => 'Aerodinámica', 'origin' => 'ESA / Francia'],
        ['id' => 'O03', 'name' => 'Punta de Plástico (PET)', 'price' => 75.0, 'unit' => 'Unidad', 'category' => 'Aerodinámica', 'origin' => 'Alemania'],
        ['id' => 'O04', 'name' => 'Punta de Plástico 3D', 'price' => 90.0, 'unit' => 'Unidad', 'category' => 'Aerodinámica', 'origin' => 'ESA / Francia'],
        ['id' => 'R01', 'name' => 'Papel de Cocina', 'price' => 5.0, 'unit' => 'Unidad/Hoja', 'category' => 'Sistema de Reacción', 'origin' => 'España'],
        ['id' => 'R02', 'name' => 'Hilo de Algodón', 'price' => 2.0, 'unit' => 'Decímetro', 'category' => 'Sistema de Reacción', 'origin' => 'España'],
        ['id' => 'S01', 'name' => 'Corcho de Vino Estándar', 'price' => 25.0, 'unit' => 'Unidad', 'category' => 'Sellado y Unión (Estanquidad y Montaje)', 'origin' => 'España'],
        ['id' => 'S02', 'name' => 'Tapón de Goma Hermético', 'price' => 40.0, 'unit' => 'Unidad', 'category' => 'Sellado y Unión (Estanquidad y Montaje)', 'origin' => 'Alemania'],
        ['id' => 'S03', 'name' => 'Cinta Aislante', 'price' => 10.0, 'unit' => 'Metro', 'category' => 'Sellado y Unión (Estanquidad y Montaje)', 'origin' => 'Alemania'],
        ['id' => 'S04', 'name' => 'Celo / Cinta Adhesiva', 'price' => 0.50, 'unit' => 'cm', 'category' => 'Sellado y Unión (Estanquidad y Montaje)', 'origin' => 'España'],
        ['id' => 'S05', 'name' => 'Pegamento de Barra', 'price' => 15.0, 'unit' => 'Unidad', 'category' => 'Sellado y Unión (Estanquidad y Montaje)', 'origin' => 'España'],
        ['id' => 'S06', 'name' => 'Carga de Pegamento Termofusible por Uso', 'price' => 1.0, 'unit' => 'Uso', 'category' => 'Sellado y Unión (Estanquidad y Montaje)', 'origin' => 'ESA / Francia'],
        ['id' => 'E01', 'name' => 'Pintura', 'price' => 2.0, 'unit' => 'Cada Color', 'category' => 'Elementos Extra', 'origin' => 'España']
    ];
}

/**
 * Siembra el estado virgen de producción en SQLite
 */
function seedInitialState(PDO $pdo): void {
    $defaultState = [
        'version' => 1,
        'resetEpoch' => 0,
        'b2bMarket' => [],
        'b2bContracts' => [],
        'securityIncidents' => [],
        'suggestionsToAlex' => [],
        'deletedSuggestionIds' => [],
        'deletedPrintAdIds' => [],
        'dismissedNotificationIds' => [],
        'deletedCompanyIds' => [],
        'pendingCustom' => [],
        'recordHistory' => [],
        'telemetry' => [
            'totalLogins' => 0,
            'sessions' => []
        ],
        'catalog' => getOfficialCatalogDefinition(),
        'config' => [
            'nextOrderId' => 1000,
            'welcomeModalMode' => 'once',
            'featureFlags' => [
                'medals' => 'off',
                'cards' => 'off',
                'league' => 'off',
                'brent' => 'off',
                'duels' => 'off',
                'stockMarket' => 'off'
            ],
            'leagueWeights' => [
                'tech' => 25,
                'econ' => 20,
                'academic' => 20,
                'brand' => 15,
                'culture' => 20,
                'sanctionCap' => 15,
                'techFloorH' => 8000,
                'techFloorE' => 20,
                'techFlightsTarget' => 3
            ],
            'deadlines' => [
                'preliminaryReport' => '2026-12-15T23:59',
                'hoja_taller_fyq' => '2027-03-31T23:59',
                'technicalReport' => '2027-04-10T23:59',
                'flightDiary_f2' => '2027-02-15T23:59',
                'flightDiary_f3' => '2027-03-31T23:59',
                'brandIdentity_dec' => '2026-12-15T23:59',
                'decisionDiary_dec' => '2026-12-15T23:59',
                'brandIdentity_apr' => '2027-03-31T23:59',
                'businessModelDoc' => '2027-03-31T23:59',
                'businessModelCanvas' => '2027-04-23T23:59',
                'decisionDiary_apr' => '2027-04-23T23:59',
                'investorDossier' => '2027-04-23T23:59',
                'lenPressRelease' => '2026-12-22T23:59',
                'lenAd' => '2027-02-15T23:59',
                'lenReportage' => '2027-03-31T23:59',
                'lenNews' => '2027-04-30T23:59',
                'goniometerEvidence' => '2027-02-15T23:59',
                'mathReportDist' => '2027-02-15T23:59',
                'mathReportTwoPoints' => '2027-02-15T23:59',
                'mathReportFinal' => '2027-02-15T23:59',
                'budgetInitial' => '2026-11-20T23:59',
                'budgetPostProto' => '2027-02-15T23:59',
                'balanceSheet' => '2027-03-31T23:59',
                'incomeStatement' => '2027-04-23T23:59'
            ],
            'guidelines' => [
                'techReportDocUrl' => '',
                'techReportNotes' => 'Guía oficial redactada por FYQ.'
            ],
            'teachers' => [
                'COORD_MARIO' => ['name' => "Coordinación - Mario", 'pin' => "0001", 'admin' => true, 'canSponsor' => true],
                'COORD_ALEX' => ['name' => "Coordinación - Álex", 'pin' => "0002", 'admin' => true, 'canSponsor' => true],
                'FYQ' => ['name' => "Dpto. Física y Química", 'pin' => "0101", 'admin' => true, 'canSponsor' => false],
                'ECO' => ['name' => "Dpto. Economía", 'pin' => "0202", 'admin' => true, 'canSponsor' => false],
                'LYE' => ['name' => "Dpto. Liderazgo y Emprendimiento", 'pin' => "0303", 'admin' => true, 'canSponsor' => false],
                'LEN' => ['name' => "Dpto. Lengua Castellana", 'pin' => "0404", 'admin' => true, 'canSponsor' => false],
                'MAT' => ['name' => "Dpto. Matemáticas", 'pin' => "0505", 'admin' => true, 'canSponsor' => false],
                'ING' => ['name' => "Dpto. Inglés", 'pin' => "0606", 'admin' => true, 'canSponsor' => false]
            ]
        ],
        'companies' => [
            'astra' => [
                'name' => "Astra Dynamics",
                'balance' => 2400,
                'classGroup' => 'A',
                'logo' => null,
                'slogan' => "EXPLORING THE RED HORIZON",
                'valueProposition' => "Propulsión eólica y diseño de vanguardia para la exploración marciana.",
                'accessCode' => "AST-1010",
                'roles' => [
                    'CEO' => 'PROTECTED',
                    'TECNICO' => 'PROTECTED',
                    'FINANZAS' => 'PROTECTED',
                    'MARKETING' => 'PROTECTED',
                    'OPERACIONES_IA' => 'PROTECTED'
                ],
                'authVault' => [
                    'code' => encodeSecret('AST-1010'),
                    'roles' => [
                        'CEO' => encodeSecret('1234'),
                        'TECNICO' => encodeSecret('1234'),
                        'FINANZAS' => encodeSecret('1234'),
                        'MARKETING' => encodeSecret('1234'),
                        'OPERACIONES_IA' => encodeSecret('1234')
                    ]
                ],
                'brandApproval' => [
                    'status' => 'APROBADO',
                    'pendingLogo' => null,
                    'pendingSlogan' => "",
                    'feedback' => ""
                ],
                'sponsorAwarded' => null,
                'sponsorData' => ['name' => null, 'logo' => null],
                'aiPrompts' => [],
                'executiveResolutions' => [],
                'flightTests' => [],
                'votingMotions' => [],
                'cart' => [],
                'orders' => [],
                'ledger' => [],
                'realCosts' => [],
                'grades' => new stdClass(),
                'marketingCampaigns' => [],
                'inactivityReports' => [],
                'notifications' => [],
                'sanctions' => [],
                'crisisAlerts' => [],
                'bom' => [],
                'deliverables' => new stdClass()
            ],
            'nova' => [
                'name' => "Nova Aerospace",
                'balance' => 2400,
                'classGroup' => 'B',
                'logo' => null,
                'slogan' => "BEYOND THE ATMOSPHERE",
                'valueProposition' => "Innovación en fuselaje ligero para máximo apogeo.",
                'accessCode' => "NOV-2020",
                'roles' => [
                    'CEO' => 'PROTECTED',
                    'TECNICO' => 'PROTECTED',
                    'FINANZAS' => 'PROTECTED',
                    'MARKETING' => 'PROTECTED',
                    'OPERACIONES_IA' => 'PROTECTED'
                ],
                'authVault' => [
                    'code' => encodeSecret('NOV-2020'),
                    'roles' => [
                        'CEO' => encodeSecret('1234'),
                        'TECNICO' => encodeSecret('1234'),
                        'FINANZAS' => encodeSecret('1234'),
                        'MARKETING' => encodeSecret('1234'),
                        'OPERACIONES_IA' => encodeSecret('1234')
                    ]
                ],
                'brandApproval' => ['status' => 'APROBADO', 'pendingLogo' => null, 'pendingSlogan' => '', 'feedback' => ''],
                'sponsorAwarded' => null,
                'sponsorData' => ['name' => null, 'logo' => null],
                'aiPrompts' => [],
                'executiveResolutions' => [],
                'flightTests' => [],
                'votingMotions' => [],
                'cart' => [],
                'orders' => [],
                'ledger' => [],
                'realCosts' => [],
                'grades' => new stdClass(),
                'marketingCampaigns' => [],
                'inactivityReports' => [],
                'notifications' => [],
                'sanctions' => [],
                'crisisAlerts' => [],
                'bom' => [],
                'deliverables' => new stdClass()
            ],
            'titan' => [
                'name' => "Titan Launch",
                'balance' => 2400,
                'classGroup' => 'C',
                'logo' => null,
                'slogan' => "STRENGTH AND PRECISION",
                'valueProposition' => "Cálculo matemático riguroso y trayectoria aerodinámica optimizada.",
                'accessCode' => "TIT-3030",
                'roles' => [
                    'CEO' => 'PROTECTED',
                    'TECNICO' => 'PROTECTED',
                    'FINANZAS' => 'PROTECTED',
                    'MARKETING' => 'PROTECTED',
                    'OPERACIONES_IA' => 'PROTECTED'
                ],
                'authVault' => [
                    'code' => encodeSecret('TIT-3030'),
                    'roles' => [
                        'CEO' => encodeSecret('1234'),
                        'TECNICO' => encodeSecret('1234'),
                        'FINANZAS' => encodeSecret('1234'),
                        'MARKETING' => encodeSecret('1234'),
                        'OPERACIONES_IA' => encodeSecret('1234')
                    ]
                ],
                'brandApproval' => ['status' => 'APROBADO', 'pendingLogo' => null, 'pendingSlogan' => '', 'feedback' => ''],
                'sponsorAwarded' => null,
                'sponsorData' => ['name' => null, 'logo' => null],
                'aiPrompts' => [],
                'executiveResolutions' => [],
                'flightTests' => [],
                'votingMotions' => [],
                'cart' => [],
                'orders' => [],
                'ledger' => [],
                'realCosts' => [],
                'grades' => new stdClass(),
                'marketingCampaigns' => [],
                'inactivityReports' => [],
                'notifications' => [],
                'sanctions' => [],
                'crisisAlerts' => [],
                'bom' => [],
                'deliverables' => new stdClass()
            ]
        ]
    ];

    $json = json_encode($defaultState, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
    $stmt = $pdo->prepare("INSERT OR REPLACE INTO state (id, data, updated_at) VALUES ('current', :data, CURRENT_TIMESTAMP)");
    $stmt->execute([':data' => $json]);
    syncStateMeta($pdo, $defaultState);
}

function syncStateMeta(PDO $pdo, array $state): void {
    $stmt = $pdo->prepare("
        INSERT OR REPLACE INTO state_meta (id, version, last_updated, config_updated_at, shared_updated_at, reset_epoch)
        VALUES (
            'current',
            :v,
            :lu,
            :cu,
            MAX(COALESCE((SELECT shared_updated_at FROM state_meta WHERE id = 'current'), 0), :su),
            :re
        )
    ");
    $stmt->execute([
        ':v' => (int)($state['version'] ?? 1),
        ':lu' => (int)($state['lastUpdated'] ?? 0),
        ':cu' => (int)(($state['config']['updatedAt'] ?? null) ?? 0),
        ':su' => (int)($state['sharedUpdatedAt'] ?? 0),
        ':re' => (int)($state['resetEpoch'] ?? 0)
    ]);
}

function readStateMeta(PDO $pdo): array {
    $row = null;
    try {
        $stmt = $pdo->query("SELECT version, last_updated, config_updated_at, shared_updated_at, reset_epoch FROM state_meta WHERE id = 'current'");
        $row = $stmt ? $stmt->fetch() : null;
        if ($stmt) $stmt->closeCursor();
    } catch (\Throwable $e) {}
    if (!$row) {
        $stmtFb = $pdo->query("
            SELECT
                json_extract(data, '$.version') AS version,
                json_extract(data, '$.lastUpdated') AS last_updated,
                json_extract(data, '$.config.updatedAt') AS config_updated_at,
                json_extract(data, '$.sharedUpdatedAt') AS shared_updated_at,
                json_extract(data, '$.resetEpoch') AS reset_epoch
            FROM state WHERE id = 'current'
        ");
        $row = $stmtFb ? $stmtFb->fetch() : null;
        if ($stmtFb) $stmtFb->closeCursor();
        if ($row) {
            try {
                $ins = $pdo->prepare("
                    INSERT OR REPLACE INTO state_meta (id, version, last_updated, config_updated_at, shared_updated_at, reset_epoch)
                    VALUES ('current', :v, :lu, :cu, :su, :re)
                ");
                $ins->execute([
                    ':v' => (int)($row['version'] ?? 1),
                    ':lu' => (int)($row['last_updated'] ?? 0),
                    ':cu' => (int)($row['config_updated_at'] ?? 0),
                    ':su' => (int)($row['shared_updated_at'] ?? 0),
                    ':re' => (int)($row['reset_epoch'] ?? 0)
                ]);
            } catch (\Throwable $e) {}
        }
    }
    return [
        'version' => (int)($row['version'] ?? 1),
        'lastUpdated' => (int)($row['last_updated'] ?? 0),
        'configUpdatedAt' => (int)($row['config_updated_at'] ?? 0),
        'sharedUpdatedAt' => (int)($row['shared_updated_at'] ?? 0),
        'resetEpoch' => (int)($row['reset_epoch'] ?? 0)
    ];
}
