<?php
// api/index.php
// Front-Controller Atómico de MARS-KET OS para Hosting CDMON (Apache + PHP 8.x + SQLite3)
// Versión: v2.0.113

declare(strict_types=1);

require_once __DIR__ . '/db.php';

// 1. Configuración de Cabeceras Globales y CORS
header('Content-Type: application/json; charset=utf-8');
header('Access-Control-Allow-Origin: *');
header('Access-Control-Allow-Methods: GET, POST, PATCH, DELETE, OPTIONS');
header('Access-Control-Allow-Headers: Content-Type, Authorization, X-Marsket-Auth, If-None-Match');
header('X-Content-Type-Options: nosniff');
header('X-Frame-Options: SAMEORIGIN');

// Preflight CORS
if ($_SERVER['REQUEST_METHOD'] === 'OPTIONS') {
    http_response_code(200);
    exit;
}

// 2. Control de Tamaño de Carga (Tope 16 MB como colchón para ediciones A3 y backups)
$maxBytes = 16 * 1024 * 1024;
$rawInput = file_get_contents('php://input', false, null, 0, $maxBytes + 1);
if ($rawInput !== false && strlen($rawInput) > $maxBytes) {
    http_response_code(413);
    echo json_encode([
        'error' => 'PAYLOAD_TOO_LARGE',
        'message' => 'El cuerpo de la petición excede el límite máximo permitido de 16 MB.'
    ], JSON_UNESCAPED_UNICODE);
    exit;
}

// 3. Resolución de Enrutamiento
$endpoint = $_GET['endpoint'] ?? '';
if ($endpoint === '') {
    $uri = parse_url($_SERVER['REQUEST_URI'] ?? '', PHP_URL_PATH) ?? '';
    $endpoint = (string)preg_replace('#^.*?/api/?#', '', $uri);
}
$endpoint = trim($endpoint, '/');
$method = strtoupper($_SERVER['REQUEST_METHOD'] ?? 'GET');

// 4. Funciones Auxiliares de Autenticación y Sanitización
function getAuthorizationToken(): string {
    // 1. Prioridad absoluta: Cabecera dedicada de MARS-KET (inmune a colisiones con HTTP Basic Auth del hosting)
    $marsAuth = $_SERVER['HTTP_X_MARSKET_AUTH'] ?? '';
    if (!$marsAuth && function_exists('apache_request_headers')) {
        $headers = apache_request_headers();
        $marsAuth = $headers['X-Marsket-Auth'] ?? $headers['x-marsket-auth'] ?? '';
    }
    if ($marsAuth) {
        return trim((string)$marsAuth);
    }

    // 2. Cabecera Authorization estándar (únicamente si emplea el esquema Bearer)
    $auth = $_SERVER['HTTP_AUTHORIZATION'] ?? '';
    if (!$auth && function_exists('apache_request_headers')) {
        $headers = apache_request_headers();
        $auth = $headers['Authorization'] ?? $headers['authorization'] ?? '';
    }
    if (preg_match('/^Bearer\s+(.*)$/i', (string)$auth, $matches)) {
        return trim($matches[1]);
    }
    return '';
}

function isValidCompanyId(string $cid): bool {
    return $cid !== '' && preg_match('/^[a-zA-Z0-9_-]{1,64}$/', $cid) === 1;
}

function isValidStudentRole(string $role): bool {
    return in_array($role, ['CEO', 'TECNICO', 'FINANZAS', 'MARKETING', 'OPERACIONES_IA', 'AUXILIAR'], true);
}

function parseMsTimestamp($val): int {
    if (is_int($val) || is_float($val)) return (int)$val;
    if (is_string($val)) {
        $trim = trim($val);
        if ($trim === '') return 0;
        if (is_numeric($trim)) return (int)$trim;
        $sec = strtotime($trim);
        if ($sec === false) return 0;
        $msPart = 0;
        if (preg_match('/\.(\d{1,3})/', $trim, $m)) {
            $msPart = (int)str_pad($m[1], 3, '0', STR_PAD_RIGHT);
        }
        return ($sec * 1000) + $msPart;
    }
    return 0;
}

function isoMsNow(int $minAfterMs = 0): string {
    $ms = max((int)round(microtime(true) * 1000), $minAfterMs);
    $sec = intdiv($ms, 1000);
    $rem = $ms % 1000;
    return gmdate('Y-m-d\TH:i:s', $sec) . '.' . sprintf('%03d', $rem) . 'Z';
}

function mergeLoginStatsArr(array $a, array $b): array {
    $out = $a;
    $out['totalLogins'] = max((int)($a['totalLogins'] ?? 0), (int)($b['totalLogins'] ?? 0));
    $rolesA = is_array($a['roles'] ?? null) ? $a['roles'] : [];
    $rolesB = is_array($b['roles'] ?? null) ? $b['roles'] : [];
    $mergedRoles = $rolesA;
    foreach ($rolesB as $rk => $rv) {
        if (!is_array($rv)) continue;
        $ra = is_array($mergedRoles[$rk] ?? null) ? $mergedRoles[$rk] : [];
        $cA = (int)($ra['count'] ?? 0);
        $cB = (int)($rv['count'] ?? 0);
        $lA = (string)($ra['lastLogin'] ?? '');
        $lB = (string)($rv['lastLogin'] ?? '');
        $lastLogin = (parseMsTimestamp($lB) >= parseMsTimestamp($lA) && $lB !== '') ? $lB : $lA;
        $mergedRoles[$rk] = ['count' => max($cA, $cB), 'lastLogin' => $lastLogin];
    }
    $out['roles'] = $mergedRoles;
    return $out;
}

function isValidTeacherRole(string $role): bool {
    return preg_match('/^(COORD_[A-Z0-9_]{1,32}|FYQ|ECO|LYE|LEN|MAT|ING)$/', $role) === 1;
}

function beginImmediateTx(PDO $pdo): void {
    if (!$pdo->inTransaction()) {
        $pdo->exec('BEGIN IMMEDIATE');
    }
}

function commitTx(PDO $pdo): void {
    if ($pdo->inTransaction()) {
        $pdo->exec('COMMIT');
    }
}

function rollbackQuietly(PDO $pdo): void {
    try {
        if ($pdo->inTransaction()) {
            $pdo->exec('ROLLBACK');
        }
    } catch (\Throwable $e) {}
}

function normalizeCompanyDictsForJson(&$co): void {
    if (!is_array($co)) return;
    foreach (['deliverables', 'grades', 'contracts', 'phaseBalances', 'pressReleases', 'roles', 'contractWindowOverrides', 'achievements'] as $dictKey) {
        if (!isset($co[$dictKey]) || !is_array($co[$dictKey]) || count($co[$dictKey]) === 0) {
            $co[$dictKey] = new \stdClass();
        }
    }
    if (isset($co['loginStats']) && is_array($co['loginStats'])) {
        if (!isset($co['loginStats']['roles']) || !is_array($co['loginStats']['roles']) || count($co['loginStats']['roles']) === 0) {
            $co['loginStats']['roles'] = new \stdClass();
        }
    }
    if (!empty($co['votingMotions']) && is_array($co['votingMotions'])) {
        foreach ($co['votingMotions'] as &$m) {
            if (is_array($m) && (!isset($m['votes']) || !is_array($m['votes']) || count($m['votes']) === 0)) {
                $m['votes'] = new \stdClass();
            }
        }
        unset($m);
    }
}

function stripDangerousUrlsRecursive(&$node): void {
    if (!is_array($node)) return;
    foreach ($node as $k => &$v) {
        if (is_array($v)) {
            stripDangerousUrlsRecursive($v);
        } elseif (is_string($v) && is_string($k) && preg_match('/(url|href|link)$/i', $k)) {
            $normalized = preg_replace('/[\x00-\x20]+/', '', $v);
            if (is_string($normalized) && preg_match('/^(javascript|vbscript|data:text\/html|data:image\/svg)/i', $normalized)) {
                $v = '';
            }
        }
    }
    unset($v);
}

function isTestCompanyArr(array $co, string $cid = ''): bool {
    $cId = trim($cid !== '' ? $cid : (string)($co['id'] ?? ''));
    $cls = strtoupper(trim((string)($co['classGroup'] ?? '')));
    return !empty($co['isTestCompany']) || $cls === 'TEST' || $cId === 'sandbox_master' || $cId === 'sandbox_student';
}

function isFeatureEnabledServer(string $featureKey, array $state, ?array $co = null, string $cid = ''): bool {
    if (!in_array($featureKey, ['medals', 'cards', 'league', 'brent'], true)) {
        return false;
    }
    $flags = (isset($state['config']['featureFlags']) && is_array($state['config']['featureFlags']))
        ? $state['config']['featureFlags']
        : [];
    $mode = strtolower(trim((string)($flags[$featureKey] ?? 'off')));
    if ($mode === 'all') return true;
    if ($mode === 'test' && $co !== null) return isTestCompanyArr($co, $cid);
    return false;
}

function getAchievementCatalogServer(): array {
    static $catalog = null;
    if ($catalog !== null) return $catalog;
    $catalog = [
        'CEO_01' => ['name' => 'Puntualidad Suiza', 'dept' => 'CEO', 'roleBonusDept' => 'CEO', 'repeatable' => true, 'stealable' => false, 'requiresFeature' => null],
        'CEO_02' => ['name' => 'Desbloqueo Ejecutivo (HR)', 'dept' => 'CEO', 'roleBonusDept' => 'CEO', 'repeatable' => false, 'stealable' => false, 'requiresFeature' => null],
        'CEO_03' => ['name' => 'Sello de Calidad', 'dept' => 'CEO', 'roleBonusDept' => 'CEO', 'repeatable' => false, 'stealable' => false, 'requiresFeature' => null],
        'CEO_04' => ['name' => 'Toque de Campana (IPO)', 'dept' => 'CEO', 'roleBonusDept' => 'CEO', 'repeatable' => false, 'stealable' => false, 'requiresFeature' => 'ipo'],
        'TEC_01' => ['name' => 'Cero Peso Muerto', 'dept' => 'TEC', 'roleBonusDept' => 'TEC', 'repeatable' => false, 'stealable' => false, 'requiresFeature' => null],
        'TEC_02' => ['name' => 'Cazador de Chollos B2B', 'dept' => 'TEC', 'roleBonusDept' => 'TEC', 'repeatable' => false, 'stealable' => false, 'requiresFeature' => null],
        'TEC_03' => ['name' => 'Laboratorio Secreto', 'dept' => 'TEC', 'roleBonusDept' => 'TEC', 'repeatable' => false, 'stealable' => false, 'requiresFeature' => null],
        'FIN_01' => ['name' => 'Tiburón del Brent y Ofertas', 'dept' => 'FIN', 'roleBonusDept' => 'FIN', 'repeatable' => false, 'stealable' => false, 'requiresFeature' => 'brent'],
        'FIN_02' => ['name' => 'Dividendo Estelar', 'dept' => 'FIN', 'roleBonusDept' => 'FIN', 'repeatable' => true, 'stealable' => false, 'requiresFeature' => 'league'],
        'OPS_01' => ['name' => 'Francotirador Trigonométrico', 'dept' => 'OPS', 'roleBonusDept' => 'OPS', 'repeatable' => false, 'stealable' => false, 'requiresFeature' => null],
        'OPS_02' => ['name' => 'Cadena de Montaje', 'dept' => 'OPS', 'roleBonusDept' => 'OPS', 'repeatable' => false, 'stealable' => false, 'requiresFeature' => null],
        'OPS_03' => ['name' => '¿Eres humano o IA?', 'dept' => 'OPS', 'roleBonusDept' => 'OPS', 'repeatable' => false, 'stealable' => false, 'requiresFeature' => null],
        'MKT_01' => ['name' => 'Ronda de Financiación', 'dept' => 'MKT', 'roleBonusDept' => 'MKT', 'repeatable' => false, 'stealable' => false, 'requiresFeature' => null],
        'MKT_02' => ['name' => 'Impacto Supernova', 'dept' => 'MKT', 'roleBonusDept' => 'MKT', 'repeatable' => false, 'stealable' => false, 'requiresFeature' => null],
        'MKT_03' => ['name' => 'Imán de Inversores', 'dept' => 'MKT', 'roleBonusDept' => 'MKT', 'repeatable' => false, 'stealable' => false, 'requiresFeature' => 'quiniela'],
        'MKT_04' => ['name' => 'Portada en Órbita.', 'dept' => 'MKT', 'roleBonusDept' => 'MKT', 'repeatable' => false, 'stealable' => false, 'requiresFeature' => null],
        'GLB_01' => ['name' => 'Primer Encendido', 'dept' => 'GLB', 'roleBonusDept' => null, 'repeatable' => false, 'stealable' => false, 'requiresFeature' => null],
        'GLB_02' => ['name' => 'Salto de Troposfera (10 m)', 'dept' => 'GLB', 'roleBonusDept' => null, 'repeatable' => false, 'stealable' => false, 'requiresFeature' => null],
        'GLB_03' => ['name' => 'Vuelo Estratosférico (20 m)', 'dept' => 'GLB', 'roleBonusDept' => null, 'repeatable' => false, 'stealable' => false, 'requiresFeature' => null],
        'GLB_04' => ['name' => 'Frontera Kármán (35 m)', 'dept' => 'GLB', 'roleBonusDept' => null, 'repeatable' => false, 'stealable' => false, 'requiresFeature' => null],
        'GLB_05' => ['name' => 'Récord Jove · Mayo 2026 (38 m)', 'dept' => 'GLB', 'roleBonusDept' => null, 'repeatable' => false, 'stealable' => false, 'requiresFeature' => null],
        'GLB_06' => ['name' => 'Eficiencia Orbital', 'dept' => 'GLB', 'roleBonusDept' => null, 'repeatable' => false, 'stealable' => false, 'requiresFeature' => null],
        'GLB_07' => ['name' => 'Superviviente del Evento AEE', 'dept' => 'GLB', 'roleBonusDept' => null, 'repeatable' => false, 'stealable' => false, 'requiresFeature' => null],
        'GLB_08' => ['name' => 'Liquidez Activa', 'dept' => 'GLB', 'roleBonusDept' => null, 'repeatable' => false, 'stealable' => false, 'requiresFeature' => null],
        'GLB_09' => ['name' => 'Unicornio de Aula (IPO)', 'dept' => 'GLB', 'roleBonusDept' => null, 'repeatable' => false, 'stealable' => false, 'requiresFeature' => 'ipo'],
        'GLB_10' => ['name' => 'Línea de Vida Completa', 'dept' => 'GLB', 'roleBonusDept' => null, 'repeatable' => false, 'stealable' => false, 'requiresFeature' => null],
        'GLB_11' => ['name' => 'Sinergia Departamental', 'dept' => 'GLB', 'roleBonusDept' => null, 'repeatable' => false, 'stealable' => false, 'requiresFeature' => null],
        'GLB_12' => ['name' => 'Billete a la Final', 'dept' => 'GLB', 'roleBonusDept' => null, 'repeatable' => false, 'stealable' => false, 'requiresFeature' => 'final'],
        'GLB_13' => ['name' => 'Leyenda MarsKet Gold', 'dept' => 'GLB', 'roleBonusDept' => null, 'repeatable' => false, 'stealable' => false, 'requiresFeature' => 'final'],
        'EXC_01' => ['name' => 'Primer Contacto (First Flight)', 'dept' => 'EXC', 'roleBonusDept' => null, 'repeatable' => false, 'stealable' => false, 'requiresFeature' => null],
        'EXC_02' => ['name' => 'Monopolio del Récord (King of the Hill)', 'dept' => 'EXC', 'roleBonusDept' => null, 'repeatable' => false, 'stealable' => true, 'requiresFeature' => null],
        'EXC_03' => ['name' => 'Ingeniero de Reacción Exprés', 'dept' => 'EXC', 'roleBonusDept' => null, 'repeatable' => false, 'stealable' => false, 'requiresFeature' => null],
        'EXC_04' => ['name' => 'Edición Especial (Portada n.º 1)', 'dept' => 'EXC', 'roleBonusDept' => null, 'repeatable' => false, 'stealable' => false, 'requiresFeature' => null],
        'EXC_05' => ['name' => 'Oro Olimpo', 'dept' => 'EXC', 'roleBonusDept' => null, 'repeatable' => false, 'stealable' => false, 'requiresFeature' => null],
        'SEC_01' => ['name' => '¿Qué hace este botón?', 'dept' => 'SEC', 'roleBonusDept' => null, 'repeatable' => false, 'stealable' => false, 'requiresFeature' => null],
        'SEC_02' => ['name' => 'Resiliencia Apolo 13', 'dept' => 'SEC', 'roleBonusDept' => null, 'repeatable' => false, 'stealable' => false, 'requiresFeature' => null],
        'SEC_03' => ['name' => 'Broker de Wall Street', 'dept' => 'SEC', 'roleBonusDept' => null, 'repeatable' => false, 'stealable' => false, 'requiresFeature' => 'brent'],
        'SEC_04' => ['name' => 'Equipo Sin Fisuras', 'dept' => 'SEC', 'roleBonusDept' => null, 'repeatable' => false, 'stealable' => false, 'requiresFeature' => null],
        'SEC_05' => ['name' => 'Búho Orbital', 'dept' => 'SEC', 'roleBonusDept' => null, 'repeatable' => false, 'stealable' => false, 'requiresFeature' => null],
        'SEC_06' => ['name' => 'A quien madruga, Dios le ayuda', 'dept' => 'SEC', 'roleBonusDept' => null, 'repeatable' => false, 'stealable' => false, 'requiresFeature' => null],
    ];
    return $catalog;
}

function getActiveAchievementCodesServer(array $state, array $co, string $cid): array {
    $cat = getAchievementCatalogServer();
    $active = [];
    foreach ($cat as $code => $meta) {
        $req = $meta['requiresFeature'];
        if ($req === null || isFeatureEnabledServer((string)$req, $state, $co, $cid)) {
            $active[$code] = $meta;
        }
    }
    return $active;
}

function isValidDriveUrlServer(string $url): bool {
    $u = trim($url);
    if ($u === '') return false;
    if (preg_match('#^https://(docs|drive)\.google\.com/((document|spreadsheets|presentation|file)/(u/\d+/)?(d/)?[a-zA-Z0-9_-]+(/[a-zA-Z0-9_.-]*)*|drive/(u/\d+/)?folders/[a-zA-Z0-9_-]+|open\?id=[a-zA-Z0-9_-]+)(\?[^"\'\s<>]*)?(\#[^"\'\s<>]*)?$#', $u) !== 1) {
        return false;
    }
    if (preg_match('#/copy(\?|$|\#)#i', $u)) {
        return false;
    }
    return true;
}

function normalizeDriveUrlServer(string $url): string {
    $raw = trim($url);
    if ($raw === '') return '';
    if (preg_match('#/d/([a-zA-Z0-9_-]{10,})#', $raw, $m)) {
        return strtolower('drive:' . $m[1]);
    }
    if (preg_match('#[?&]id=([a-zA-Z0-9_-]{10,})#', $raw, $m)) {
        return strtolower('drive:' . $m[1]);
    }
    $clean = preg_replace('/[?#].*$/', '', $raw);
    return strtolower(rtrim((string)$clean, '/'));
}

function calcStoichDevPctServer(float $g, float $ml, float $concPct): ?float {
    if ($g <= 0 || $ml <= 0 || $concPct <= 0 || $concPct > 100) return null;
    $molNa = $g / 84.007;
    $molAcid = ($ml * ($concPct / 100.0)) / 60.052;
    $denom = max($molNa, $molAcid);
    if ($denom <= 0) return null;
    return round((abs($molNa - $molAcid) / $denom) * 100.0, 2);
}

function calcTrigDevPctServer(float $h1, float $h2): ?float {
    if ($h1 <= 0 || $h2 <= 0) return null;
    $denom = max($h1, $h2);
    return round((abs($h1 - $h2) / $denom) * 100.0, 2);
}

function getMadridDateTime(?int $tsMs = null): \DateTimeImmutable {
    $tz = new \DateTimeZone('Europe/Madrid');
    $sec = $tsMs !== null ? (int)floor($tsMs / 1000) : time();
    return (new \DateTimeImmutable('@' . $sec))->setTimezone($tz);
}

function computeRadarForCompanyServer(array $state, array $co, string $cid): array {
    if (!isFeatureEnabledServer('medals', $state, $co, $cid)) {
        return [];
    }
    $active = getActiveAchievementCodesServer($state, $co, $cid);
    $owned = (isset($co['achievements']) && is_array($co['achievements'])) ? $co['achievements'] : [];
    $nearDepts = [];

    // 1. CEO_03: >= 2 entregables seguidos sin devolución (2/3 ~ 67%, tomamos >= 2)
    if (isset($active['CEO_03']) && !isset($owned['CEO_03'])) {
        $cleanDelivs = 0;
        foreach (($co['deliverables'] ?? []) as $dk => $dv) {
            if (is_array($dv) && !empty($dv['driveUrl']) && ($dv['status'] ?? '') === 'DELIVERED_TO_TEACHER' && (int)($dv['returnCount'] ?? 0) === 0 && empty($dv['returnByTeacher'])) {
                $cleanDelivs++;
            }
        }
        if ($cleanDelivs >= 2) $nearDepts['CEO'] = true;
    }

    // 2. OPS_02: >= 4 órdenes ejecutadas sin rechazos (4/5 = 80%)
    if (isset($active['OPS_02']) && !isset($owned['OPS_02'])) {
        $streak = 0;
        foreach (array_reverse(is_array($co['orders'] ?? null) ? $co['orders'] : []) as $ord) {
            if (!is_array($ord)) continue;
            $st = strtoupper((string)($ord['status'] ?? ''));
            if (strpos($st, 'RECHAZ') !== false || strpos($st, 'CANCEL') !== false) {
                $streak = 0;
            } elseif ($st === 'EJECUTADO' || $st === 'ENTREGADO') {
                $streak++;
            }
        }
        if ($streak >= 4) $nearDepts['OPS'] = true;
    }

    // 3. OPS_03: >= 5 prompts por un rol o >= 11 del equipo (5/7 = 71%, 11/15 = 73%)
    if (isset($active['OPS_03']) && !isset($owned['OPS_03'])) {
        $byRole = [];
        $totalValid = 0;
        foreach (($co['aiPrompts'] ?? []) as $p) {
            if (!is_array($p) || ($p['status'] ?? '') !== 'APROBADO') continue;
            $r = (string)($p['role'] ?? 'TEAM');
            $byRole[$r] = ($byRole[$r] ?? 0) + 1;
            $totalValid++;
        }
        $maxRole = empty($byRole) ? 0 : max($byRole);
        if ($maxRole >= 5 || $totalValid >= 11) $nearDepts['OPS'] = true;
    }

    // 4. Vuelos: alturas GLB_02..05, E GLB_06 y SEC_02 (>13 videos -> >= 10)
    $maxVerifiedH = 0.0;
    $bestVerifiedE = 0.0;
    $videoFlights = 0;
    foreach (($co['flightTests'] ?? []) as $ft) {
        if (!is_array($ft)) continue;
        $hasVid = !empty($ft['videoUrl']) && isValidDriveUrlServer((string)$ft['videoUrl']);
        if ($hasVid) $videoFlights++;
        if (!empty($ft['verified']) && $hasVid) {
            $h = (float)($ft['heightVerifiedMm'] ?? $ft['heightMm'] ?? 0);
            $c = (float)($ft['costEurV'] ?? 0);
            $e = $c > 0 ? ($h / $c) : (float)($ft['efficiency'] ?? 0);
            if ($h > $maxVerifiedH) $maxVerifiedH = $h;
            if ($e > $bestVerifiedE) $bestVerifiedE = $e;
        }
    }
    if (
        (isset($active['GLB_02']) && !isset($owned['GLB_02']) && $maxVerifiedH >= 7000) ||
        (isset($active['GLB_03']) && !isset($owned['GLB_03']) && $maxVerifiedH >= 14000) ||
        (isset($active['GLB_04']) && !isset($owned['GLB_04']) && $maxVerifiedH >= 24500) ||
        (isset($active['GLB_05']) && !isset($owned['GLB_05']) && $maxVerifiedH >= 26600) ||
        (isset($active['GLB_06']) && !isset($owned['GLB_06']) && $bestVerifiedE >= 14.0) ||
        (isset($active['SEC_02']) && !isset($owned['SEC_02']) && $videoFlights >= 10)
    ) {
        $nearDepts['TEC'] = true;
    }

    // 5. GLB_11: 4 de 5 departamentos con medalla
    if (isset($active['GLB_11']) && !isset($owned['GLB_11'])) {
        $deptsWithMedal = [];
        foreach (array_keys($owned) as $mCode) {
            $rbd = $active[$mCode]['roleBonusDept'] ?? null;
            if ($rbd !== null) $deptsWithMedal[$rbd] = true;
        }
        if (count($deptsWithMedal) === 4) {
            foreach (['CEO', 'TEC', 'FIN', 'OPS', 'MKT'] as $reqDept) {
                if (!isset($deptsWithMedal[$reqDept])) {
                    $nearDepts[$reqDept] = true;
                }
            }
        }
    }

    $out = [];
    foreach (array_keys($nearDepts) as $d) {
        $out[] = ['dept' => $d, 'near' => true];
    }
    return $out;
}

function grantAchievementToCompany(array &$co, string $code, string $phase = 'II', array $meta = [], bool $repeatable = false, ?string $customTitle = null, ?string $earnedAtIso = null): bool {
    $catalog = getAchievementCatalogServer();
    if (!isset($catalog[$code])) return false;
    $co['achievements'] = (isset($co['achievements']) && is_array($co['achievements'])) ? $co['achievements'] : [];
    $nowIso = $earnedAtIso ?: getMadridDateTime()->format('c');
    $nowMs = (int)round(microtime(true) * 1000);

    if (isset($co['achievements'][$code]) && is_array($co['achievements'][$code])) {
        if (!$repeatable) {
            return false;
        }
        $phases = is_array($co['achievements'][$code]['phases'] ?? null) ? $co['achievements'][$code]['phases'] : [];
        if (in_array($phase, $phases, true)) {
            return false;
        }
        $phases[] = $phase;
        $co['achievements'][$code]['phases'] = $phases;
        $co['achievements'][$code]['count'] = count($phases);
        $co['achievements'][$code]['lastEarnedAt'] = $nowIso;
        if (!empty($meta)) {
            $co['achievements'][$code]['meta'] = array_merge((array)($co['achievements'][$code]['meta'] ?? []), $meta);
        }
    } else {
        $entry = [
            'earnedAt' => $nowIso,
            'phase' => $phase,
            'count' => 1
        ];
        if ($repeatable) {
            $entry['phases'] = [$phase];
        }
        if (!empty($meta)) {
            $entry['meta'] = $meta;
        }
        $co['achievements'][$code] = $entry;
    }

    $co['medalsCount'] = count($co['achievements']);
    $mName = $customTitle ?: $catalog[$code]['name'];
    $co['notifications'] = is_array($co['notifications'] ?? null) ? $co['notifications'] : [];
    array_unshift($co['notifications'], [
        'id' => 'NOTIF-MEDAL-' . $code . '-' . $nowMs . '-' . substr(md5($code . $nowMs), 0, 4),
        'role' => 'ALL',
        'message' => "🏅 ¡Medalla desbloqueada: «{$mName}»!",
        'type' => 'success',
        'date' => date('d/m/Y, H:i:s'),
        'timestamp' => $nowMs,
        'updatedAt' => $nowMs,
        'read' => false,
        'target' => ['view' => 'dashboard']
    ]);
    $co['notifications'] = array_slice($co['notifications'], 0, 150);
    return true;
}

function evaluateAchievementsServer(PDO $pdo, array &$state, string $cid, string $triggerEvent, array $ctx = []): array {
    if ($cid === '' || !isset($state['companies'][$cid]) || !is_array($state['companies'][$cid])) {
        return ['unlocked' => [], 'stolen' => [], 'modifiedCompanyIds' => []];
    }
    $co = &$state['companies'][$cid];
    if (!isFeatureEnabledServer('medals', $state, $co, $cid)) {
        return ['unlocked' => [], 'stolen' => [], 'modifiedCompanyIds' => []];
    }

    $active = getActiveAchievementCodesServer($state, $co, $cid);
    $curPhase = strtoupper(trim((string)($state['config']['currentPhase'] ?? $state['config']['phase'] ?? 'II')));
    if (!in_array($curPhase, ['I', 'II', 'III', 'IV', 'V'], true)) $curPhase = 'II';
    $madridNow = getMadridDateTime();
    $nowIso = $madridNow->format('c');
    $nowMs = (int)round(microtime(true) * 1000);
    $unlocked = [];
    $stolen = [];
    $modifiedCos = [];
    $isTestCo = isTestCompanyArr($co, $cid);
    $coClass = strtoupper(trim((string)($co['classGroup'] ?? 'A')));

    $tryGrant = function (string $code, string $ph, array $meta = [], bool $rep = false) use (&$co, &$unlocked, &$modifiedCos, $cid, $active, $nowIso): void {
        if (!isset($active[$code])) return;
        if (grantAchievementToCompany($co, $code, $ph, $meta, $rep, null, $nowIso)) {
            $unlocked[] = $code;
            $modifiedCos[$cid] = true;
        }
    };

    // 1. Vuelos (VERIFY_FLIGHT o sincronización)
    $flights = is_array($co['flightTests'] ?? null) ? $co['flightTests'] : [];
    $videoFlightsCount = 0;
    $verifiedWithVideo = [];
    $verifiedF2WithVideo = [];
    $maxVerifiedH = 0.0;
    $bestVerifiedE = 0.0;
    $hasCleanStoichVerified = false;
    $hasValidTrig = false;

    foreach ($flights as $ft) {
        if (!is_array($ft)) continue;
        $hasVid = !empty($ft['videoUrl']) && isValidDriveUrlServer((string)$ft['videoUrl']);
        if ($hasVid) $videoFlightsCount++;
        if (!empty($ft['verified']) && $hasVid) {
            $h = (float)($ft['heightVerifiedMm'] ?? $ft['heightMm'] ?? 0);
            $c = (float)($ft['costEurV'] ?? 0);
            $e = $c > 0 ? ($h / $c) : (float)($ft['efficiency'] ?? 0);
            $verifiedWithVideo[] = $ft;
            if (strtoupper((string)($ft['phase'] ?? 'II')) === 'II') {
                $verifiedF2WithVideo[] = $ft;
            }
            if ($h > $maxVerifiedH) $maxVerifiedH = $h;
            if ($e > $bestVerifiedE) $bestVerifiedE = $e;
            if (isset($ft['stoichDevPct']) && $ft['stoichDevPct'] !== null && is_numeric($ft['stoichDevPct']) && (float)$ft['stoichDevPct'] <= 10.0) {
                $hasCleanStoichVerified = true;
            }
            if (!empty($ft['trigValidated']) || (isset($ft['trigDevPct']) && $ft['trigDevPct'] !== null && is_numeric($ft['trigDevPct']) && (float)$ft['trigDevPct'] < 5.0 && !empty($ctx['trigValidated']))) {
                $hasValidTrig = true;
            }
        } elseif (!empty($ft['verified']) && !empty($ft['trigValidated'])) {
            $hasValidTrig = true;
        }
    }

    if (count($verifiedF2WithVideo) > 0) $tryGrant('GLB_01', 'II');
    if ($maxVerifiedH >= 10000) $tryGrant('GLB_02', $curPhase, ['heightMm' => $maxVerifiedH]);
    if ($maxVerifiedH >= 20000) $tryGrant('GLB_03', $curPhase, ['heightMm' => $maxVerifiedH]);
    if ($maxVerifiedH >= 35000) $tryGrant('GLB_04', $curPhase, ['heightMm' => $maxVerifiedH]);
    if ($maxVerifiedH > 38000) $tryGrant('GLB_05', $curPhase, ['heightMm' => $maxVerifiedH]);
    if ($bestVerifiedE > 20.0) $tryGrant('GLB_06', $curPhase, ['bestE' => round($bestVerifiedE, 2)]);
    if ($hasCleanStoichVerified) $tryGrant('TEC_01', $curPhase);
    if ($hasValidTrig) $tryGrant('OPS_01', $curPhase);
    if ($videoFlightsCount > 13) $tryGrant('SEC_02', $curPhase, ['videoFlights' => $videoFlightsCount]);

    // Exclusivos / Robables de vuelo (evaluación atómica cross-company dentro de BEGIN IMMEDIATE)
    if ($triggerEvent === 'VERIFY_FLIGHT') {
        // EXC_01: Primera startup de su clase en validar lanzamiento con vídeo en Fase II
        if (isset($active['EXC_01']) && !isset($co['achievements']['EXC_01']) && count($verifiedF2WithVideo) > 0) {
            $alreadyTakenInClass = false;
            foreach (($state['companies'] ?? []) as $oCid => $oCo) {
                if (!is_array($oCo)) continue;
                if (isTestCompanyArr($oCo, (string)$oCid) !== $isTestCo) continue;
                if (strtoupper(trim((string)($oCo['classGroup'] ?? 'A'))) !== $coClass) continue;
                if (isset($oCo['achievements']['EXC_01'])) {
                    $alreadyTakenInClass = true;
                    break;
                }
            }
            if (!$alreadyTakenInClass) {
                $tryGrant('EXC_01', 'II', ['classGroup' => $coClass]);
            }
        }

        // EXC_03: Primeras 3 startups de su clase en validar lanzamiento con vídeo + estequiometría <= ±10 % en F2
        if (isset($active['EXC_03']) && !isset($co['achievements']['EXC_03']) && count($verifiedF2WithVideo) > 0 && $hasCleanStoichVerified) {
            $holdersInClass = 0;
            foreach (($state['companies'] ?? []) as $oCid => $oCo) {
                if (!is_array($oCo)) continue;
                if (isTestCompanyArr($oCo, (string)$oCid) !== $isTestCo) continue;
                if (strtoupper(trim((string)($oCo['classGroup'] ?? 'A'))) !== $coClass) continue;
                if (isset($oCo['achievements']['EXC_03'])) $holdersInClass++;
            }
            if ($holdersInClass < 3) {
                $tryGrant('EXC_03', 'II', ['classGroup' => $coClass, 'rank' => $holdersInClass + 1]);
            }
        }

        // EXC_02: Monopolio del Récord (Robable — mayor altura verificada con vídeo de todo el ámbito)
        if (isset($active['EXC_02'])) {
            $bestGlobalH = 0.0;
            $bestGlobalCid = '';
            $currentHolders = [];
            foreach (($state['companies'] ?? []) as $oCid => $oCo) {
                if (!is_array($oCo)) continue;
                if (isTestCompanyArr($oCo, (string)$oCid) !== $isTestCo) continue;
                if (isset($oCo['achievements']['EXC_02'])) {
                    $currentHolders[] = (string)$oCid;
                }
                foreach (($oCo['flightTests'] ?? []) as $oFt) {
                    if (!is_array($oFt) || empty($oFt['verified'])) continue;
                    if (empty($oFt['videoUrl']) || !isValidDriveUrlServer((string)$oFt['videoUrl'])) continue;
                    $oH = (float)($oFt['heightVerifiedMm'] ?? $oFt['heightMm'] ?? 0);
                    if ($oH > $bestGlobalH) {
                        $bestGlobalH = $oH;
                        $bestGlobalCid = (string)$oCid;
                    }
                }
            }
            if ($bestGlobalCid !== '' && $bestGlobalH > 0 && (!in_array($bestGlobalCid, $currentHolders, true) || count($currentHolders) > 1)) {
                $prevHolderName = '';
                $prevHolderCid = '';
                foreach ($currentHolders as $hCid) {
                    if ($hCid === $bestGlobalCid) continue;
                    $prevHolderCid = $hCid;
                    $prevHolderName = (string)($state['companies'][$hCid]['name'] ?? $hCid);
                    unset($state['companies'][$hCid]['achievements']['EXC_02']);
                    $state['companies'][$hCid]['medalsCount'] = count((array)($state['companies'][$hCid]['achievements'] ?? []));
                    $state['companies'][$hCid]['notifications'] = is_array($state['companies'][$hCid]['notifications'] ?? null) ? $state['companies'][$hCid]['notifications'] : [];
                    $winnerName = (string)($state['companies'][$bestGlobalCid]['name'] ?? $bestGlobalCid);
                    array_unshift($state['companies'][$hCid]['notifications'], [
                        'id' => 'NOTIF-EXC02-LOST-' . $nowMs,
                        'role' => 'ALL',
                        'message' => "👑 {$winnerName} ha batido el récord absoluto ({$bestGlobalH} mm) y hereda el «Monopolio del Récord».",
                        'type' => 'warning',
                        'date' => date('d/m/Y, H:i:s'),
                        'timestamp' => $nowMs,
                        'updatedAt' => $nowMs,
                        'read' => false,
                        'target' => ['view' => 'dashboard']
                    ]);
                    $state['companies'][$hCid]['updatedAt'] = $nowMs;
                    $modifiedCos[$hCid] = true;
                    $stolen[] = ['code' => 'EXC_02', 'from' => $hCid, 'to' => $bestGlobalCid, 'heightMm' => $bestGlobalH];
                }
                if (isset($state['companies'][$bestGlobalCid])) {
                    $winnerCo = &$state['companies'][$bestGlobalCid];
                    if (grantAchievementToCompany($winnerCo, 'EXC_02', $curPhase, ['heightMm' => $bestGlobalH, 'previousHolder' => $prevHolderCid ?: null], false, null, $nowIso)) {
                        if ($bestGlobalCid === $cid) $unlocked[] = 'EXC_02';
                        $modifiedCos[$bestGlobalCid] = true;
                    }
                    $state['recordHistory'] = is_array($state['recordHistory'] ?? null) ? $state['recordHistory'] : [];
                    array_unshift($state['recordHistory'], [
                        'id' => 'REC-' . $nowMs . '-' . substr(md5($bestGlobalCid . $bestGlobalH), 0, 5),
                        'code' => 'EXC_02',
                        'toCoId' => $bestGlobalCid,
                        'toCoName' => (string)($winnerCo['name'] ?? $bestGlobalCid),
                        'fromCoId' => $prevHolderCid ?: null,
                        'fromCoName' => $prevHolderName ?: null,
                        'heightMm' => $bestGlobalH,
                        'scope' => $isTestCo ? 'TEST' : 'PROMO',
                        'timestamp' => $nowMs,
                        'date' => $nowIso
                    ]);
                    $state['recordHistory'] = array_slice($state['recordHistory'], 0, 100);
                    unset($winnerCo);
                }
            }
        }
    }

    // 2. Órbita (MKT_04, EXC_04, MKT_02)
    $hasPublishedNews = false;
    $hasPublishedMktAction = false;
    foreach (($state['news'] ?? []) as $nItem) {
        if (!is_array($nItem) || strtoupper((string)($nItem['status'] ?? '')) !== 'PUBLISHED') continue;
        if ((string)($nItem['coId'] ?? '') === $cid) {
            $hasPublishedNews = true;
            if (($nItem['sourceType'] ?? '') === 'MKT_ACTION' || !empty($nItem['mktActId'])) {
                $hasPublishedMktAction = true;
            }
        }
    }
    foreach (($co['marketingCampaigns'] ?? []) as $mc) {
        if (!is_array($mc)) continue;
        foreach (($mc['executedActions'] ?? []) as $exAct) {
            if (is_array($exAct) && !empty($exAct['publishedInOrbita'])) {
                $hasPublishedMktAction = true;
            }
        }
    }
    if ($hasPublishedNews) {
        $tryGrant('MKT_04', $curPhase);
        if (isset($active['EXC_04']) && !isset($co['achievements']['EXC_04'])) {
            $takenOrbita = false;
            foreach (($state['companies'] ?? []) as $oCid => $oCo) {
                if (!is_array($oCo) || isTestCompanyArr($oCo, (string)$oCid) !== $isTestCo) continue;
                if (isset($oCo['achievements']['EXC_04'])) {
                    $takenOrbita = true;
                    break;
                }
            }
            if (!$takenOrbita) $tryGrant('EXC_04', $curPhase);
        }
    }
    if ($hasPublishedMktAction) $tryGrant('MKT_02', $curPhase);

    // 3. Sponsor (MKT_01, EXC_05)
    $spTier = strtoupper(trim((string)($co['sponsorData']['tier'] ?? $co['sponsorAwarded'] ?? '')));
    if (in_array($spTier, ['PLATA', 'ORO'], true)) $tryGrant('MKT_01', $curPhase, ['tier' => $spTier]);
    if ($spTier === 'ORO') $tryGrant('EXC_05', $curPhase, ['tier' => $spTier]);

    // 4. IA (OPS_03: 7 por un mismo rol en una fase o 15 equipo en una fase)
    if (isset($active['OPS_03']) && !isset($co['achievements']['OPS_03'])) {
        $rolePhaseCounts = [];
        $teamPhaseCounts = [];
        foreach (($co['aiPrompts'] ?? []) as $pr) {
            if (!is_array($pr) || ($pr['status'] ?? '') !== 'APROBADO') continue;
            $ph = strtoupper(trim((string)($pr['phase'] ?? $curPhase)));
            $r = strtoupper(trim((string)($pr['role'] ?? 'TEAM')));
            $teamPhaseCounts[$ph] = ($teamPhaseCounts[$ph] ?? 0) + 1;
            $rolePhaseCounts[$ph . ':' . $r] = ($rolePhaseCounts[$ph . ':' . $r] ?? 0) + 1;
        }
        $hitOps03 = false;
        foreach ($teamPhaseCounts as $cnt) {
            if ($cnt >= 15) { $hitOps03 = true; break; }
        }
        if (!$hitOps03) {
            foreach ($rolePhaseCounts as $cnt) {
                if ($cnt >= 7) { $hitOps03 = true; break; }
            }
        }
        if ($hitOps03) $tryGrant('OPS_03', $curPhase);
    }

    // 5. Calidad documental / Entregables (CEO_03, CEO_01, GLB_10)
    if (isset($active['CEO_03']) && !isset($co['achievements']['CEO_03'])) {
        $cleanDelivered = 0;
        foreach (($co['deliverables'] ?? []) as $dk => $dv) {
            if (!is_array($dv) || empty($dv['driveUrl'])) continue;
            if (($dv['status'] ?? '') === 'DELIVERED_TO_TEACHER' && (int)($dv['returnCount'] ?? 0) === 0 && empty($dv['returnByTeacher'])) {
                $cleanDelivered++;
            }
        }
        if ($cleanDelivered >= 3) $tryGrant('CEO_03', $curPhase, ['cleanCount' => $cleanDelivered]);
    }

    // 6. Operaciones, B2B, I+D, HR y Eventos (TEC_02, TEC_03, OPS_02, GLB_08, CEO_02, GLB_07, SEC_04)
    if (isset($active['OPS_02']) && !isset($co['achievements']['OPS_02'])) {
        $ordStreak = 0;
        foreach (array_reverse(is_array($co['orders'] ?? null) ? $co['orders'] : []) as $ord) {
            if (!is_array($ord)) continue;
            $st = strtoupper((string)($ord['status'] ?? ''));
            if (strpos($st, 'RECHAZ') !== false || strpos($st, 'CANCEL') !== false) {
                $ordStreak = 0;
            } elseif ($st === 'EJECUTADO' || $st === 'ENTREGADO') {
                $ordStreak++;
                if ($ordStreak >= 5) break;
            }
        }
        if ($ordStreak >= 5) $tryGrant('OPS_02', $curPhase);
    }

    if (isset($active['TEC_03']) && !isset($co['achievements']['TEC_03'])) {
        foreach (($state['pendingCustom'] ?? []) as $pc) {
            if (!is_array($pc)) continue;
            $owner = (string)($pc['company'] ?? $pc['coId'] ?? '');
            $st = strtoupper((string)($pc['status'] ?? ''));
            if ($owner === $cid && ($st === 'APROBADO' || $st === 'APROBADA')) {
                $tryGrant('TEC_03', $curPhase);
                break;
            }
        }
    }

    if (isset($active['GLB_08']) && !isset($co['achievements']['GLB_08'])) {
        foreach (($state['b2bContracts'] ?? []) as $bc) {
            if (!is_array($bc)) continue;
            $st = strtoupper((string)($bc['status'] ?? ''));
            if ((string)($bc['sellerCoId'] ?? '') === $cid && in_array($st, ['APROBADO', 'EJECUTADO', 'VENDIDO'], true)) {
                $tryGrant('GLB_08', $curPhase);
                break;
            }
        }
        if (!isset($co['achievements']['GLB_08'])) {
            foreach (($state['b2bMarket'] ?? []) as $bm) {
                if (is_array($bm) && (string)($bm['sellerCoId'] ?? '') === $cid && strtoupper((string)($bm['status'] ?? '')) === 'VENDIDO') {
                    $tryGrant('GLB_08', $curPhase);
                    break;
                }
            }
        }
    }

    if (isset($active['TEC_02']) && !isset($co['achievements']['TEC_02'])) {
        $catPriceByName = [];
        foreach (($state['catalog'] ?? []) as $catIt) {
            if (is_array($catIt) && !empty($catIt['name'])) {
                $catPriceByName[mb_strtolower(trim((string)$catIt['name']), 'UTF-8')] = (float)($catIt['price'] ?? 0);
            }
        }
        foreach (($state['b2bContracts'] ?? []) as $bc) {
            if (!is_array($bc)) continue;
            $st = strtoupper((string)($bc['status'] ?? ''));
            if ((string)($bc['buyerCoId'] ?? '') === $cid && in_array($st, ['APROBADO', 'EJECUTADO', 'VENDIDO'], true)) {
                $itNameLow = mb_strtolower(trim((string)($bc['itemName'] ?? '')), 'UTF-8');
                $qty = max(1, (int)($bc['qty'] ?? 1));
                $unitPaid = ((float)($bc['price'] ?? 0)) / $qty;
                if (isset($catPriceByName[$itNameLow]) && $unitPaid > 0 && $unitPaid < $catPriceByName[$itNameLow]) {
                    $tryGrant('TEC_02', $curPhase);
                    break;
                }
            }
        }
    }

    if (isset($active['CEO_02']) && !isset($co['achievements']['CEO_02'])) {
        foreach (($co['inactivityReports'] ?? []) as $hr) {
            if (!is_array($hr)) continue;
            $st = strtoupper((string)($hr['status'] ?? ''));
            $tStart = parseMsTimestamp($hr['timestamp'] ?? $hr['createdAt'] ?? $hr['date'] ?? 0);
            $tEnd = parseMsTimestamp($hr['resolvedAt'] ?? 0);
            if ($st === 'RESUELTO' && $tStart > 0 && $tEnd >= $tStart && ($tEnd - $tStart) < (72 * 3600 * 1000)) {
                $tryGrant('CEO_02', $curPhase);
                break;
            }
        }
    }

    if (isset($active['GLB_07']) && !isset($co['achievements']['GLB_07']) && !empty($co['crisisAlerts'])) {
        foreach ($co['crisisAlerts'] as $ca) {
            if (!is_array($ca)) continue;
            $caTs = parseMsTimestamp($ca['timestamp'] ?? $ca['createdAt'] ?? $ca['date'] ?? 0);
            if ($caTs <= 0) continue;
            $windowEnd = $caTs + (48 * 3600 * 1000);
            foreach (($co['orders'] ?? []) as $ord) {
                if (!is_array($ord)) continue;
                $oTs = parseMsTimestamp($ord['updatedAt'] ?? $ord['timestamp'] ?? $ord['date'] ?? 0);
                if ($oTs >= $caTs && $oTs <= $windowEnd) {
                    $tryGrant('GLB_07', $curPhase);
                    break 2;
                }
            }
        }
    }

    // 7. Ventanas horarias oficiales del servidor (Europe/Madrid)
    $studentUsefulTriggers = ['REGISTER_AI_PROMPT', 'EXECUTE_PURCHASE', 'SUBMIT_DELIVERABLE', 'UPDATE_MARKETING', 'STATE_SYNC'];
    if (!empty($ctx['isStudentActor']) && in_array($triggerEvent, $studentUsefulTriggers, true)) {
        $hour = (int)$madridNow->format('G');
        $dow = (int)$madridNow->format('N'); // 6=Sab, 7=Dom
        if (($hour >= 20 && $hour <= 23) || $dow >= 6) {
            $tryGrant('SEC_05', $curPhase, ['madridTime' => $madridNow->format('Y-m-d H:i')]);
        }
        if ($hour >= 6 && $hour < 8) {
            $tryGrant('SEC_06', $curPhase, ['madridTime' => $madridNow->format('Y-m-d H:i')]);
        }
    }

    // 8. Sinergia Departamental GLB_11 (los 5 departamentos con >= 1 medalla individual)
    if (isset($active['GLB_11']) && !isset($co['achievements']['GLB_11'])) {
        $deptsHit = [];
        foreach (array_keys((array)($co['achievements'] ?? [])) as $mCode) {
            $rbd = $active[$mCode]['roleBonusDept'] ?? null;
            if ($rbd !== null) $deptsHit[$rbd] = true;
        }
        if (count($deptsHit) >= 5) {
            $tryGrant('GLB_11', $curPhase);
        }
    }

    // 9. Puntualidad Suiza CEO_01 (repetible por fase II/III/IV) y Línea de Vida GLB_10
    $phaseOrderMap = ['I' => 1, 'II' => 2, 'III' => 3, 'IV' => 4, 'V' => 5];
    $curPhaseOrd = $phaseOrderMap[$curPhase] ?? 2;
    $nonRevokedSanctions = 0;
    $revSancIds = array_flip(is_array($co['revokedSanctionIds'] ?? null) ? array_map('strval', $co['revokedSanctionIds']) : []);
    foreach (($co['sanctions'] ?? []) as $sanc) {
        if (!is_array($sanc)) continue;
        $sid = (string)($sanc['id'] ?? '');
        if (!empty($sanc['revoked']) || ($sid !== '' && isset($revSancIds[$sid]))) continue;
        $nonRevokedSanctions++;
    }
    if (isset($active['CEO_01']) && $nonRevokedSanctions === 0) {
        $phaseDocsMap = [
            'II' => ['budgetPostProto', 'preliminaryReport', 'flightDiary_f2', 'mathReportTwoPoints'],
            'III' => ['balanceSheet', 'hoja_taller_fyq', 'flightDiary_f3'],
            'IV' => ['incomeStatement', 'technicalReport', 'brandIdentity_apr', 'decisionDiary_apr', 'mathReportFinal']
        ];
        $deadlinesCfg = is_array($state['config']['deadlines'] ?? null) ? $state['config']['deadlines'] : [];
        $schedCfg = is_array($state['config']['deliverableSchedule'] ?? null) ? $state['config']['deliverableSchedule'] : [];
        foreach (['II', 'III', 'IV'] as $checkPh) {
            if ($curPhaseOrd <= ($phaseOrderMap[$checkPh] ?? 99)) continue;
            $allOnTime = true;
            foreach ($phaseDocsMap[$checkPh] as $dk) {
                $dv = $co['deliverables'][$dk] ?? null;
                if (!is_array($dv) || empty($dv['driveUrl']) || ($dv['status'] ?? '') !== 'DELIVERED_TO_TEACHER') {
                    $allOnTime = false;
                    break;
                }
                $dlStr = (string)($schedCfg[$dk]['deadline'] ?? $deadlinesCfg[$dk] ?? '');
                if ($dlStr !== '' && !empty($dv['firstDeliveredAt'])) {
                    $dlMs = parseMsTimestamp($dlStr);
                    $fdMs = parseMsTimestamp($dv['firstDeliveredAt']);
                    if ($dlMs > 0 && $fdMs > $dlMs) {
                        $allOnTime = false;
                        break;
                    }
                }
            }
            if ($allOnTime) {
                $tryGrant('CEO_01', $checkPh, ['phaseClosed' => $checkPh], true);
            }
        }
    }
    if (isset($active['GLB_10']) && !isset($co['achievements']['GLB_10'])) {
        $f123Docs = ['budgetInitial', 'businessModelDoc', 'businessModelCanvas', 'brandIdentity_dec', 'decisionDiary_dec', 'goniometerEvidence', 'mathReportDist', 'investorDossier', 'preliminaryReport', 'budgetPostProto', 'flightDiary_f2', 'mathReportTwoPoints', 'balanceSheet', 'hoja_taller_fyq', 'flightDiary_f3'];
        $allF123Ok = true;
        foreach ($f123Docs as $dk) {
            $dv = $co['deliverables'][$dk] ?? null;
            if (!is_array($dv) || empty($dv['driveUrl']) || ($dv['status'] ?? '') !== 'DELIVERED_TO_TEACHER') {
                $allF123Ok = false;
                break;
            }
        }
        if ($allF123Ok) $tryGrant('GLB_10', $curPhase);
    }

    // 10. SEC_01 (todos los roles activos en <48h desde inicio Fase II) y SEC_04 (0 conflictos HR al cierre F4)
    if (isset($active['SEC_01']) && !isset($co['achievements']['SEC_01']) && $curPhaseOrd >= 2) {
        $f2StartStr = (string)($state['config']['phaseDeadlines']['II']['openDate'] ?? '');
        $f2StartMs = $f2StartStr !== '' ? parseMsTimestamp($f2StartStr) : 0;
        if ($f2StartMs > 0) {
            $f2EndMs = $f2StartMs + (48 * 3600 * 1000);
            $rolesLogin = is_array($co['loginStats']['roles'] ?? null) ? $co['loginStats']['roles'] : [];
            $allFiveActive = true;
            foreach (['CEO', 'TECNICO', 'FINANZAS', 'MARKETING', 'OPERACIONES_IA'] as $reqRole) {
                $rInfo = $rolesLogin[$reqRole] ?? null;
                $rLast = is_array($rInfo) ? parseMsTimestamp($rInfo['lastLogin'] ?? 0) : 0;
                if (!$rInfo || (int)($rInfo['count'] ?? 0) <= 0 || $rLast < $f2StartMs || $rLast > $f2EndMs) {
                    $allFiveActive = false;
                    break;
                }
            }
            if ($allFiveActive) $tryGrant('SEC_01', 'II');
        }
    }
    if (isset($active['SEC_04']) && !isset($co['achievements']['SEC_04']) && $curPhaseOrd >= 5 && empty($co['inactivityReports'])) {
        $tryGrant('SEC_04', 'IV');
    }

    return [
        'unlocked' => $unlocked,
        'stolen' => $stolen,
        'modifiedCompanyIds' => array_keys($modifiedCos)
    ];
}

function saveDataUrlToMediaFile(string $dataUrl, int $minBytes = 12288): ?string {
    if (strlen($dataUrl) < $minBytes || stripos($dataUrl, 'data:image/') !== 0) {
        return null;
    }
    if (!preg_match('#^data:image/(webp|jpeg|jpg|png|gif);base64,([A-Za-z0-9+/=\s]+)$#i', $dataUrl, $m)) {
        return null;
    }
    $ext = strtolower($m[1]) === 'jpeg' ? 'jpg' : strtolower($m[1]);
    $bytes = base64_decode(preg_replace('/\s+/', '', $m[2]), true);
    if ($bytes === false || strlen($bytes) < $minBytes || strlen($bytes) > 4 * 1024 * 1024) {
        return null;
    }
    $mediaDir = dirname(__DIR__) . '/data/media';
    if (!is_dir($mediaDir)) {
        @mkdir($mediaDir, 0755, true);
    }
    $fileName = substr(sha1($bytes), 0, 24) . '.' . $ext;
    $fullPath = $mediaDir . '/' . $fileName;
    if (!file_exists($fullPath)) {
        if (@file_put_contents($fullPath, $bytes, LOCK_EX) === false) {
            return null;
        }
    }
    return '/api/media/' . $fileName;
}

function isAllowedRemoteMediaUrl(string $url): bool {
    $parts = @parse_url($url);
    if (!$parts || empty($parts['scheme']) || empty($parts['host'])) return false;
    $scheme = strtolower((string)$parts['scheme']);
    if ($scheme !== 'http' && $scheme !== 'https') return false;
    $host = strtolower((string)$parts['host']);
    if ($host === 'localhost' || $host === '127.0.0.1' || $host === '::1') return false;
    $ip = @gethostbyname($host);
    if ($ip && filter_var($ip, FILTER_VALIDATE_IP)) {
        if (!filter_var($ip, FILTER_VALIDATE_IP, FILTER_FLAG_NO_PRIV_RANGE | FILTER_FLAG_NO_RES_RANGE)) {
            return false;
        }
    }
    return true;
}

function saveRemoteImageUrlToMedia(string $imgUrl): ?string {
    $imgUrl = trim($imgUrl);
    if ($imgUrl === '' || !isAllowedRemoteMediaUrl($imgUrl)) return null;
    $body = '';
    $ctype = '';
    if (function_exists('curl_init')) {
        $curUrl = $imgUrl;
        for ($hop = 0; $hop < 3; $hop++) {
            $ch = curl_init($curUrl);
            curl_setopt_array($ch, [
                CURLOPT_RETURNTRANSFER => true,
                CURLOPT_HEADER => true,
                CURLOPT_FOLLOWLOCATION => false,
                CURLOPT_TIMEOUT => 9,
                CURLOPT_CONNECTTIMEOUT => 5,
                CURLOPT_USERAGENT => 'MARS-KET-Orbita/2.0 (Educational Classroom Press)',
                CURLOPT_SSL_VERIFYPEER => true
            ]);
            $raw = curl_exec($ch);
            $status = (int)curl_getinfo($ch, CURLINFO_HTTP_CODE);
            $hdrSize = (int)curl_getinfo($ch, CURLINFO_HEADER_SIZE);
            $ctype = (string)curl_getinfo($ch, CURLINFO_CONTENT_TYPE);
            curl_close($ch);
            if (!is_string($raw)) break;
            $hdrs = substr($raw, 0, $hdrSize);
            $resBody = substr($raw, $hdrSize);
            if (in_array($status, [301, 302, 303, 307, 308], true) && preg_match('/^Location:\s*(.+)$/im', $hdrs, $lm)) {
                $loc = trim($lm[1]);
                if (strpos($loc, '//') === 0) {
                    $p = @parse_url($curUrl);
                    $loc = ($p['scheme'] ?? 'https') . ':' . $loc;
                } elseif (strpos($loc, '/') === 0) {
                    $p = @parse_url($curUrl);
                    $loc = ($p['scheme'] ?? 'https') . '://' . ($p['host'] ?? '') . $loc;
                }
                if (!isAllowedRemoteMediaUrl($loc)) break;
                $curUrl = $loc;
                continue;
            }
            if ($status >= 200 && $status < 300) {
                $body = $resBody;
            }
            break;
        }
    } else {
        $ctx = stream_context_create([
            'http' => [
                'method' => 'GET',
                'timeout' => 9,
                'follow_location' => 0,
                'header' => "User-Agent: MARS-KET-Orbita/2.0\r\n"
            ]
        ]);
        $res = @file_get_contents($imgUrl, false, $ctx);
        if (is_string($res)) $body = $res;
    }
    if (strlen($body) <= 256 || strlen($body) > 4 * 1024 * 1024) return null;
    $ctype = strtolower(trim(explode(';', $ctype)[0] ?? ''));
    if (strpos($ctype, 'image/') !== 0 && class_exists('finfo')) {
        $finfo = new \finfo(FILEINFO_MIME_TYPE);
        $detected = (string)$finfo->buffer($body);
        if (strpos($detected, 'image/') === 0) $ctype = $detected;
    }
    $extMap = [
        'image/jpeg' => 'jpg',
        'image/jpg' => 'jpg',
        'image/png' => 'png',
        'image/webp' => 'webp',
        'image/gif' => 'gif'
    ];
    if (!isset($extMap[$ctype])) return null;
    $ext = $extMap[$ctype];
    $mediaDir = dirname(__DIR__) . '/data/media';
    if (!is_dir($mediaDir)) {
        @mkdir($mediaDir, 0755, true);
    }
    $fileName = substr(sha1($body), 0, 24) . '.' . $ext;
    $fullPath = $mediaDir . '/' . $fileName;
    if (!file_exists($fullPath)) {
        if (@file_put_contents($fullPath, $body, LOCK_EX) === false) {
            return null;
        }
    }
    return '/api/media/' . $fileName;
}

function externalizeBase64ImagesRecursive(&$node, int $minBytes = 12288): bool {
    if (!is_array($node)) return false;
    $changed = false;
    foreach ($node as $k => &$v) {
        if (is_string($k) && ($k === 'authVault' || $k === 'roles' || $k === 'accessCode')) {
            continue;
        }
        if (is_array($v)) {
            if (externalizeBase64ImagesRecursive($v, $minBytes)) {
                $changed = true;
            }
        } elseif (is_string($v) && strlen($v) >= $minBytes && stripos($v, 'data:image/') === 0) {
            $savedUrl = saveDataUrlToMediaFile($v, $minBytes);
            if ($savedUrl !== null) {
                $v = $savedUrl;
                $changed = true;
            }
        }
    }
    unset($v);
    return $changed;
}

function externalizeBase64ImagesInState(array &$state, int $minBytes = 12288): bool {
    $changed = false;
    foreach (['news', 'printEditions', 'printAdLibrary', 'catalog', 'realCompanyLogos', 'companies'] as $rootKey) {
        if (isset($state[$rootKey]) && is_array($state[$rootKey])) {
            if (externalizeBase64ImagesRecursive($state[$rootKey], $minBytes)) {
                $changed = true;
            }
        }
    }
    return $changed;
}

function checkLoginRateLimit(PDO $pdo, string $key, int $maxAttempts = 8): bool {
    try {
        $pdo->exec("CREATE TABLE IF NOT EXISTS login_attempts (k TEXT PRIMARY KEY, fails INTEGER NOT NULL DEFAULT 0, reset_at INTEGER NOT NULL)");
        $stmt = $pdo->prepare("SELECT fails, reset_at FROM login_attempts WHERE k = :k");
        $stmt->execute([':k' => $key]);
        $r = $stmt->fetch();
        if ($r && (int)$r['reset_at'] > time() && (int)$r['fails'] >= $maxAttempts) {
            return false;
        }
    } catch (\Exception $e) {}
    return true;
}

function recordLoginAttempt(PDO $pdo, string $key, bool $success): void {
    try {
        $now = time();
        if ($success) {
            $pdo->prepare("DELETE FROM login_attempts WHERE k = :k")->execute([':k' => $key]);
            return;
        }
        $stmt = $pdo->prepare("SELECT fails, reset_at FROM login_attempts WHERE k = :k");
        $stmt->execute([':k' => $key]);
        $r = $stmt->fetch();
        $fails = ($r && (int)$r['reset_at'] > $now) ? ((int)$r['fails'] + 1) : 1;
        $resetAt = ($r && (int)$r['reset_at'] > $now) ? (int)$r['reset_at'] : ($now + 300);
        $pdo->prepare("INSERT OR REPLACE INTO login_attempts (k, fails, reset_at) VALUES (:k, :f, :r)")->execute([':k' => $key, ':f' => $fails, ':r' => $resetAt]);
    } catch (\Exception $e) {}
}

function verifySession(?PDO $pdo = null): array {
    $token = getAuthorizationToken();
    if (!$token) {
        return ['authorized' => false, 'isCoordinator' => false, 'role' => null, 'isAdmin' => false];
    }

    if ($pdo === null) {
        $pdo = getDatabaseConnection();
    }

    // Validación criptográfica HMAC-SHA256 obligatoria (formato MKT2.<payload>.<sig>)
    if (strpos($token, 'MKT2.') === 0) {
        $claims = verifySignedSessionToken($pdo, $token);
        if (!$claims) {
            return ['authorized' => false, 'isCoordinator' => false, 'role' => null, 'isAdmin' => false];
        }
        $typ = (string)($claims['typ'] ?? '');
        if ($typ === 'T') {
            $role = (string)($claims['role'] ?? '');
            $rLower = strtolower($role);
            $isCoord = strpos($rLower, 'coord') !== false || $rLower === 'coordinador';
            $teacherRoles = ['FYQ', 'ECO', 'MAT', 'LEN', 'ING', 'LYE'];
            $isTeacherRole = in_array(strtoupper($role), $teacherRoles, true) || $isCoord;
            if (!$isTeacherRole) {
                return ['authorized' => false, 'isCoordinator' => false, 'role' => null, 'isAdmin' => false];
            }
            $tokenStamp = (int)($claims['stamp'] ?? 0);
            try {
                $stT = $pdo->prepare("SELECT json_extract(data, '$.config.teachers.' || :role || '.pinUpdatedAt') FROM state WHERE id = 'current'");
                $stT->execute([':role' => $role]);
                $srvPinStamp = (int)($stT->fetchColumn() ?: 0);
                if ($srvPinStamp > 0 && $tokenStamp < $srvPinStamp) {
                    return ['authorized' => false, 'isCoordinator' => false, 'role' => null, 'isAdmin' => false];
                }
            } catch (\Throwable $e) {}
            return [
                'authorized' => true,
                'isCoordinator' => $isCoord,
                'isTeacher' => true,
                'role' => $role,
                'isAdmin' => true,
                'stamp' => $tokenStamp
            ];
        }
        if ($typ === 'V') {
            return [
                'authorized' => false,
                'isCoordinator' => false,
                'isVip' => true,
                'isStudent' => false,
                'role' => 'VIP_READER',
                'coId' => 'vip_reader',
                'isAdmin' => false,
                'stamp' => (int)($claims['stamp'] ?? 1)
            ];
        }
        if ($typ === 'S') {
            $coId = (string)($claims['coId'] ?? '');
            $role = (string)($claims['role'] ?? '');
            if (!isValidCompanyId($coId) || !isValidStudentRole($role)) {
                return ['authorized' => false, 'isCoordinator' => false, 'role' => null, 'isAdmin' => false];
            }
            $tokenStamp = (int)($claims['stamp'] ?? 0);
            try {
                $stS = $pdo->prepare("SELECT json_extract(data, '$.\"companies\".\"' || :cid || '\".authUpdatedAt') AS ast, json_extract(data, '$.\"companies\".\"' || :cid || '\".authVault.roles.AUXILIAR') AS aux_v, json_extract(data, '$.\"companies\".\"' || :cid || '\".roles.AUXILIAR') AS aux_r FROM state WHERE id = 'current'");
                $stS->execute([':cid' => $coId]);
                $rowS = $stS->fetch();
                $srvAuthStamp = (int)($rowS['ast'] ?? 0);
                if ($srvAuthStamp > 0 && $tokenStamp < $srvAuthStamp) {
                    return ['authorized' => false, 'isCoordinator' => false, 'role' => null, 'isAdmin' => false];
                }
                if ($role === 'AUXILIAR' && !in_array($coId, ['sandbox_master', 'sandbox_student'], true)) {
                    $hasAuxPin = !empty($rowS['aux_v']) || (!empty($rowS['aux_r']) && strtoupper(trim((string)$rowS['aux_r'])) !== 'PROTECTED');
                    if (!$hasAuxPin) {
                        return ['authorized' => false, 'isCoordinator' => false, 'role' => null, 'isAdmin' => false];
                    }
                }
            } catch (\Throwable $e) {}
            return [
                'authorized' => false,
                'isCoordinator' => false,
                'isStudent' => true,
                'role' => $role,
                'coId' => $coId,
                'isAdmin' => false,
                'stamp' => $tokenStamp
            ];
        }
    }

    return ['authorized' => false, 'isCoordinator' => false, 'role' => null, 'isAdmin' => false];
}

function redactFinalContestForClient(array $fc, bool $includeContestDraft = false): array {
    $isPublished = !empty($fc['published']);
    $nextFinalists = (isset($fc['finalists']) && is_array($fc['finalists']) && count($fc['finalists']) > 0)
        ? $fc['finalists']
        : new \stdClass();
    if (!$includeContestDraft && !$isPublished) {
        return [
            'finalists' => $nextFinalists,
            'launches' => new \stdClass(),
            'podium' => ['first' => null, 'second' => null, 'third' => null],
            'roleAwards' => ['CEO' => null, 'TECNICO' => null, 'FINANZAS' => null, 'MARKETING' => null, 'OPERACIONES' => null],
            'published' => false,
            'publishedAt' => null,
            'updatedAt' => (int)($fc['updatedAt'] ?? 0)
        ];
    }
    $fc['finalists'] = $nextFinalists;
    if (!isset($fc['launches']) || !is_array($fc['launches']) || count($fc['launches']) === 0) {
        $fc['launches'] = new \stdClass();
    }
    return $fc;
}

function purgeCompanyFromFinalContest(&$fc, string $delCid): void {
    if (!is_array($fc) || $delCid === '') return;
    if (isset($fc['finalists']) && is_array($fc['finalists'])) {
        foreach ($fc['finalists'] as $cls => $cid) {
            if ($cid === $delCid) {
                unset($fc['finalists'][$cls]);
            }
        }
    }
    if (isset($fc['launches']) && is_array($fc['launches'])) {
        unset($fc['launches'][$delCid]);
    }
    if (isset($fc['podium']) && is_array($fc['podium'])) {
        foreach (['first', 'second', 'third'] as $slot) {
            if (($fc['podium'][$slot] ?? null) === $delCid) {
                $fc['podium'][$slot] = null;
            }
        }
    }
    if (isset($fc['roleAwards']) && is_array($fc['roleAwards'])) {
        foreach ($fc['roleAwards'] as $rKey => $cid) {
            if ($cid === $delCid) {
                $fc['roleAwards'][$rKey] = null;
            }
        }
    }
}

function sanitizeStateForClient(array $state, bool $includeContestDraft = false, bool $includeTeacherPrivate = false, ?string $viewerCompanyId = null): array {
    if (isset($state['config']) && is_array($state['config'])) {
        if (isset($state['config']['teachers']) && is_array($state['config']['teachers'])) {
            foreach ($state['config']['teachers'] as $tk => &$t) {
                if (is_array($t)) {
                    unset($t['pin']);
                }
            }
            unset($t);
        }
        foreach (['teachers', 'deadlines', 'deliverableSchedule', 'contractWindows', 'structuredRubrics', 'subjectRubrics', 'subjectWeights', 'featureFlags', 'leagueWeights'] as $cfgDict) {
            if (!isset($state['config'][$cfgDict]) || !is_array($state['config'][$cfgDict]) || count($state['config'][$cfgDict]) === 0) {
                $state['config'][$cfgDict] = new \stdClass();
            }
        }
    }
    if (isset($state['companies']) && is_array($state['companies'])) {
        foreach ($state['companies'] as $cid => &$co) {
            if (is_array($co)) {
                unset($co['authVault'], $co['roles'], $co['accessCode']);
                $co['medalsCount'] = (isset($co['achievements']) && is_array($co['achievements'])) ? count($co['achievements']) : 0;
                if (!$includeContestDraft && isset($co['auxRoleRequest']) && is_array($co['auxRoleRequest'])) {
                    unset($co['auxRoleRequest']['pin']);
                }
                if (!$includeTeacherPrivate) {
                    unset($co['inactivityReports']);
                    if ($viewerCompanyId === null || (string)$cid !== $viewerCompanyId) {
                        unset($co['achievements'], $co['achievementsRadar'], $co['grades']);
                    } else {
                        $co['achievementsRadar'] = computeRadarForCompanyServer($state, $co, (string)$cid);
                    }
                } else {
                    $co['achievementsRadar'] = computeRadarForCompanyServer($state, $co, (string)$cid);
                }
                normalizeCompanyDictsForJson($co);
            }
        }
        unset($co);
        if (count($state['companies']) === 0) {
            $state['companies'] = new \stdClass();
        }
    }
    if (!$includeTeacherPrivate) {
        unset($state['securityIncidents']);
    }
    if (isset($state['finalContest']) && is_array($state['finalContest'])) {
        $state['finalContest'] = redactFinalContestForClient($state['finalContest'], $includeContestDraft);
    }
    if (isset($state['realCompanyLogos']) && is_array($state['realCompanyLogos']) && count($state['realCompanyLogos']) === 0) {
        $state['realCompanyLogos'] = new \stdClass();
    }
    if (!$includeContestDraft) {
        unset($state['printEditions'], $state['printAdLibrary'], $state['deletedPrintEditionIds']);
        if (isset($state['config']['orbita'])) {
            unset($state['config']['orbita']);
        }
        if (isset($state['news']) && is_array($state['news'])) {
            $state['news'] = array_values(array_filter($state['news'], function ($it) {
                return is_array($it) && strtoupper((string)($it['status'] ?? 'PUBLISHED')) !== 'DRAFT';
            }));
        }
    }
    unset($state['officialNews']);
    return $state;
}

function ensureMarketingTariffsInState(array &$state): bool {
    if (!isset($state['companies']) || !is_array($state['companies'])) {
        return false;
    }
    $changed = false;
    $tariffMap = [
        'MK-HYB' => ['old' => 450, 'new' => 375],
        'MK-SUP' => ['old' => 750, 'new' => 550]
    ];
    foreach ($state['companies'] as $cid => &$co) {
        if (!is_array($co) || !isset($co['marketingCampaigns']) || !is_array($co['marketingCampaigns'])) {
            continue;
        }
        $ledgerChanged = false;
        foreach ($co['marketingCampaigns'] as &$c) {
            if (!is_array($c)) continue;
            $pkgId = (string)($c['packageId'] ?? '');
            if ($pkgId === '' || !isset($tariffMap[$pkgId])) {
                $nm = mb_strtolower((string)($c['packageName'] ?? ($c['title'] ?? '')), 'UTF-8');
                if (strpos($nm, 'despegue híbrido') !== false || strpos($nm, 'despegue hibrido') !== false) $pkgId = 'MK-HYB';
                elseif (strpos($nm, 'supernova') !== false) $pkgId = 'MK-SUP';
            }
            if ($pkgId === '' || !isset($tariffMap[$pkgId])) continue;
            $oldP = $tariffMap[$pkgId]['old'];
            $newP = $tariffMap[$pkgId]['new'];
            $curP = (int)round((float)($c['price'] ?? ($c['cost'] ?? 0)));
            if ($curP !== $oldP) continue;

            $st = (string)($c['status'] ?? '');
            $nowMs = (int)round(microtime(true) * 1000);
            if ($st === 'PENDIENTE_FINANZAS') {
                $c['originalPrice'] = $oldP;
                $c['price'] = $newP;
                if (array_key_exists('cost', $c)) $c['cost'] = $newP;
                $c['priceAdjustedV2089'] = true;
                $c['updatedAt'] = $nowMs;
                $co['updatedAt'] = $nowMs;
                $changed = true;
            } elseif ($st === 'ACTIVO' || $st === 'COMPLETADO') {
                $diff = $oldP - $newP;
                $adjTxId = 'MKT-ADJ-' . (string)($c['id'] ?? $pkgId);
                if (!isset($co['ledger']) || !is_array($co['ledger'])) $co['ledger'] = [];
                $already = false;
                foreach ($co['ledger'] as $tx) {
                    if (is_array($tx) && (((string)($tx['id'] ?? '') === $adjTxId) || ((string)($tx['tx_id'] ?? '') === $adjTxId))) {
                        $already = true;
                        break;
                    }
                }
                if (!$already && $diff > 0) {
                    $pkgLabel = (string)($c['packageName'] ?? $pkgId);
                    array_unshift($co['ledger'], [
                        'id' => $adjTxId,
                        'tx_id' => $adjTxId,
                        'date' => date('d/m/Y, H:i:s'),
                        'concept' => "[AJUSTE TARIFA AEE] Devolución diferencia {$pkgLabel} ({$oldP} → {$newP} €v)",
                        'dept' => 'MARKETING',
                        'delta' => $diff,
                        'timestamp' => $nowMs,
                        'final' => 0
                    ]);
                    $ledgerChanged = true;
                }
                $c['originalPrice'] = $oldP;
                $c['price'] = $newP;
                if (array_key_exists('cost', $c)) $c['cost'] = $newP;
                $c['priceAdjustedV2089'] = true;
                $c['updatedAt'] = $nowMs;
                $co['updatedAt'] = $nowMs;
                $changed = true;
            }
        }
        unset($c);
        if ($ledgerChanged) {
            $initBal = isset($co['initialBalance']) ? (float)$co['initialBalance'] : 2400.0;
            $sumDelta = 0.0;
            foreach ($co['ledger'] as $tx) {
                if (is_array($tx)) $sumDelta += (float)($tx['delta'] ?? 0);
            }
            $co['balance'] = round($initBal + $sumDelta, 2);
            if (isset($co['ledger'][0]) && is_array($co['ledger'][0]) && strpos((string)($co['ledger'][0]['id'] ?? ''), 'MKT-ADJ-') === 0) {
                $co['ledger'][0]['final'] = $co['balance'];
            }
        }
        // Respaldo sobre Ledger por si la ficha del pack cambió antes de abonarse la diferencia
        if (isset($co['ledger']) && is_array($co['ledger'])) {
            $fbDefs = [
                ['id' => 'MKT-ADJ-LEDGER-HYB', 'old' => -450, 'diff' => 75, 'match' => ['despegue híbrido', 'despegue hibrido'], 'label' => 'Despegue Híbrido (450 → 375 €v)'],
                ['id' => 'MKT-ADJ-LEDGER-SUP', 'old' => -750, 'diff' => 200, 'match' => ['supernova'], 'label' => 'Cobertura Supernova (750 → 550 €v)']
            ];
            $fbChanged = false;
            foreach ($fbDefs as $fb) {
                $hasOld = false;
                $hasAdj = false;
                foreach ($co['ledger'] as $tx) {
                    if (!is_array($tx)) continue;
                    $cLow = mb_strtolower((string)($tx['concept'] ?? ''), 'UTF-8');
                    $tid = (string)($tx['id'] ?? ($tx['tx_id'] ?? ''));
                    $dVal = (int)round((float)($tx['delta'] ?? 0));
                    if ($dVal === $fb['old']) {
                        foreach ($fb['match'] as $m) {
                            if (strpos($cLow, $m) !== false) { $hasOld = true; break; }
                        }
                    }
                    if ($dVal > 0 && strpos($tid, 'MKT-ADJ-') === 0) {
                        foreach ($fb['match'] as $m) {
                            if (strpos($cLow, $m) !== false) { $hasAdj = true; break; }
                        }
                        if (strpos($cLow, 'ajuste tarifa') !== false) $hasAdj = true;
                    }
                }
                if ($hasOld && !$hasAdj) {
                    $nowFb = (int)round(microtime(true) * 1000);
                    array_unshift($co['ledger'], [
                        'id' => $fb['id'],
                        'tx_id' => $fb['id'],
                        'date' => date('d/m/Y, H:i:s'),
                        'concept' => '[AJUSTE TARIFA AEE] Devolución diferencia ' . $fb['label'],
                        'dept' => 'MARKETING',
                        'delta' => $fb['diff'],
                        'timestamp' => $nowFb,
                        'final' => 0
                    ]);
                    $co['updatedAt'] = $nowFb;
                    $fbChanged = true;
                    $changed = true;
                }
            }
            if ($fbChanged) {
                $initBal = isset($co['initialBalance']) ? (float)$co['initialBalance'] : 2400.0;
                $sumDelta = 0.0;
                foreach ($co['ledger'] as $tx) {
                    if (is_array($tx)) $sumDelta += (float)($tx['delta'] ?? 0);
                }
                $co['balance'] = round($initBal + $sumDelta, 2);
                if (isset($co['ledger'][0]) && is_array($co['ledger'][0]) && strpos((string)($co['ledger'][0]['id'] ?? ''), 'MKT-ADJ-') === 0) {
                    $co['ledger'][0]['final'] = $co['balance'];
                }
            }
        }
    }
    unset($co);
    return $changed;
}

function ensureTestCompaniesInState(array &$state): bool {
    $changed = ensureMarketingTariffsInState($state);
    if (isset($state['config']['teachers']) && is_array($state['config']['teachers']) && array_key_exists('BIO', $state['config']['teachers'])) {
        unset($state['config']['teachers']['BIO']);
        $changed = true;
    }
    if (!isset($state['companies']) || !is_array($state['companies'])) {
        $state['companies'] = [];
    }
    $defs = [
        'sandbox_master' => [
            'name' => 'MARS-X SANDBOX (PRUEBAS)',
            'code' => 'TEST-0000',
            'unlockAllContracts' => true
        ],
        'sandbox_student' => [
            'name' => 'MARS-X ALUMNO (ESTÁNDAR)',
            'code' => 'TEST-1111',
            'unlockAllContracts' => false
        ]
    ];
    $allRoles = ['CEO', 'TECNICO', 'FINANZAS', 'MARKETING', 'OPERACIONES_IA', 'AUXILIAR'];
    foreach ($defs as $cid => $meta) {
        if (!isset($state['companies'][$cid]) || !is_array($state['companies'][$cid])) {
            $state['companies'][$cid] = [
                'id' => $cid,
                'name' => $meta['name'],
                'classGroup' => 'TEST',
                'balance' => 2400,
                'isTestCompany' => true,
                'unlockAllContracts' => $meta['unlockAllContracts'],
                'slogan' => '',
                'valueProposition' => '',
                'roles' => [],
                'authVault' => ['code' => encodeSecret($meta['code']), 'roles' => []],
                'deliverables' => new \stdClass(),
                'contracts' => new \stdClass(),
                'ledger' => [],
                'orders' => [],
                'flightTests' => [],
                'authUpdatedAt' => 0
            ];
            foreach ($allRoles as $r) {
                $state['companies'][$cid]['authVault']['roles'][$r] = encodeSecret('1234');
                $state['companies'][$cid]['roles'][$r] = 'PROTECTED';
            }
            $changed = true;
            continue;
        }
        $co = &$state['companies'][$cid];
        if (empty($co['name']) || $co['name'] === strtoupper($cid)) {
            $co['name'] = $meta['name'];
            $changed = true;
        }
        if (($co['classGroup'] ?? '') !== 'TEST') {
            $co['classGroup'] = 'TEST';
            $changed = true;
        }
        if (empty($co['isTestCompany'])) {
            $co['isTestCompany'] = true;
            $changed = true;
        }
        if (!isset($co['unlockAllContracts']) || (bool)$co['unlockAllContracts'] !== $meta['unlockAllContracts']) {
            $co['unlockAllContracts'] = $meta['unlockAllContracts'];
            $changed = true;
        }
        if (!isset($co['authVault']) || !is_array($co['authVault'])) {
            $co['authVault'] = ['code' => '', 'roles' => []];
            $changed = true;
        }
        if (empty($co['authVault']['code'])) {
            $plainCode = !empty($co['accessCode']) ? (string)$co['accessCode'] : $meta['code'];
            $co['authVault']['code'] = encodeSecret(strtoupper(trim($plainCode)));
            unset($co['accessCode']);
            $changed = true;
        }
        if (!isset($co['authVault']['roles']) || !is_array($co['authVault']['roles'])) {
            $co['authVault']['roles'] = [];
            $changed = true;
        }
        if (!isset($co['roles']) || !is_array($co['roles'])) {
            $co['roles'] = [];
            $changed = true;
        }
        foreach ($allRoles as $r) {
            if (empty($co['authVault']['roles'][$r])) {
                $existingPlain = (string)($co['roles'][$r] ?? '');
                $pinVal = ($existingPlain !== '' && strtoupper($existingPlain) !== 'PROTECTED' && strpos($existingPlain, 'VLT_') !== 0)
                    ? $existingPlain
                    : '1234';
                $co['authVault']['roles'][$r] = encodeSecret($pinVal);
                $co['roles'][$r] = 'PROTECTED';
                $changed = true;
            }
        }
        if (!isset($co['deliverables']) || !is_array($co['deliverables'])) { $co['deliverables'] = new \stdClass(); $changed = true; }
        if (!isset($co['contracts']) || !is_array($co['contracts'])) { $co['contracts'] = new \stdClass(); $changed = true; }
        if (!isset($co['ledger']) || !is_array($co['ledger'])) { $co['ledger'] = []; $changed = true; }
        if (!isset($co['orders']) || !is_array($co['orders'])) { $co['orders'] = []; $changed = true; }
        if (!isset($co['flightTests']) || !is_array($co['flightTests'])) { $co['flightTests'] = []; $changed = true; }
        unset($co);
    }
    return $changed;
}

// 5. Despacho Atómico de Endpoints
try {
    $pdo = getDatabaseConnection();

    // -------------------------------------------------------------------------
    // 0. ENDPOINT MEDIA ESTÁTICA EN DISCO (/api/media/upload y /api/media/<file>)
    // -------------------------------------------------------------------------
    if ($endpoint === 'media/upload') {
        if ($method === 'OPTIONS') { http_response_code(200); exit; }
        if ($method !== 'POST') {
            http_response_code(405);
            echo json_encode(['error' => 'Method Not Allowed']);
            exit;
        }
        $authMedia = verifySession($pdo);
        if (empty($authMedia['isTeacher']) && empty($authMedia['isCoordinator']) && empty($authMedia['isAdmin'])) {
            http_response_code(403);
            echo json_encode(['error' => 'UNAUTHORIZED_MEDIA_UPLOAD', 'message' => 'Solo profesorado y coordinación pueden subir imágenes.'], JSON_UNESCAPED_UNICODE);
            exit;
        }
        $mediaPayload = json_decode($rawInput, true);
        $dataUrl = is_array($mediaPayload) ? (string)($mediaPayload['dataUrl'] ?? '') : '';
        if (!preg_match('#^data:image/(webp|jpeg|jpg|png|gif);base64,([A-Za-z0-9+/=\s]+)$#i', $dataUrl, $m)) {
            http_response_code(400);
            echo json_encode(['error' => 'INVALID_IMAGE_DATAURL', 'message' => 'Formato de imagen no válido.'], JSON_UNESCAPED_UNICODE);
            exit;
        }
        $ext = strtolower($m[1]) === 'jpeg' ? 'jpg' : strtolower($m[1]);
        $bytes = base64_decode(preg_replace('/\s+/', '', $m[2]), true);
        if ($bytes === false || strlen($bytes) === 0 || strlen($bytes) > 4 * 1024 * 1024) {
            http_response_code(413);
            echo json_encode(['error' => 'MEDIA_TOO_LARGE', 'message' => 'La imagen supera los 4 MB tras compresión.'], JSON_UNESCAPED_UNICODE);
            exit;
        }
        $mediaDir = dirname(__DIR__) . '/data/media';
        if (!is_dir($mediaDir)) {
            @mkdir($mediaDir, 0755, true);
        }
        $fileName = substr(sha1($bytes), 0, 24) . '.' . $ext;
        $fullPath = $mediaDir . '/' . $fileName;
        if (!file_exists($fullPath)) {
            if (@file_put_contents($fullPath, $bytes, LOCK_EX) === false) {
                http_response_code(500);
                echo json_encode(['error' => 'MEDIA_WRITE_FAILED', 'message' => 'No se pudo guardar la imagen en disco.'], JSON_UNESCAPED_UNICODE);
                exit;
            }
        }
        header('Content-Type: application/json; charset=utf-8');
        echo json_encode([
            'success' => true,
            'url' => '/api/media/' . $fileName,
            'bytes' => strlen($bytes)
        ], JSON_UNESCAPED_UNICODE);
        exit;
    }

    if ($endpoint === 'media/fetch-remote') {
        if ($method === 'OPTIONS') { http_response_code(200); exit; }
        if ($method !== 'POST') {
            http_response_code(405);
            echo json_encode(['error' => 'Method Not Allowed']);
            exit;
        }
        $authMedia = verifySession($pdo);
        if (empty($authMedia['isTeacher']) && empty($authMedia['isCoordinator']) && empty($authMedia['isAdmin'])) {
            http_response_code(403);
            echo json_encode(['error' => 'UNAUTHORIZED_MEDIA_UPLOAD', 'message' => 'Solo profesorado y coordinación pueden guardar imágenes.'], JSON_UNESCAPED_UNICODE);
            exit;
        }
        $mediaPayload = json_decode($rawInput, true);
        $remoteUrl = is_array($mediaPayload) ? trim((string)($mediaPayload['url'] ?? '')) : '';
        if ($remoteUrl === '' || !isAllowedRemoteMediaUrl($remoteUrl)) {
            http_response_code(400);
            echo json_encode(['error' => 'INVALID_IMAGE_URL', 'message' => 'URL de imagen no válida o restringida.'], JSON_UNESCAPED_UNICODE);
            exit;
        }
        $savedUrl = saveRemoteImageUrlToMedia($remoteUrl);
        if ($savedUrl === null) {
            http_response_code(422);
            echo json_encode(['error' => 'REMOTE_IMAGE_FETCH_FAILED', 'message' => 'No se pudo descargar una imagen válida desde esa URL.'], JSON_UNESCAPED_UNICODE);
            exit;
        }
        header('Content-Type: application/json; charset=utf-8');
        echo json_encode([
            'success' => true,
            'url' => $savedUrl
        ], JSON_UNESCAPED_UNICODE);
        exit;
    }

    if (preg_match('#^media/([a-f0-9]{16,40}\.(webp|jpg|jpeg|png|gif))$#i', $endpoint, $m)) {
        if ($method !== 'GET' && $method !== 'HEAD') {
            http_response_code(405);
            exit;
        }
        $safeFile = $m[1];
        $ext = strtolower($m[2]);
        $mimeMap = ['webp' => 'image/webp', 'jpg' => 'image/jpeg', 'jpeg' => 'image/jpeg', 'png' => 'image/png', 'gif' => 'image/gif'];
        $fullPath = dirname(__DIR__) . '/data/media/' . $safeFile;
        if (!is_file($fullPath)) {
            http_response_code(404);
            exit;
        }
        header('Content-Type: ' . ($mimeMap[$ext] ?? 'application/octet-stream'));
        header('Cache-Control: public, max-age=31536000, immutable');
        header('Content-Length: ' . filesize($fullPath));
        if ($method === 'HEAD') { exit; }
        readfile($fullPath);
        exit;
    }

    // -------------------------------------------------------------------------
    // A0. ENDPOINT ATÓMICO: POST /api/config/structured-rubric (Bug #6)
    // -------------------------------------------------------------------------
    if ($endpoint === 'config/structured-rubric') {
        if ($method === 'OPTIONS') { http_response_code(200); exit; }
        if ($method !== 'POST') {
            http_response_code(405);
            echo json_encode(['error' => 'Method Not Allowed']);
            exit;
        }
        $auth = verifySession($pdo);
        if (empty($auth['authorized'])) {
            http_response_code(401);
            echo json_encode(['error' => 'UNAUTHORIZED', 'message' => 'Sesión docente no válida o caducada.'], JSON_UNESCAPED_UNICODE);
            exit;
        }
        $rawBody = file_get_contents('php://input');
        $body = json_decode((string)$rawBody, true);
        if (!is_array($body)) {
            http_response_code(400);
            echo json_encode(['error' => 'INVALID_JSON', 'message' => 'Cuerpo JSON inválido.'], JSON_UNESCAPED_UNICODE);
            exit;
        }
        $subject = strtoupper(trim((string)($body['subject'] ?? '')));
        $critId = trim((string)($body['critId'] ?? ''));
        if (!in_array($subject, ['FYQ', 'LYE', 'LEN', 'ECO', 'MAT', 'ING'], true)) {
            http_response_code(400);
            echo json_encode(['error' => 'INVALID_SUBJECT', 'message' => 'Asignatura no válida.'], JSON_UNESCAPED_UNICODE);
            exit;
        }
        if (!preg_match('/^[a-zA-Z0-9_-]{1,24}$/', $critId)) {
            http_response_code(400);
            echo json_encode(['error' => 'INVALID_CRIT_ID', 'message' => 'Identificador de criterio no válido.'], JSON_UNESCAPED_UNICODE);
            exit;
        }
        $isCoord = !empty($auth['isCoordinator']);
        $teacherRoleUpper = strtoupper(trim((string)($auth['role'] ?? '')));
        if (!$isCoord && $teacherRoleUpper !== 'DOCENTE' && $teacherRoleUpper !== $subject) {
            http_response_code(403);
            echo json_encode(['error' => 'FORBIDDEN', 'message' => 'Sin permiso para editar la rúbrica de esta asignatura.'], JSON_UNESCAPED_UNICODE);
            exit;
        }
        $rawItems = $body['items'] ?? null;
        if (!is_array($rawItems) || count($rawItems) === 0) {
            http_response_code(400);
            echo json_encode(['error' => 'EMPTY_ITEMS', 'message' => 'La rúbrica debe tener al menos una fila.'], JSON_UNESCAPED_UNICODE);
            exit;
        }
        $safeSlice = function (string $s, int $len): string {
            return function_exists('mb_substr') ? mb_substr($s, 0, $len, 'UTF-8') : substr($s, 0, $len);
        };
        $cleanItems = [];
        $baseSum = 0.0;
        foreach (array_slice($rawItems, 0, 15) as $idx => $it) {
            if (!is_array($it)) continue;
            $itTitle = $safeSlice(trim((string)($it['title'] ?? '')), 120);
            if ($itTitle === '') {
                http_response_code(400);
                echo json_encode(['error' => 'EMPTY_ITEM_TITLE', 'message' => 'Todos los criterios deben tener título.'], JSON_UNESCAPED_UNICODE);
                exit;
            }
            $isBonus = !empty($it['isBonus']);
            $wPct = $isBonus ? 0.0 : max(0.0, min(100.0, (float)($it['weightPct'] ?? 0)));
            if (!$isBonus) $baseSum += $wPct;
            $lv = is_array($it['levels'] ?? null) ? $it['levels'] : [];
            $cleanItems[] = [
                'id' => substr(preg_replace('/[^a-zA-Z0-9_-]/', '', (string)($it['id'] ?? ('it_' . ($idx + 1)))), 0, 32) ?: ('it_' . ($idx + 1)),
                'title' => $itTitle,
                'weightPct' => $wPct,
                'isBonus' => $isBonus,
                'bonusMaxPts' => max(0.0, min(10.0, (float)($it['bonusMaxPts'] ?? 1))),
                'levels' => [
                    'l1' => $safeSlice(trim((string)($lv['l1'] ?? '')), 400),
                    'l2' => $safeSlice(trim((string)($lv['l2'] ?? '')), 400),
                    'l3' => $safeSlice(trim((string)($lv['l3'] ?? '')), 400),
                    'l4' => $safeSlice(trim((string)($lv['l4'] ?? '')), 400)
                ]
            ];
        }
        if (abs($baseSum - 100.0) > 0.05) {
            http_response_code(400);
            echo json_encode(['error' => 'INVALID_WEIGHT_SUM', 'message' => 'Los criterios base suman ' . round($baseSum, 1) . '%. Deben sumar 100%.'], JSON_UNESCAPED_UNICODE);
            exit;
        }

        beginImmediateTx($pdo);
        $stmt = $pdo->query("SELECT data FROM state WHERE id = 'current'");
        $row = $stmt->fetch();
        $currentState = $row ? json_decode($row['data'], true) : [];
        if (!is_array($currentState)) $currentState = [];

        $expectedOrbitaUpd = (int)($body['expectedOrbitaUpdatedAt'] ?? 0);
        $serverOrbitaUpd = (int)($currentState['config']['orbita']['updatedAt'] ?? 0);
        if ($expectedOrbitaUpd > 0 && $serverOrbitaUpd > $expectedOrbitaUpd) {
            rollbackQuietly($pdo);
            http_response_code(409);
            echo json_encode(['error' => 'ORBITA_CONFLICT', 'message' => 'Órbita fue actualizada desde otro dispositivo. Recarga antes de guardar.', 'orbitaUpdatedAt' => $serverOrbitaUpd], JSON_UNESCAPED_UNICODE);
            exit;
        }
        if (!isset($currentState['config']) || !is_array($currentState['config'])) $currentState['config'] = [];
        if (!isset($currentState['config']['structuredRubrics']) || !is_array($currentState['config']['structuredRubrics'])) {
            $currentState['config']['structuredRubrics'] = [];
        }

        $rKey = $subject . ':' . $critId;
        $prevVer = (int)($currentState['config']['structuredRubrics'][$rKey]['version'] ?? 0);
        $nextVer = max($prevVer + 1, (int)($body['version'] ?? 1));
        $nowMs = (int)round(microtime(true) * 1000);
        $cleanTitle = $safeSlice(trim((string)($body['title'] ?? ('Rúbrica ' . $rKey))), 140);
        $savedRubric = [
            'version' => $nextVer,
            'title' => $cleanTitle,
            'updatedAt' => $nowMs,
            'updatedBy' => substr($teacherRoleUpper ?: 'DOCENTE', 0, 32),
            'items' => $cleanItems
        ];
        $currentState['config']['structuredRubrics'][$rKey] = $savedRubric;
        $currentState['config']['updatedAt'] = $nowMs;
        $currentState['sharedUpdatedAt'] = $nowMs;
        $currentState['version'] = ((int)($currentState['version'] ?? 0)) + 1;
        $currentState['lastUpdated'] = $nowMs;

        $jsonString = json_encode($currentState, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
        $saveStmt = $pdo->prepare("INSERT OR REPLACE INTO state (id, data, updated_at) VALUES ('current', :data, CURRENT_TIMESTAMP)");
        $saveStmt->execute([':data' => $jsonString]);
        syncStateMeta($pdo, $currentState);
        commitTx($pdo);

        $savedScope = $isCoord ? 'coord' : 'teacher';
        $savedETag = 'W/"v-' . $currentState['version'] . '-' . $nowMs . '-' . $savedScope . '"';
        header('ETag: ' . $savedETag);
        header('Cache-Control: private, no-cache');
        header('Vary: X-Marsket-Auth');
        echo json_encode([
            'success' => true,
            'ok' => true,
            'key' => $rKey,
            'rubric' => $savedRubric,
            'version' => $currentState['version'],
            'configUpdatedAt' => $nowMs,
            'sharedUpdatedAt' => $nowMs,
            'etag' => $savedETag
        ], JSON_UNESCAPED_UNICODE);
        exit;
    }

    // -------------------------------------------------------------------------
    // A0b. ENDPOINT ATÓMICO: POST /api/orbita/save (Bug #11 — Órbita Digital + A3)
    // -------------------------------------------------------------------------
    if ($endpoint === 'orbita/save') {
        if ($method === 'OPTIONS') { http_response_code(200); exit; }
        if ($method !== 'POST') {
            http_response_code(405);
            echo json_encode(['error' => 'Method Not Allowed']);
            exit;
        }
        $auth = verifySession($pdo);
        if (empty($auth['authorized']) || empty($auth['isCoordinator'])) {
            http_response_code(403);
            echo json_encode(['error' => 'FORBIDDEN', 'message' => 'Solo Coordinación puede guardar en Órbita.'], JSON_UNESCAPED_UNICODE);
            exit;
        }
        $rawBody = file_get_contents('php://input');
        $body = json_decode((string)$rawBody, true);
        if (!is_array($body)) {
            http_response_code(400);
            echo json_encode(['error' => 'INVALID_JSON', 'message' => 'Cuerpo JSON inválido.'], JSON_UNESCAPED_UNICODE);
            exit;
        }

        beginImmediateTx($pdo);
        $stmt = $pdo->query("SELECT data FROM state WHERE id = 'current'");
        $row = $stmt->fetch();
        $currentState = $row ? json_decode($row['data'], true) : [];
        if (!is_array($currentState)) $currentState = [];

        $expectedOrbitaUpd = (int)($body['expectedOrbitaUpdatedAt'] ?? 0);
        $serverOrbitaUpd = (int)($currentState['config']['orbita']['updatedAt'] ?? 0);
        if ($expectedOrbitaUpd > 0 && $serverOrbitaUpd > $expectedOrbitaUpd) {
            rollbackQuietly($pdo);
            http_response_code(409);
            echo json_encode(['error' => 'ORBITA_CONFLICT', 'message' => 'Órbita fue actualizada desde otro dispositivo. Recarga antes de guardar.', 'orbitaUpdatedAt' => $serverOrbitaUpd], JSON_UNESCAPED_UNICODE);
            exit;
        }

        if (isset($body['deletedNewsIds']) && is_array($body['deletedNewsIds'])) {
            $currTomb = is_array($currentState['deletedNewsIds'] ?? null) ? $currentState['deletedNewsIds'] : [];
            $mergedTomb = array_values(array_unique(array_map('strval', array_merge($currTomb, $body['deletedNewsIds']))));
            $currentState['deletedNewsIds'] = $mergedTomb;
            $currentState['deletedOfficialNewsIds'] = $mergedTomb;
        }
        if (isset($body['news']) && is_array($body['news'])) {
            $delNewsSet = array_flip(is_array($currentState['deletedNewsIds'] ?? null) ? $currentState['deletedNewsIds'] : []);
            $currentState['news'] = array_values(array_filter($body['news'], function ($it) use ($delNewsSet) {
                return is_array($it) && !empty($it['id']) && !isset($delNewsSet[(string)$it['id']]);
            }));
            unset($currentState['officialNews']);
        }
        if (isset($body['orbitaConfig']) && is_array($body['orbitaConfig'])) {
            if (!isset($currentState['config']) || !is_array($currentState['config'])) $currentState['config'] = [];
            $currentState['config']['orbita'] = $body['orbitaConfig'];
        }
        if (isset($body['deletedPrintEditionIds']) && is_array($body['deletedPrintEditionIds'])) {
            $currPt = is_array($currentState['deletedPrintEditionIds'] ?? null) ? $currentState['deletedPrintEditionIds'] : [];
            $currentState['deletedPrintEditionIds'] = array_values(array_unique(array_map('strval', array_merge($currPt, $body['deletedPrintEditionIds']))));
        }
        if (isset($body['printEditions']) && is_array($body['printEditions'])) {
            $delPrintSet = array_flip(is_array($currentState['deletedPrintEditionIds'] ?? null) ? $currentState['deletedPrintEditionIds'] : []);
            $currentState['printEditions'] = array_values(array_filter($body['printEditions'], function ($pe) use ($delPrintSet) {
                return is_array($pe) && !empty($pe['id']) && !isset($delPrintSet[(string)$pe['id']]);
            }));
        }
        if (isset($body['printAdLibrary']) && is_array($body['printAdLibrary'])) {
            $currAdTomb = is_array($currentState['deletedPrintAdIds'] ?? null) ? $currentState['deletedPrintAdIds'] : [];
            $incAdTomb = is_array($body['deletedPrintAdIds'] ?? null) ? $body['deletedPrintAdIds'] : [];
            $mergedAdTomb = array_values(array_unique(array_map('strval', array_merge($currAdTomb, $incAdTomb))));
            $currentState['deletedPrintAdIds'] = $mergedAdTomb;
            $delAdSet = array_flip($mergedAdTomb);
            $currentState['printAdLibrary'] = array_values(array_filter($body['printAdLibrary'], function ($ad) use ($delAdSet) {
                return is_array($ad) && !empty($ad['id']) && !isset($delAdSet[(string)$ad['id']]);
            }));
        }

        $nowMs = (int)round(microtime(true) * 1000);
        if (!isset($currentState['config']) || !is_array($currentState['config'])) $currentState['config'] = [];
        if (!isset($currentState['config']['orbita']) || !is_array($currentState['config']['orbita'])) $currentState['config']['orbita'] = [];
        $currentState['config']['orbita']['updatedAt'] = $nowMs;
        $currentState['version'] = ((int)($currentState['version'] ?? 0)) + 1;
        $currentState['lastUpdated'] = $nowMs;
        $currentState['sharedUpdatedAt'] = $nowMs;
        externalizeBase64ImagesInState($currentState);
        stripDangerousUrlsRecursive($currentState);

        $orbitaLinkedCids = [];
        if (isset($currentState['news']) && is_array($currentState['news'])) {
            foreach ($currentState['news'] as $nItem) {
                if (!is_array($nItem) || strtoupper((string)($nItem['status'] ?? '')) !== 'PUBLISHED') continue;
                $nCid = trim((string)($nItem['coId'] ?? ''));
                if ($nCid !== '' && isset($currentState['companies'][$nCid]) && is_array($currentState['companies'][$nCid])) {
                    $mCampId = trim((string)($nItem['mktCampId'] ?? ''));
                    $mActId = trim((string)($nItem['mktActId'] ?? ''));
                    if ($mCampId !== '' && $mActId !== '' && !empty($currentState['companies'][$nCid]['marketingCampaigns']) && is_array($currentState['companies'][$nCid]['marketingCampaigns'])) {
                        foreach ($currentState['companies'][$nCid]['marketingCampaigns'] as &$mcRef) {
                            if ((string)($mcRef['id'] ?? '') === $mCampId && is_array($mcRef['executedActions'] ?? null)) {
                                foreach ($mcRef['executedActions'] as &$exRef) {
                                    if ((string)($exRef['id'] ?? '') === $mActId) {
                                        $exRef['publishedInOrbita'] = true;
                                        $exRef['orbitaArticleId'] = (string)($nItem['id'] ?? '');
                                        $exRef['updatedAt'] = $nowMs;
                                        $mcRef['updatedAt'] = $nowMs;
                                        $currentState['companies'][$nCid]['updatedAt'] = $nowMs;
                                    }
                                }
                                unset($exRef);
                            }
                        }
                        unset($mcRef);
                    }
                    $orbitaLinkedCids[$nCid] = true;
                }
            }
        }
        $evalOrbitaModified = [];
        foreach (array_keys($orbitaLinkedCids) as $oCid) {
            $evRes = evaluateAchievementsServer($pdo, $currentState, $oCid, 'PUBLISH_ORBITA', []);
            foreach (($evRes['modifiedCompanyIds'] ?? []) as $mCid) {
                $evalOrbitaModified[$mCid] = true;
            }
            $evalOrbitaModified[$oCid] = true;
        }
        if (!empty($evalOrbitaModified) && !empty($currentState['companies'])) {
            $coSyncStmt = $pdo->prepare("INSERT OR REPLACE INTO company_state (company_id, data, version, updated_at) VALUES (:cid, :data, :ver, :upd)");
            foreach (array_keys($evalOrbitaModified) as $mCid) {
                if (isset($currentState['companies'][$mCid]) && is_array($currentState['companies'][$mCid])) {
                    $coSyncStmt->execute([
                        ':cid' => $mCid,
                        ':data' => json_encode($currentState['companies'][$mCid], JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES),
                        ':ver' => (int)$currentState['version'],
                        ':upd' => $nowMs
                    ]);
                }
            }
        }

        $jsonString = json_encode($currentState, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
        $saveStmt = $pdo->prepare("INSERT OR REPLACE INTO state (id, data, updated_at) VALUES ('current', :data, CURRENT_TIMESTAMP)");
        $saveStmt->execute([':data' => $jsonString]);
        syncStateMeta($pdo, $currentState);
        commitTx($pdo);

        $savedCfgUpd = (int)($currentState['config']['updatedAt'] ?? 0);
        $savedETag = 'W/"v-' . $currentState['version'] . '-' . $savedCfgUpd . '-coord"';
        header('ETag: ' . $savedETag);
        header('Cache-Control: private, no-cache');
        header('Vary: X-Marsket-Auth');
        echo json_encode([
            'success' => true,
            'ok' => true,
            'version' => $currentState['version'],
            'sharedUpdatedAt' => $nowMs,
            'orbitaUpdatedAt' => $nowMs,
            'etag' => $savedETag
        ], JSON_UNESCAPED_UNICODE);
        exit;
    }

    // -------------------------------------------------------------------------
    // A0c. ENDPOINT ATÓMICO: POST /api/config/feature-flags (Solo Coordinación)
    // -------------------------------------------------------------------------
    if ($endpoint === 'config/feature-flags') {
        if ($method === 'OPTIONS') { http_response_code(200); exit; }
        if ($method !== 'POST') {
            http_response_code(405);
            echo json_encode(['error' => 'Method Not Allowed']);
            exit;
        }
        $auth = verifySession($pdo);
        if (empty($auth['authorized']) || empty($auth['isCoordinator'])) {
            http_response_code(403);
            echo json_encode(['error' => 'FORBIDDEN', 'message' => 'Solo Coordinación puede modificar los interruptores de Fase II.'], JSON_UNESCAPED_UNICODE);
            exit;
        }
        $body = json_decode((string)$rawInput, true);
        if (!is_array($body) || !is_array($body['featureFlags'] ?? null)) {
            http_response_code(400);
            echo json_encode(['error' => 'INVALID_PAYLOAD', 'message' => 'Falta featureFlags.'], JSON_UNESCAPED_UNICODE);
            exit;
        }
        $validModes = ['off', 'test', 'all'];
        $cleanFlags = [];
        foreach (['medals', 'cards', 'league', 'brent'] as $fk) {
            $val = strtolower(trim((string)($body['featureFlags'][$fk] ?? 'off')));
            $cleanFlags[$fk] = in_array($val, $validModes, true) ? $val : 'off';
        }

        beginImmediateTx($pdo);
        $stmt = $pdo->query("SELECT data FROM state WHERE id = 'current'");
        $row = $stmt->fetch();
        $currentState = $row ? json_decode($row['data'], true) : [];
        if (!is_array($currentState)) $currentState = [];
        if (!isset($currentState['config']) || !is_array($currentState['config'])) $currentState['config'] = [];

        $nowMs = (int)round(microtime(true) * 1000);
        $currentState['config']['featureFlags'] = $cleanFlags;
        $currentState['config']['updatedAt'] = $nowMs;
        $currentState['sharedUpdatedAt'] = $nowMs;
        $currentState['lastUpdated'] = $nowMs;
        $currentState['version'] = ((int)($currentState['version'] ?? 0)) + 1;

        $jsonString = json_encode($currentState, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
        $saveStmt = $pdo->prepare("INSERT OR REPLACE INTO state (id, data, updated_at) VALUES ('current', :data, CURRENT_TIMESTAMP)");
        $saveStmt->execute([':data' => $jsonString]);
        syncStateMeta($pdo, $currentState);
        commitTx($pdo);

        $savedETag = 'W/"v-' . $currentState['version'] . '-' . $nowMs . '-coord"';
        header('ETag: ' . $savedETag);
        header('Cache-Control: private, no-cache');
        header('Vary: X-Marsket-Auth');
        echo json_encode([
            'success' => true,
            'ok' => true,
            'featureFlags' => $cleanFlags,
            'version' => $currentState['version'],
            'configUpdatedAt' => $nowMs,
            'sharedUpdatedAt' => $nowMs,
            'etag' => $savedETag
        ], JSON_UNESCAPED_UNICODE);
        exit;
    }

    // -------------------------------------------------------------------------
    // A. ENDPOINT: /api/state
    // -------------------------------------------------------------------------
    if ($endpoint === 'state') {
        if ($method === 'GET') {
            $action = $_GET['action'] ?? '';

            // Descarga de backup específico (solo Coordinación Docente)
            if ($action === 'get_backup') {
                $readAuthBackup = verifySession($pdo);
                if (empty($readAuthBackup['isCoordinator'])) {
                    http_response_code(403);
                    echo json_encode(['error' => 'UNAUTHORIZED_BACKUP_ACCESS', 'message' => 'Acceso restringido a Coordinación docente.'], JSON_UNESCAPED_UNICODE);
                    exit;
                }
                $type = (string)($_GET['type'] ?? 'backup_daily');
                if ($type !== 'backup_daily' && preg_match('/^backup_weekly_\d{4}-\d{2}-\d{2}$/', $type) !== 1) {
                    http_response_code(400);
                    echo json_encode(['error' => 'INVALID_BACKUP_TYPE']);
                    exit;
                }
                $stmt = $pdo->prepare("SELECT data AS clean_data FROM state WHERE id = :id");
                $stmt->execute([':id' => $type]);
                $row = $stmt->fetch();
                if ($row && !empty($row['clean_data'])) {
                    $decodedBackup = json_decode($row['clean_data'], true);
                    header('Content-Type: application/json; charset=utf-8');
                    header('Cache-Control: private, no-cache');
                    header('Vary: X-Marsket-Auth');
                    if (is_array($decodedBackup)) {
                        echo json_encode(sanitizeStateForClient($decodedBackup, true, true), JSON_UNESCAPED_UNICODE);
                    } else {
                        echo json_encode(['status' => 'corrupt']);
                    }
                    exit;
                }
                echo json_encode(['status' => 'empty']);
                exit;
            }

            if ($action === 'fast_version') {
                $metaFast = readStateMeta($pdo);
                header('Content-Type: application/json; charset=utf-8');
                echo json_encode([
                    'version' => $metaFast['version'],
                    'updatedAt' => $metaFast['lastUpdated'],
                    'configUpdatedAt' => $metaFast['configUpdatedAt']
                ]);
                exit;
            }

            // Determinar si la lectura proviene de Coordinación, Claustro Docente, Lector VIP, Alumno o Público
            $readAuth = verifySession($pdo);
            $isCoordReader = !empty($readAuth['isCoordinator']);
            $isTeacherReader = $isCoordReader || !empty($readAuth['isTeacher']) || !empty($readAuth['isAdmin']);
            $isVipReader = !empty($readAuth['isVip']);
            $isStudentReader = !$isTeacherReader && !$isVipReader && !empty($readAuth['isStudent']) && !empty($readAuth['coId']);
            $studentReaderCoId = $isStudentReader ? (string)$readAuth['coId'] : '';
            $readerScope = $isCoordReader ? 'coord' : ($isTeacherReader ? 'teacher' : ($isVipReader ? 'vip' : ($isStudentReader ? ('student_' . $studentReaderCoId) : 'pub')));

            // Mitigación de Ancho de Banda con ETag y HTTP 304 usando state_meta (0 bytes si versión, config.updatedAt y nivel de lector coinciden)
            $metaEtag = readStateMeta($pdo);
            $version = (string)$metaEtag['version'];
            $cu = (string)$metaEtag['configUpdatedAt'];
            $serverETag = 'W/"v-' . $version . '-' . $cu . '-' . $readerScope . '"';
            $clientETag = $_SERVER['HTTP_IF_NONE_MATCH'] ?? '';

            if ($clientETag === $serverETag) {
                http_response_code(304);
                header('ETag: ' . $serverETag);
                header('Cache-Control: private, no-cache');
                header('Vary: X-Marsket-Auth');
                exit;
            }

            // Lectura Zero-Heap sanitizada directamente en motor SQLite (Zero json_decode)
            $stmtClean = $pdo->query("
                SELECT json_remove(
                    data,
                    '$.config.teachers.COORD_MARIO.pin',
                    '$.config.teachers.COORD_ALEX.pin',
                    '$.config.teachers.FYQ.pin',
                    '$.config.teachers.ECO.pin',
                    '$.config.teachers.LYE.pin',
                    '$.config.teachers.LEN.pin',
                    '$.config.teachers.MAT.pin',
                    '$.config.teachers.ING.pin',
                    '$.companies.astra.authVault',
                    '$.companies.astra.roles',
                    '$.companies.astra.accessCode',
                    '$.companies.pulsar.authVault',
                    '$.companies.pulsar.roles',
                    '$.companies.pulsar.accessCode',
                    '$.companies.zenith.authVault',
                    '$.companies.zenith.roles',
                    '$.companies.zenith.accessCode',
                    '$.companies.titan.authVault',
                    '$.companies.titan.roles',
                    '$.companies.titan.accessCode',
                    '$.companies.nova.authVault',
                    '$.companies.nova.roles',
                    '$.companies.nova.accessCode',
                    '$.companies.vortex.authVault',
                    '$.companies.vortex.roles',
                    '$.companies.vortex.accessCode'
                ) AS clean_data FROM state WHERE id = 'current'
            ");
            $row = $stmtClean->fetch();
            if (!$row || empty($row['clean_data'])) {
                header('Content-Type: application/json; charset=utf-8');
                header('ETag: ' . $serverETag);
                header('Cache-Control: private, no-cache');
                header('Vary: X-Marsket-Auth');
                echo json_encode(['status' => 'empty']);
                exit;
            }

            $cleanPayload = $row['clean_data'];
            $decoded = json_decode($cleanPayload, true);
            if (is_array($decoded)) {
                if ($isVipReader) {
                    $rawVipNews = is_array($decoded['news'] ?? null) ? $decoded['news'] : (is_array($decoded['officialNews'] ?? null) ? $decoded['officialNews'] : []);
                    $vipNews = array_values(array_filter($rawVipNews, function ($it) {
                        return is_array($it) && strtoupper((string)($it['status'] ?? 'PUBLISHED')) !== 'DRAFT';
                    }));
                    $vipStartups = [];
                    if (!empty($decoded['companies']) && is_array($decoded['companies'])) {
                        foreach ($decoded['companies'] as $vCid => $vCo) {
                            if (!is_array($vCo)) continue;
                            $clsUpper = strtoupper(trim((string)($vCo['classGroup'] ?? '')));
                            if (!empty($vCo['isTestCompany']) || $vCid === 'sandbox_master' || $vCid === 'sandbox_student' || $clsUpper === 'TEST') {
                                continue;
                            }
                            $flightCount = 0;
                            $maxHeight = 0.0;
                            $bestE = 0.0;
                            if (!empty($vCo['flightTests']) && is_array($vCo['flightTests'])) {
                                foreach ($vCo['flightTests'] as $ft) {
                                    if (!is_array($ft)) continue;
                                    $flightCount++;
                                    $h = (!empty($ft['verified']) && isset($ft['heightVerifiedMm']))
                                        ? (float)$ft['heightVerifiedMm']
                                        : (float)($ft['heightMm'] ?? $ft['height'] ?? $ft['apogee'] ?? 0);
                                    $c = (float)($ft['costEurV'] ?? $ft['cost'] ?? $ft['flightCost'] ?? 0);
                                    $eVal = isset($ft['efficiency']) ? (float)$ft['efficiency'] : (isset($ft['e']) ? (float)$ft['e'] : ($c > 0 ? ($h / $c) : 0.0));
                                    if ($h > $maxHeight) $maxHeight = $h;
                                    if ($eVal > $bestE) $bestE = $eVal;
                                }
                            }
                            $publishedPrCount = 0;
                            if (!empty($vCo['pressReleases']) && is_array($vCo['pressReleases'])) {
                                foreach ($vCo['pressReleases'] as $prEntry) {
                                    if (is_array($prEntry) && ($prEntry['status'] ?? '') === 'PUBLISHED') {
                                        $publishedPrCount++;
                                    }
                                }
                            }
                            $rawLogo = trim((string)($vCo['logo'] ?? ''));
                            $safeLogo = (preg_match('#^(https://|data:image/|/?api/media/)#i', $rawLogo) === 1) ? $rawLogo : '';
                            $vipStartups[] = [
                                'id' => (string)$vCid,
                                'name' => (string)($vCo['name'] ?? strtoupper((string)$vCid)),
                                'slogan' => (string)($vCo['slogan'] ?? ''),
                                'logo' => $safeLogo,
                                'bestE' => round($bestE, 4),
                                'maxHeight' => round($maxHeight, 2),
                                'flightCount' => $flightCount,
                                'publishedPrCount' => $publishedPrCount,
                                'medalsCount' => (isset($vCo['achievements']) && is_array($vCo['achievements'])) ? count($vCo['achievements']) : 0
                            ];
                        }
                    }
                    $vipRealLogos = (isset($decoded['realCompanyLogos']) && is_array($decoded['realCompanyLogos']) && count($decoded['realCompanyLogos']) > 0)
                        ? $decoded['realCompanyLogos']
                        : new \stdClass();
                    $vipFinalContest = (isset($decoded['finalContest']) && is_array($decoded['finalContest']))
                        ? redactFinalContestForClient($decoded['finalContest'], false)
                        : null;
                    $vipPublicRoster = [];
                    if (is_array($vipFinalContest) && isset($vipFinalContest['finalists']) && is_array($vipFinalContest['finalists'])) {
                        foreach ($vipFinalContest['finalists'] as $fCid) {
                            $fKey = (string)$fCid;
                            if ($fKey !== '' && isset($decoded['companies'][$fKey]) && is_array($decoded['companies'][$fKey])) {
                                $fCo = $decoded['companies'][$fKey];
                                $vipPublicRoster[$fKey] = [
                                    'id' => $fKey,
                                    'name' => $fCo['name'] ?? $fKey,
                                    'classGroup' => $fCo['classGroup'] ?? 'A',
                                    'slogan' => $fCo['slogan'] ?? ''
                                ];
                            }
                        }
                    }
                    $vipState = [
                        'version' => $decoded['version'] ?? 1,
                        'lastUpdated' => $decoded['lastUpdated'] ?? 0,
                        'news' => $vipNews,
                        'vipStartups' => $vipStartups,
                        'finalContest' => $vipFinalContest,
                        'publicRoster' => count($vipPublicRoster) > 0 ? $vipPublicRoster : new \stdClass(),
                        'realCompanyLogos' => $vipRealLogos,
                        'realCompanyLogosUpdatedAt' => (int)($decoded['realCompanyLogosUpdatedAt'] ?? 0),
                        'deletedNewsIds' => array_values(is_array($decoded['deletedNewsIds'] ?? null) ? $decoded['deletedNewsIds'] : []),
                        'deletedOfficialNewsIds' => array_values(is_array($decoded['deletedOfficialNewsIds'] ?? null) ? $decoded['deletedOfficialNewsIds'] : []),
                        'printEditions' => [],
                        'deletedPrintEditionIds' => [],
                        'companies' => new \stdClass(),
                        'b2bMarket' => [],
                        'b2bContracts' => [],
                        'suggestions' => [],
                        'pendingCustomItems' => [],
                        'catalog' => [],
                        'config' => [
                            'phase' => $decoded['config']['phase'] ?? 'I',
                            'updatedAt' => $decoded['config']['updatedAt'] ?? 0,
                            'orbita' => [
                                'currentEditionNumber' => (int)($decoded['config']['orbita']['currentEditionNumber'] ?? 0)
                            ]
                        ]
                    ];
                    $vipJson = json_encode($vipState, JSON_UNESCAPED_UNICODE);
                    $vipETag = 'W/"vip-' . md5((string)$vipJson) . '"';
                    if ($clientETag === $vipETag) {
                        http_response_code(304);
                        header('ETag: ' . $vipETag);
                        header('Cache-Control: private, no-cache');
                        header('Vary: X-Marsket-Auth');
                        exit;
                    }
                    header('Content-Type: application/json; charset=utf-8');
                    header('ETag: ' . $vipETag);
                    header('Cache-Control: private, no-cache');
                    header('Vary: X-Marsket-Auth');
                    echo $vipJson;
                    exit;
                }
                ensureTestCompaniesInState($decoded);
                $sanitized = sanitizeStateForClient($decoded, $isCoordReader, $isTeacherReader, $isStudentReader ? $studentReaderCoId : null);
                if ($readerScope === 'pub') {
                    $pubTeachers = [];
                    foreach (($sanitized['config']['teachers'] ?? []) as $tk => $tVal) {
                        if (is_array($tVal)) {
                            $pubTeachers[$tk] = [
                                'name' => (string)($tVal['name'] ?? $tk),
                                'subject' => (string)($tVal['subject'] ?? $tk),
                                'role' => (string)($tVal['role'] ?? $tk)
                            ];
                        }
                    }
                    $sanitized = [
                        'version' => (int)($sanitized['version'] ?? 1),
                        'resetEpoch' => (int)($sanitized['resetEpoch'] ?? 0),
                        'lastUpdated' => (int)($sanitized['lastUpdated'] ?? 0),
                        'sharedUpdatedAt' => (int)($sanitized['sharedUpdatedAt'] ?? 0),
                        'config' => [
                            'appName' => $sanitized['config']['appName'] ?? 'MARS-KET OS',
                            'currentPhase' => $sanitized['config']['currentPhase'] ?? 'I',
                            'phaseDeadlines' => $sanitized['config']['phaseDeadlines'] ?? new \stdClass(),
                            'updatedAt' => (int)($sanitized['config']['updatedAt'] ?? 0),
                            'teachers' => count($pubTeachers) > 0 ? $pubTeachers : new \stdClass()
                        ],
                        'companies' => new \stdClass(),
                        'catalog' => [],
                        'news' => [],
                        'b2bMarket' => [],
                        'b2bContracts' => [],
                        'suggestionsToAlex' => [],
                        'telemetry' => ['totalLogins' => 0, 'sessions' => []]
                    ];
                } elseif ($isStudentReader && $studentReaderCoId !== '') {
                    if (isset($sanitized['companies']) && is_array($sanitized['companies'])) {
                        foreach ($sanitized['companies'] as $oCid => $oCo) {
                            if ((string)$oCid === $studentReaderCoId || !is_array($oCo)) continue;
                            $pubPr = [];
                            if (!empty($oCo['pressReleases']) && is_array($oCo['pressReleases'])) {
                                foreach ($oCo['pressReleases'] as $prPh => $prVal) {
                                    if (is_array($prVal) && ($prVal['status'] ?? '') === 'PUBLISHED') {
                                        $prPub = $prVal;
                                        unset($prPub['driveUrl'], $prPub['returnDriveUrl']);
                                        $pubPr[$prPh] = $prPub;
                                    }
                                }
                            }
                            $pubFt = [];
                            if (!empty($oCo['flightTests']) && is_array($oCo['flightTests'])) {
                                foreach ($oCo['flightTests'] as $ft) {
                                    if (!is_array($ft)) continue;
                                    $pubFt[] = [
                                        'id' => $ft['id'] ?? null,
                                        'height' => $ft['height'] ?? 0,
                                        'heightMm' => $ft['heightMm'] ?? ($ft['height'] ?? 0),
                                        'heightVerifiedMm' => $ft['heightVerifiedMm'] ?? null,
                                        'costEurV' => $ft['costEurV'] ?? 0,
                                        'efficiency' => $ft['efficiency'] ?? 0,
                                        'verified' => !empty($ft['verified']),
                                        'verifiedAt' => $ft['verifiedAt'] ?? null,
                                        'phase' => $ft['phase'] ?? 'II',
                                        'date' => $ft['date'] ?? ''
                                    ];
                                }
                            }
                            $pubMkt = [];
                            if (!empty($oCo['marketingCampaigns']) && is_array($oCo['marketingCampaigns'])) {
                                foreach ($oCo['marketingCampaigns'] as $mc) {
                                    if (!is_array($mc)) continue;
                                    $pubMkt[] = [
                                        'status' => $mc['status'] ?? '',
                                        'price' => $mc['price'] ?? 0,
                                        'cost' => $mc['cost'] ?? 0
                                    ];
                                }
                            }
                            $sanitized['companies'][$oCid] = [
                                'id' => (string)($oCo['id'] ?? $oCid),
                                'name' => (string)($oCo['name'] ?? strtoupper((string)$oCid)),
                                'classGroup' => (string)($oCo['classGroup'] ?? 'A'),
                                'logo' => (string)($oCo['logo'] ?? ''),
                                'slogan' => (string)($oCo['slogan'] ?? ''),
                                'mission' => (string)($oCo['mission'] ?? ''),
                                'brandApproval' => ['status' => (string)($oCo['brandApproval']['status'] ?? 'APROBADO')],
                                'isTestCompany' => !empty($oCo['isTestCompany']),
                                'updatedAt' => (int)($oCo['updatedAt'] ?? 0),
                                'sponsorAwarded' => $oCo['sponsorAwarded'] ?? null,
                                'sponsorData' => $oCo['sponsorData'] ?? null,
                                'medalsCount' => (int)($oCo['medalsCount'] ?? 0),
                                'pressReleases' => count($pubPr) > 0 ? $pubPr : new \stdClass(),
                                'flightTests' => $pubFt,
                                'marketingCampaigns' => $pubMkt
                            ];
                        }
                    }
                    if (isset($sanitized['suggestionsToAlex']) && is_array($sanitized['suggestionsToAlex'])) {
                        $sanitized['suggestionsToAlex'] = array_values(array_filter($sanitized['suggestionsToAlex'], function ($sg) use ($studentReaderCoId) {
                            return is_array($sg) && (string)($sg['coId'] ?? '') === $studentReaderCoId;
                        }));
                    }
                    if (isset($sanitized['pressReleases']) && is_array($sanitized['pressReleases'])) {
                        $filteredPr = [];
                        foreach ($sanitized['pressReleases'] as $prItem) {
                            if (!is_array($prItem)) continue;
                            $prOwner = (string)($prItem['authorCoId'] ?? $prItem['coId'] ?? '');
                            if ($prOwner === $studentReaderCoId) {
                                $filteredPr[] = $prItem;
                            } elseif (($prItem['status'] ?? '') === 'PUBLISHED') {
                                unset($prItem['driveUrl'], $prItem['returnDriveUrl']);
                                $filteredPr[] = $prItem;
                            }
                        }
                        $sanitized['pressReleases'] = $filteredPr;
                    }
                    if (isset($sanitized['pendingCustom']) && is_array($sanitized['pendingCustom'])) {
                        $sanitized['pendingCustom'] = array_values(array_filter($sanitized['pendingCustom'], function ($pc) use ($studentReaderCoId) {
                            return is_array($pc) && (string)($pc['company'] ?? $pc['coId'] ?? '') === $studentReaderCoId;
                        }));
                    }
                    if (isset($sanitized['b2bContracts']) && is_array($sanitized['b2bContracts'])) {
                        $sanitized['b2bContracts'] = array_values(array_filter($sanitized['b2bContracts'], function ($bc) use ($studentReaderCoId) {
                            if (!is_array($bc)) return false;
                            return (string)($bc['buyerCoId'] ?? '') === $studentReaderCoId || (string)($bc['sellerCoId'] ?? '') === $studentReaderCoId;
                        }));
                    }
                    if (isset($sanitized['b2bMarket']) && is_array($sanitized['b2bMarket'])) {
                        $filteredB2b = [];
                        foreach ($sanitized['b2bMarket'] as $bm) {
                            if (!is_array($bm)) continue;
                            $bmSeller = (string)($bm['sellerCoId'] ?? '');
                            if ($bmSeller === $studentReaderCoId) {
                                $filteredB2b[] = $bm;
                            } elseif (($bm['status'] ?? '') !== 'PENDIENTE_FINANZAS') {
                                unset($bm['driveUrl']);
                                $filteredB2b[] = $bm;
                            }
                        }
                        $sanitized['b2bMarket'] = $filteredB2b;
                    }
                    $sanitized['telemetry'] = ['totalLogins' => 0, 'sessions' => []];
                }
                header('Content-Type: application/json; charset=utf-8');
                header('ETag: ' . $serverETag);
                header('Cache-Control: private, no-cache');
                header('Vary: X-Marsket-Auth');
                echo json_encode($sanitized, JSON_UNESCAPED_UNICODE);
                exit;
            }

            http_response_code(500);
            header('Content-Type: application/json; charset=utf-8');
            echo json_encode(['error' => 'STATE_DECODE_ERROR', 'message' => 'Error interno al deserializar el estado.']);
            exit;
        }

        if ($method === 'POST') {
            $payload = json_decode($rawInput, true);
            if (!is_array($payload)) {
                http_response_code(400);
                echo json_encode(['error' => 'INVALID_JSON', 'message' => 'Cuerpo JSON malformado o vacío']);
                exit;
            }

            $action = $payload['action'] ?? '';

            // Acción: Verificación de código maestro docente
            if ($action === 'verify_teacher_master') {
                $rlKeyTM = 'TM:' . ($_SERVER['REMOTE_ADDR'] ?? '');
                if (!checkLoginRateLimit($pdo, $rlKeyTM, 20)) {
                    http_response_code(429);
                    echo json_encode(['verified' => false, 'error' => 'TOO_MANY_ATTEMPTS', 'message' => 'Demasiados intentos fallidos. Espera 5 minutos.'], JSON_UNESCAPED_UNICODE);
                    exit;
                }
                $code = trim((string)($payload['code'] ?? ''));
                $verified = ($code !== '' && (
                    hash_equals(MARS_TEACHER_MASTER_CODE, $code) ||
                    hash_equals('KetMars02', $code) ||
                    hash_equals('MASTER_MARS_2026', $code)
                ));
                recordLoginAttempt($pdo, $rlKeyTM, $verified);
                http_response_code($verified ? 200 : 403);
                echo json_encode(['verified' => $verified]);
                exit;
            }

            // Acción: Validación de código de empresa (Zero-Trust Quirúrgico con json_extract)
            if ($action === 'validate_company_code') {
                $rlKeyVC = 'VC:' . ($_SERVER['REMOTE_ADDR'] ?? '');
                if (!checkLoginRateLimit($pdo, $rlKeyVC, 40)) {
                    http_response_code(429);
                    echo json_encode(['valid' => false, 'error' => 'TOO_MANY_ATTEMPTS', 'message' => 'Demasiados intentos fallidos. Espera 5 minutos.'], JSON_UNESCAPED_UNICODE);
                    exit;
                }
                $code = strtoupper(trim((string)($payload['code'] ?? '')));
                $coIdInput = strtolower(trim((string)($payload['coId'] ?? '')));
                $matchedCoId = null;
                $companyName = 'EMPRESA';
                $hasAux = false;
                $auxDept = '';

                if ($coIdInput !== '' && isValidCompanyId($coIdInput)) {
                    $stmt = $pdo->prepare("
                        SELECT 
                            :coId AS co_id,
                            json_extract(data, '$.\"companies\".\"' || :coId || '\".accessCode') AS access_code,
                            json_extract(data, '$.\"companies\".\"' || :coId || '\".authVault.code') AS vault_code,
                            json_extract(data, '$.\"companies\".\"' || :coId || '\".name') AS name,
                            json_extract(data, '$.\"companies\".\"' || :coId || '\".roles.AUXILIAR') AS aux_role,
                            json_extract(data, '$.\"companies\".\"' || :coId || '\".authVault.roles.AUXILIAR') AS aux_vault,
                            json_extract(data, '$.\"companies\".\"' || :coId || '\".auxRoleDept') AS aux_dept
                        FROM state WHERE id = 'current'
                    ");
                    $stmt->execute([':coId' => $coIdInput]);
                    $row = $stmt->fetch();
                    if ($row) {
                        $coCode = '';
                        if (!empty($row['vault_code'])) {
                            $coCode = strtoupper(trim(decodeSecret((string)$row['vault_code'])));
                        } elseif (!empty($row['access_code'])) {
                            $coCode = strtoupper(trim((string)$row['access_code']));
                        }
                        if ($coCode === $code && $coCode !== '') {
                            $matchedCoId = $coIdInput;
                            $companyName = (string)($row['name'] ?? strtoupper($coIdInput));
                            $hasAux = (!empty($row['aux_vault']) || !empty($row['aux_role']));
                            $auxDept = (string)($row['aux_dept'] ?? '');
                        }
                    }
                } else {
                    $stmt = $pdo->query("
                        SELECT 
                            key AS co_id,
                            json_extract(value, '$.accessCode') AS access_code,
                            json_extract(value, '$.authVault.code') AS vault_code,
                            json_extract(value, '$.name') AS name,
                            json_extract(value, '$.roles.AUXILIAR') AS aux_role,
                            json_extract(value, '$.authVault.roles.AUXILIAR') AS aux_vault,
                            json_extract(value, '$.auxRoleDept') AS aux_dept
                        FROM state, json_each(data, '$.companies')
                        WHERE state.id = 'current'
                    ");
                    while ($row = $stmt->fetch()) {
                        $coCode = '';
                        if (!empty($row['vault_code'])) {
                            $coCode = strtoupper(trim(decodeSecret((string)$row['vault_code'])));
                        } elseif (!empty($row['access_code'])) {
                            $coCode = strtoupper(trim((string)$row['access_code']));
                        }
                        if ($coCode === $code && $coCode !== '') {
                            $matchedCoId = (string)$row['co_id'];
                            $companyName = (string)($row['name'] ?? strtoupper($matchedCoId));
                            $hasAux = (!empty($row['aux_vault']) || !empty($row['aux_role']));
                            $auxDept = (string)($row['aux_dept'] ?? '');
                            break;
                        }
                    }
                }

                if ($matchedCoId !== null) {
                    recordLoginAttempt($pdo, $rlKeyVC, true);
                    echo json_encode([
                        'matchedCoId' => $matchedCoId,
                        'companyMeta' => [
                            'hasAux' => $hasAux,
                            'auxRoleDept' => $auxDept,
                            'name' => $companyName
                        ]
                    ], JSON_UNESCAPED_UNICODE);
                    exit;
                }

                if ($code === 'TEST-0000') {
                    recordLoginAttempt($pdo, $rlKeyVC, true);
                    echo json_encode([
                        'matchedCoId' => 'sandbox_master',
                        'companyMeta' => [
                            'hasAux' => true,
                            'auxRoleDept' => '',
                            'name' => 'MARS-X SANDBOX (PRUEBAS)'
                        ]
                    ], JSON_UNESCAPED_UNICODE);
                    exit;
                }

                if ($code === 'TEST-1111') {
                    recordLoginAttempt($pdo, $rlKeyVC, true);
                    echo json_encode([
                        'matchedCoId' => 'sandbox_student',
                        'companyMeta' => [
                            'hasAux' => true,
                            'auxRoleDept' => '',
                            'name' => 'MARS-X ALUMNO (ESTÁNDAR)'
                        ]
                    ], JSON_UNESCAPED_UNICODE);
                    exit;
                }

                if ($code === 'VIP-0000') {
                    recordLoginAttempt($pdo, $rlKeyVC, true);
                    echo json_encode([
                        'matchedCoId' => 'vip_reader',
                        'isVip' => true,
                        'companyMeta' => [
                            'hasAux' => false,
                            'isVip' => true,
                            'name' => 'Lector Invitado · Órbita.'
                        ]
                    ], JSON_UNESCAPED_UNICODE);
                    exit;
                }

                recordLoginAttempt($pdo, $rlKeyVC, false);
                http_response_code(404);
                echo json_encode(['error' => 'Company code not found']);
                exit;
            }

            // Acción: Verificación de PIN de alumno / departamento (Zero-Heap con json_extract)
            if ($action === 'verify_student_login') {
                $coId = (string)($payload['coId'] ?? '');
                $role = strtoupper(trim((string)($payload['role'] ?? '')));
                $pinAttempt = trim((string)($payload['pin'] ?? ''));

                if ($coId === 'vip_reader' && $role === 'VIP_READER') {
                    $verified = ($pinAttempt === '0000');
                    if ($verified) {
                        try {
                            $pdo->exec("
                                CREATE TABLE IF NOT EXISTS vip_access_log (
                                    id INTEGER PRIMARY KEY AUTOINCREMENT,
                                    accessed_at INTEGER NOT NULL
                                )
                            ");
                            $pdo->prepare("INSERT INTO vip_access_log (accessed_at) VALUES (:t)")->execute([':t' => time()]);
                        } catch (\Throwable $e) {}
                    }
                    http_response_code($verified ? 200 : 401);
                    echo json_encode([
                        'verified' => $verified,
                        'isVip' => true,
                        'companyName' => 'Órbita. · Lector VIP',
                        'authStamp' => 1,
                        'token' => $verified ? issueSignedSessionToken($pdo, ['typ' => 'V', 'coId' => 'vip_reader', 'role' => 'VIP_READER', 'stamp' => 1]) : null
                    ], JSON_UNESCAPED_UNICODE);
                    exit;
                }

                if (!isValidCompanyId($coId) || !isValidStudentRole($role)) {
                    http_response_code(400);
                    echo json_encode(['verified' => false, 'error' => 'INVALID_CREDENTIALS_PARAMS'], JSON_UNESCAPED_UNICODE);
                    exit;
                }
                $rlKey = 'S:' . $coId . ':' . $role . ':' . ($_SERVER['REMOTE_ADDR'] ?? '');
                if (!checkLoginRateLimit($pdo, $rlKey)) {
                    http_response_code(429);
                    echo json_encode(['verified' => false, 'error' => 'TOO_MANY_ATTEMPTS', 'message' => 'Demasiados intentos fallidos. Espera 5 minutos.'], JSON_UNESCAPED_UNICODE);
                    exit;
                }

                $stmt = $pdo->prepare("
                    SELECT 
                        json_extract(data, '$.\"companies\".\"' || :coId || '\".roles.' || :role) AS role_pin,
                        json_extract(data, '$.\"companies\".\"' || :coId || '\".authVault.roles.' || :role) AS vault_pin,
                        json_extract(data, '$.\"companies\".\"' || :coId || '\".name') AS name,
                        json_extract(data, '$.\"companies\".\"' || :coId || '\".authUpdatedAt') AS auth_stamp
                    FROM state WHERE id = 'current'
                ");
                $stmt->execute([':coId' => $coId, ':role' => $role]);
                $row = $stmt->fetch();

                if ($coId === 'sandbox_master' && (!$row || empty($row['name']) || $row['name'] === 'SANDBOX_MASTER')) {
                    if (!$row) {
                        $row = [
                            'vault_pin' => '',
                            'role_pin' => '1234',
                            'auth_stamp' => 0
                        ];
                    }
                    $row['name'] = 'MARS-X SANDBOX (PRUEBAS)';
                }
                if ($coId === 'sandbox_student' && (!$row || empty($row['name']) || $row['name'] === 'SANDBOX_STUDENT')) {
                    if (!$row) {
                        $row = [
                            'vault_pin' => '',
                            'role_pin' => '1234',
                            'auth_stamp' => 0
                        ];
                    }
                    $row['name'] = 'MARS-X ALUMNO (ESTÁNDAR)';
                }

                if ($row && $row['name'] !== null) {
                    $expectedPin = '';
                    if (!empty($row['vault_pin'])) {
                        $expectedPin = trim(decodeSecret((string)$row['vault_pin']));
                    } elseif (!empty($row['role_pin']) && strpos((string)$row['role_pin'], 'VLT_') !== 0 && strtoupper(trim((string)$row['role_pin'])) !== 'PROTECTED') {
                        $expectedPin = trim((string)$row['role_pin']);
                    }
                    if (!$expectedPin && ($role !== 'AUXILIAR' || $coId === 'sandbox_master' || $coId === 'sandbox_student')) {
                        $expectedPin = '1234';
                    }
                    $authStamp = (int)($row['auth_stamp'] ?? 0);
                    $verified = ($expectedPin !== '' && hash_equals($expectedPin, $pinAttempt));
                    recordLoginAttempt($pdo, $rlKey, $verified);

                    if ($verified) {
                        try {
                            $nowStr = date('c');
                            $statStmt = $pdo->prepare("
                                UPDATE state
                                SET data = json_set(
                                    data,
                                    '$.companies.' || :coId || '.loginStats.totalLogins', COALESCE(json_extract(data, '$.companies.' || :coId || '.loginStats.totalLogins'), 0) + 1,
                                    '$.companies.' || :coId || '.loginStats.roles.' || :role || '.count', COALESCE(json_extract(data, '$.companies.' || :coId || '.loginStats.roles.' || :role || '.count'), 0) + 1,
                                    '$.companies.' || :coId || '.loginStats.roles.' || :role || '.lastLogin', :lastLogin,
                                    '$.telemetry.totalLogins', COALESCE(json_extract(data, '$.telemetry.totalLogins'), 0) + 1
                                )
                                WHERE id = 'current'
                                  AND json_extract(data, '$.companies.' || :coId || '.name') IS NOT NULL
                            ");
                            $statStmt->execute([
                                ':coId' => $coId,
                                ':role' => $role,
                                ':lastLogin' => $nowStr
                            ]);
                        } catch (\Exception $e) {}
                        try {
                            $pdo->prepare("
                                UPDATE company_state
                                SET data = json_set(
                                    data,
                                    '$.loginStats.totalLogins', COALESCE(json_extract(data, '$.loginStats.totalLogins'), 0) + 1,
                                    '$.loginStats.roles.' || :role || '.count', COALESCE(json_extract(data, '$.loginStats.roles.' || :role || '.count'), 0) + 1,
                                    '$.loginStats.roles.' || :role || '.lastLogin', :lastLogin
                                )
                                WHERE company_id = :cid
                            ")->execute([
                                ':cid' => $coId,
                                ':role' => $role,
                                ':lastLogin' => $nowStr
                            ]);
                        } catch (\Exception $e) {}
                    }

                    http_response_code($verified ? 200 : 401);
                    echo json_encode([
                        'verified' => $verified,
                        'companyName' => $row['name'] ?? 'EMPRESA',
                        'authStamp' => $authStamp,
                        'token' => $verified ? issueSignedSessionToken($pdo, ['typ' => 'S', 'coId' => $coId, 'role' => $role, 'stamp' => $authStamp]) : null
                    ], JSON_UNESCAPED_UNICODE);
                    exit;
                }

                http_response_code(401);
                echo json_encode(['verified' => false]);
                exit;
            }

            // Acción: Verificación de PIN docente en servidor (Zero-Heap con json_extract)
            if ($action === 'verify_teacher_login') {
                $role = (string)($payload['role'] ?? '');
                $pinAttempt = trim((string)($payload['pin'] ?? ''));

                $allowedLoginTeachers = ['COORD_MARIO', 'COORD_ALEX', 'FYQ', 'ECO', 'LYE', 'LEN', 'MAT', 'ING'];
                if (!isValidTeacherRole($role) || (!in_array($role, $allowedLoginTeachers, true) && strpos($role, 'COORD_') !== 0)) {
                    http_response_code(401);
                    echo json_encode(['verified' => false, 'error' => 'INVALID_TEACHER_ROLE'], JSON_UNESCAPED_UNICODE);
                    exit;
                }
                $rlKeyT = 'T:' . $role . ':' . ($_SERVER['REMOTE_ADDR'] ?? '');
                if (!checkLoginRateLimit($pdo, $rlKeyT)) {
                    http_response_code(429);
                    echo json_encode(['verified' => false, 'error' => 'TOO_MANY_ATTEMPTS', 'message' => 'Demasiados intentos fallidos. Espera 5 minutos.'], JSON_UNESCAPED_UNICODE);
                    exit;
                }

                $stmt = $pdo->prepare("
                    SELECT 
                        json_extract(data, '$.config.teachers.' || :role || '.pin') AS pin,
                        json_extract(data, '$.config.teachers.' || :role || '.pinUpdatedAt') AS pin_stamp
                    FROM state WHERE id = 'current'
                ");
                $stmt->execute([':role' => $role]);
                $row = $stmt->fetch();

                $defaultTeacherPins = [
                    'COORD_MARIO' => '0001',
                    'COORD_ALEX' => '0002',
                    'FYQ' => '0101',
                    'ECO' => '0202',
                    'LYE' => '0303',
                    'LEN' => '0404',
                    'MAT' => '0505',
                    'ING' => '0606'
                ];

                $dbPin = $row ? $row['pin'] : null;
                $expectedPin = !empty($dbPin) ? trim((string)$dbPin) : ($defaultTeacherPins[$role] ?? '');
                $pinStamp = (int)($row['pin_stamp'] ?? 0);
                $verified = ($expectedPin !== '' && hash_equals($expectedPin, $pinAttempt));
                recordLoginAttempt($pdo, $rlKeyT, $verified);

                http_response_code($verified ? 200 : 401);
                echo json_encode([
                    'verified' => $verified,
                    'pinStamp' => $pinStamp,
                    'token' => $verified ? issueSignedSessionToken($pdo, ['typ' => 'T', 'role' => $role, 'stamp' => $pinStamp]) : null
                ], JSON_UNESCAPED_UNICODE);
                exit;
            }

            // Acción: Forzado de backup SQLite nativo (solo Coordinación)
            if ($action === 'force_backup') {
                $authBackup = verifySession($pdo);
                if (empty($authBackup['isCoordinator'])) {
                    http_response_code(403);
                    echo json_encode(['error' => 'UNAUTHORIZED_BACKUP', 'message' => 'Solo Coordinación puede generar backups en servidor.'], JSON_UNESCAPED_UNICODE);
                    exit;
                }
                $stmt = $pdo->query("SELECT data FROM state WHERE id = 'current'");
                $row = $stmt->fetch();
                if ($row && !empty($row['data'])) {
                    $insertStmt = $pdo->prepare("INSERT OR REPLACE INTO state (id, data, updated_at) VALUES (:id, :data, CURRENT_TIMESTAMP)");
                    $insertStmt->execute([':id' => 'backup_daily', ':data' => $row['data']]);
                    if (($payload['type'] ?? '') === 'weekly') {
                        $weeklyId = 'backup_weekly_' . date('Y-m-d');
                        $insertStmt->execute([':id' => $weeklyId, ':data' => $row['data']]);
                    }
                    echo json_encode(['success' => true, 'message' => 'Backup SQLite completado de forma nativa']);
                    exit;
                }
                http_response_code(400);
                echo json_encode(['error' => 'No hay datos en estado corriente']);
                exit;
            }

            // Acción: Restaurar backup nativo directamente en SQLite (preserva authVault y PINs)
            if ($action === 'restore_server_backup') {
                $authBackup = verifySession($pdo);
                if (empty($authBackup['isCoordinator'])) {
                    http_response_code(403);
                    echo json_encode(['error' => 'UNAUTHORIZED_BACKUP', 'message' => 'Solo Coordinación puede restaurar backups del servidor.'], JSON_UNESCAPED_UNICODE);
                    exit;
                }
                $backupId = (string)($payload['backupId'] ?? 'backup_daily');
                if (!preg_match('/^backup_(daily|weekly_\d{4}-\d{2}-\d{2})$/', $backupId)) {
                    http_response_code(400);
                    echo json_encode(['error' => 'INVALID_BACKUP_ID', 'message' => 'Identificador de backup no válido.'], JSON_UNESCAPED_UNICODE);
                    exit;
                }
                beginImmediateTx($pdo);
                $bkStmt = $pdo->prepare("SELECT data FROM state WHERE id = :id");
                $bkStmt->execute([':id' => $backupId]);
                $bkRow = $bkStmt->fetch();
                if (!$bkRow || empty($bkRow['data'])) {
                    rollbackQuietly($pdo);
                    http_response_code(404);
                    echo json_encode(['error' => 'BACKUP_NOT_FOUND', 'message' => 'No existe esa copia de seguridad en el servidor.'], JSON_UNESCAPED_UNICODE);
                    exit;
                }
                $bkData = json_decode($bkRow['data'], true);
                $currRow = $pdo->query("SELECT data FROM state WHERE id = 'current'")->fetch();
                $currData = ($currRow && !empty($currRow['data'])) ? json_decode($currRow['data'], true) : [];
                if (!is_array($bkData)) {
                    rollbackQuietly($pdo);
                    http_response_code(500);
                    echo json_encode(['error' => 'CORRUPT_BACKUP', 'message' => 'El backup está dañado.'], JSON_UNESCAPED_UNICODE);
                    exit;
                }
                $nowMs = round(microtime(true) * 1000);
                $newVersion = max((int)($currData['version'] ?? 1), (int)($bkData['version'] ?? 1)) + 1;
                $newEpoch = max((int)($currData['resetEpoch'] ?? 0), (int)($bkData['resetEpoch'] ?? 0)) + 1;
                $bkData['version'] = $newVersion;
                $bkData['resetEpoch'] = $newEpoch;
                $bkData['lastUpdated'] = $nowMs;
                $bkData['sharedUpdatedAt'] = $nowMs;
                $saveBkStmt = $pdo->prepare("INSERT OR REPLACE INTO state (id, data, updated_at) VALUES ('current', :data, CURRENT_TIMESTAMP)");
                $saveBkStmt->execute([':data' => json_encode($bkData, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES)]);
                syncStateMeta($pdo, $bkData);
                $pdo->exec("DELETE FROM company_state");
                if (!empty($bkData['companies']) && is_array($bkData['companies'])) {
                    $coStmt = $pdo->prepare("INSERT OR REPLACE INTO company_state (company_id, data, version, updated_at) VALUES (:cid, :data, :version, :updated_at)");
                    foreach ($bkData['companies'] as $bCid => $bCo) {
                        if (!is_array($bCo)) continue;
                        $coStmt->execute([
                            ':cid' => $bCid,
                            ':data' => json_encode($bCo, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES),
                            ':version' => $newVersion,
                            ':updated_at' => (int)($bCo['updatedAt'] ?? $nowMs)
                        ]);
                    }
                }
                commitTx($pdo);
                echo json_encode([
                    'success' => true,
                    'version' => $newVersion,
                    'resetEpoch' => $newEpoch,
                    'sharedUpdatedAt' => $nowMs,
                    'message' => 'Backup restaurado en servidor con éxito.'
                ], JSON_UNESCAPED_UNICODE);
                exit;
            }

            // Guardado de Estado: Autorización y Particionado Zero-Trust (v1.1.25)
            $auth = verifySession($pdo);
            if (!empty($auth['isVip'])) {
                http_response_code(403);
                echo json_encode([
                    'error' => 'VIP_READONLY',
                    'message' => 'El acceso VIP-0000 es exclusivamente de lectura del periódico.'
                ], JSON_UNESCAPED_UNICODE);
                exit;
            }
            $isCoord = !empty($auth['isCoordinator']);
            $isTeacher = !empty($auth['isAdmin']) || !empty($auth['isTeacher']);
            $isStudent = !empty($auth['isStudent']) || !empty($auth['coId']);

            // Permitir guardado a usuarios docentes (materias o coordinación) y a Startups/Alumnos autenticados
            if (!$isTeacher && !$isStudent) {
                http_response_code(403);
                echo json_encode([
                    'error' => 'UNAUTHORIZED_MUTATION',
                    'message' => 'Guardado restringido a sesiones activas de la misión.'
                ], JSON_UNESCAPED_UNICODE);
                exit;
            }

            beginImmediateTx($pdo);
            $stmt = $pdo->query("SELECT data FROM state WHERE id = 'current'");
            $row = $stmt->fetch();
            $currentState = $row ? json_decode($row['data'], true) : [];
            if (!is_array($currentState)) {
                $currentState = [];
            }
            ensureTestCompaniesInState($currentState);

            // Época de sesión obsoleta (ej. tras restauración de backup o reset en Coordinación) -> 409 EPOCH_MISMATCH
            if (($payload['action'] ?? '') !== 'restore_backup' && isset($payload['resetEpoch']) && is_numeric($payload['resetEpoch']) && !empty($currentState['resetEpoch']) && (int)$payload['resetEpoch'] < (int)$currentState['resetEpoch']) {
                rollbackQuietly($pdo);
                http_response_code(409);
                echo json_encode([
                    'error' => 'EPOCH_MISMATCH',
                    'serverEpoch' => (int)$currentState['resetEpoch'],
                    'message' => 'El servidor ha restaurado una nueva época. Sincronizando datos...'
                ], JSON_UNESCAPED_UNICODE);
                exit;
            }

            // Reseteo destructivo reservado exclusivamente a roles COORD_*
            if ((($payload['action'] ?? '') === 'reset' || (!empty($payload['resetEpoch']) && !empty($currentState['resetEpoch']) && (int)$payload['resetEpoch'] !== (int)$currentState['resetEpoch'])) && !$isCoord) {
                rollbackQuietly($pdo);
                http_response_code(403);
                echo json_encode([
                    'error' => 'UNAUTHORIZED_RESET',
                    'message' => 'El reseteo destructivo está reservado exclusivamente a roles COORD_*.'
                ], JSON_UNESCAPED_UNICODE);
                exit;
            }

            $isRestoreBackup = $isCoord && (($payload['action'] ?? '') === 'restore_backup');
            if ($isRestoreBackup) {
                unset($payload['action']);
                // Preservar credenciales maestras si el backup estaba sanitizado
                if (!empty($currentState['config']['teachers']) && (empty($payload['config']['teachers']))) {
                    $payload['config']['teachers'] = $currentState['config']['teachers'];
                }
                if (!empty($currentState['companies']) && is_array($currentState['companies']) && !empty($payload['companies']) && is_array($payload['companies'])) {
                    foreach ($payload['companies'] as $bCid => &$bCo) {
                        if (is_array($bCo) && empty($bCo['authVault']['code']) && !empty($currentState['companies'][$bCid]['authVault'])) {
                            $bCo['authVault'] = $currentState['companies'][$bCid]['authVault'];
                        }
                    }
                    unset($bCo);
                }
                $payload['resetEpoch'] = max((int)($currentState['resetEpoch'] ?? 0), (int)($payload['resetEpoch'] ?? 0)) + 1;
            } else {
                // Unión de tombstones globales en servidor (nunca perder borrados entre docentes ni descartes de avisos)
                foreach (['deletedCatalogIds', 'deletedSuggestionIds', 'deletedPendingCustomIds'] as $gTombKey) {
                    $currTomb = is_array($currentState[$gTombKey] ?? null) ? $currentState[$gTombKey] : [];
                    $incTomb = ($isTeacher && is_array($payload[$gTombKey] ?? null)) ? $payload[$gTombKey] : [];
                    $payload[$gTombKey] = array_values(array_unique(array_map('strval', array_merge($currTomb, $incTomb))));
                }
                // Tombstones y artículos de ORBITAL REPORT (news / officialNews): escritura exclusiva de Coordinación (COORD_*)
                $currNewsTomb = array_merge(
                    is_array($currentState['deletedNewsIds'] ?? null) ? $currentState['deletedNewsIds'] : [],
                    is_array($currentState['deletedOfficialNewsIds'] ?? null) ? $currentState['deletedOfficialNewsIds'] : []
                );
                $incNewsTomb = $isCoord ? array_merge(
                    is_array($payload['deletedNewsIds'] ?? null) ? $payload['deletedNewsIds'] : [],
                    is_array($payload['deletedOfficialNewsIds'] ?? null) ? $payload['deletedOfficialNewsIds'] : []
                ) : [];
                $mergedNewsTomb = array_values(array_unique(array_map('strval', array_merge($currNewsTomb, $incNewsTomb))));
                $payload['deletedNewsIds'] = $mergedNewsTomb;
                $payload['deletedOfficialNewsIds'] = $mergedNewsTomb;

                $currAdTomb = is_array($currentState['deletedPrintAdIds'] ?? null) ? $currentState['deletedPrintAdIds'] : [];
                $incAdTomb = ($isCoord && is_array($payload['deletedPrintAdIds'] ?? null)) ? $payload['deletedPrintAdIds'] : [];
                $mergedAdTomb = array_values(array_unique(array_map('strval', array_merge($currAdTomb, $incAdTomb))));
                $payload['deletedPrintAdIds'] = $mergedAdTomb;
                $currPrintTomb = is_array($currentState['deletedPrintEditionIds'] ?? null) ? $currentState['deletedPrintEditionIds'] : [];
                $incPrintTomb = ($isCoord && is_array($payload['deletedPrintEditionIds'] ?? null)) ? $payload['deletedPrintEditionIds'] : [];
                $mergedPrintTomb = array_values(array_unique(array_map('strval', array_merge($currPrintTomb, $incPrintTomb))));
                $payload['deletedPrintEditionIds'] = $mergedPrintTomb;
                if (!$isCoord) {
                    if (isset($currentState['printEditions'])) {
                        $payload['printEditions'] = $currentState['printEditions'];
                    }
                    if (isset($currentState['printAdLibrary'])) {
                        $payload['printAdLibrary'] = $currentState['printAdLibrary'];
                    }
                    if (isset($currentState['realCompanyLogos'])) {
                        $payload['realCompanyLogos'] = $currentState['realCompanyLogos'];
                    }
                    if (isset($currentState['realCompanyLogosUpdatedAt'])) {
                        $payload['realCompanyLogosUpdatedAt'] = $currentState['realCompanyLogosUpdatedAt'];
                    }
                } else {
                    $currLogos = (isset($currentState['realCompanyLogos']) && is_array($currentState['realCompanyLogos'])) ? $currentState['realCompanyLogos'] : [];
                    $incLogos = (isset($payload['realCompanyLogos']) && is_array($payload['realCompanyLogos'])) ? $payload['realCompanyLogos'] : [];
                    $mergedLogos = $currLogos;
                    foreach ($incLogos as $k => $v) {
                        $kStr = (string)$k;
                        $vStr = is_string($v) ? trim($v) : '';
                        if ($vStr === '') {
                            $mergedLogos[$kStr] = '';
                        } else {
                            $mergedLogos[$kStr] = $vStr;
                        }
                    }
                    $payload['realCompanyLogos'] = $mergedLogos;
                    $payload['realCompanyLogosUpdatedAt'] = max(
                        (int)($currentState['realCompanyLogosUpdatedAt'] ?? 0),
                        (int)($payload['realCompanyLogosUpdatedAt'] ?? 0)
                    );
                    if (isset($payload['printEditions']) && is_array($payload['printEditions'])) {
                        $delPrintSet = array_flip($mergedPrintTomb);
                        $payload['printEditions'] = array_values(array_filter($payload['printEditions'], function ($pe) use ($delPrintSet) {
                            return is_array($pe) && !empty($pe['id']) && !isset($delPrintSet[(string)$pe['id']]);
                        }));
                    }
                    if (isset($payload['printAdLibrary']) && is_array($payload['printAdLibrary'])) {
                        $delAdSet = array_flip($mergedAdTomb);
                        $payload['printAdLibrary'] = array_values(array_filter($payload['printAdLibrary'], function ($ad) use ($delAdSet) {
                            return is_array($ad) && !empty($ad['id']) && !isset($delAdSet[(string)$ad['id']]);
                        }));
                    }
                }
                if (!$isCoord) {
                    if (isset($currentState['news'])) {
                        $payload['news'] = $currentState['news'];
                    }
                    if (!isset($payload['config']) || !is_array($payload['config'])) {
                        $payload['config'] = [];
                    }
                    if (isset($currentState['config']['orbita'])) {
                        $payload['config']['orbita'] = $currentState['config']['orbita'];
                    } else {
                        unset($payload['config']['orbita']);
                    }
                } elseif (isset($payload['news']) && is_array($payload['news'])) {
                    $delNewsSet = array_flip($mergedNewsTomb);
                    $payload['news'] = array_values(array_filter($payload['news'], function ($it) use ($delNewsSet) {
                        return is_array($it) && !empty($it['id']) && !isset($delNewsSet[(string)$it['id']]);
                    }));
                }
                unset($payload['officialNews']);
                $currDismissed = is_array($currentState['dismissedNotificationIds'] ?? null) ? $currentState['dismissedNotificationIds'] : [];
                $incDismissed = is_array($payload['dismissedNotificationIds'] ?? null) ? $payload['dismissedNotificationIds'] : [];
                $payload['dismissedNotificationIds'] = array_values(array_unique(array_map('strval', array_merge($currDismissed, $incDismissed))));
                if ($isTeacher && is_array($payload['catalog'] ?? null) && !empty($payload['deletedCatalogIds'])) {
                    $recreatedCatIds = [];
                    foreach ($payload['catalog'] as $cIt) {
                        if (is_array($cIt) && !empty($cIt['recreatedAt']) && !empty($cIt['id'])) {
                            $recreatedCatIds[(string)$cIt['id']] = true;
                        }
                    }
                    if (!empty($recreatedCatIds)) {
                        $payload['deletedCatalogIds'] = array_values(array_filter($payload['deletedCatalogIds'], function ($did) use ($recreatedCatIds) {
                            return !isset($recreatedCatIds[(string)$did]);
                        }));
                    }
                }
            }

            // Si es un Alumno/Empresa (NO docente), blindar la configuración global, tombstones globales y resto de empresas
            if (!$isTeacher && !$isRestoreBackup) {
                // 1. Prohibir a alumnos alterar la configuración, fechas límite, resetEpoch ni listas globales de borrado/noticias
                if (isset($currentState['config'])) {
                    $payload['config'] = $currentState['config'];
                }
                if (isset($currentState['resetEpoch'])) {
                    $payload['resetEpoch'] = $currentState['resetEpoch'];
                }
                if (isset($currentState['officialNews'])) {
                    $payload['officialNews'] = $currentState['officialNews'];
                }
                if (isset($currentState['deletedCompanyIds'])) {
                    $payload['deletedCompanyIds'] = $currentState['deletedCompanyIds'];
                }
                // 2. Prohibir a alumnos alterar el catálogo oficial ni colecciones globales de evaluación/concurso
                if (isset($currentState['catalog'])) {
                    $payload['catalog'] = $currentState['catalog'];
                }
                foreach (['pressReleases', 'finalContest', 'telemetry', 'loginStats', 'securityIncidents', 'recordHistory'] as $globalROKey) {
                    if (isset($currentState[$globalROKey])) {
                        $payload[$globalROKey] = $currentState[$globalROKey];
                    }
                }
                // Proteger buzón global de consultas: un alumno solo puede añadir nuevas consultas no eliminadas
                $delSuggSet = array_flip($payload['deletedSuggestionIds'] ?? []);
                $currSuggs = is_array($currentState['suggestionsToAlex'] ?? null) ? $currentState['suggestionsToAlex'] : [];
                $incSuggs = is_array($payload['suggestionsToAlex'] ?? null) ? $payload['suggestionsToAlex'] : [];
                $mergedSuggs = [];
                foreach ($currSuggs as $cs) {
                    if (!is_array($cs)) continue;
                    $csId = (string)($cs['id'] ?? '');
                    if ($csId !== '' && isset($delSuggSet[$csId])) continue;
                    $key = $csId !== '' ? $csId : ('idx_' . count($mergedSuggs));
                    $mergedSuggs[$key] = $cs;
                }
                foreach ($incSuggs as $is) {
                    if (!is_array($is)) continue;
                    $isId = (string)($is['id'] ?? '');
                    if ($isId === '' || isset($delSuggSet[$isId]) || isset($mergedSuggs[$isId])) continue;
                    $mergedSuggs[$isId] = $is;
                }
                $payload['suggestionsToAlex'] = array_values($mergedSuggs);
                $dirtyCompanyIds = [];
                // 3. Si el alumno tiene empresa fijada, aislar el resto de empresas competidoras y proteger campos docentes propios
                $studentCoId = $auth['coId'] ?? null;
                if ($studentCoId) {
                    $dirtyCompanyIds[(string)$studentCoId] = true;
                    // Preservar solicitudes I+D especiales (pendingCustom) de otras startups y filtrar eliminadas
                    $delPcSet = array_flip($payload['deletedPendingCustomIds'] ?? []);
                    $currPc = is_array($currentState['pendingCustom'] ?? null) ? $currentState['pendingCustom'] : [];
                    $incPc = is_array($payload['pendingCustom'] ?? null) ? $payload['pendingCustom'] : [];
                    $otherPc = array_filter($currPc, function ($it) use ($studentCoId, $delPcSet) {
                        if (!is_array($it)) return false;
                        $pid = (string)($it['id'] ?? '');
                        if ($pid !== '' && isset($delPcSet[$pid])) return false;
                        $owner = (string)($it['company'] ?? $it['coId'] ?? '');
                        return $owner !== '' && $owner !== (string)$studentCoId;
                    });
                    $ownPc = array_filter($incPc, function ($it) use ($studentCoId, $delPcSet) {
                        if (!is_array($it)) return false;
                        $pid = (string)($it['id'] ?? '');
                        if ($pid !== '' && isset($delPcSet[$pid])) return false;
                        $owner = (string)($it['company'] ?? $it['coId'] ?? '');
                        return $owner === (string)$studentCoId;
                    });
                    $payload['pendingCustom'] = array_values(array_merge($otherPc, $ownPc));
                }
                if ($studentCoId && isset($currentState['companies']) && is_array($currentState['companies'])) {
                    foreach (array_keys($payload['companies'] ?? []) as $pCid) {
                        if (!isset($currentState['companies'][$pCid])) {
                            unset($payload['companies'][$pCid]);
                        }
                    }
                    foreach ($currentState['companies'] as $otherCid => $otherCo) {
                        if ($otherCid !== $studentCoId) {
                            $payload['companies'][$otherCid] = $otherCo;
                        } elseif (is_array($otherCo) && isset($payload['companies'][$studentCoId]) && is_array($payload['companies'][$studentCoId])) {
                            $incCo = &$payload['companies'][$studentCoId];
                            foreach (['grades', 'sanctions', 'unlockAllContracts', 'initialBalance', 'sponsorAwarded', 'sponsorData', 'sponsorUpdatedAt', 'contractWindowOverrides', 'achievements', 'achievementsRadar', 'medalsCount'] as $docField) {
                                if (array_key_exists($docField, $otherCo)) {
                                    $incCo[$docField] = $otherCo[$docField];
                                } else {
                                    unset($incCo[$docField]);
                                }
                            }
                            if (!empty($otherCo['flightTests']) && is_array($otherCo['flightTests']) && isset($incCo['flightTests']) && is_array($incCo['flightTests'])) {
                                $srvFtById = [];
                                foreach ($otherCo['flightTests'] as $sFt) {
                                    if (is_array($sFt) && !empty($sFt['id'])) $srvFtById[(string)$sFt['id']] = $sFt;
                                }
                                foreach ($incCo['flightTests'] as &$iFt) {
                                    if (!is_array($iFt) || empty($iFt['id'])) continue;
                                    $sFtMatch = $srvFtById[(string)$iFt['id']] ?? null;
                                    if ($sFtMatch) {
                                        foreach (['verified', 'verifiedAt', 'verifiedBy', 'heightVerifiedMm', 'trigValidated'] as $vKey) {
                                            if (array_key_exists($vKey, $sFtMatch)) $iFt[$vKey] = $sFtMatch[$vKey];
                                            else unset($iFt[$vKey]);
                                        }
                                    } else {
                                        unset($iFt['verified'], $iFt['verifiedAt'], $iFt['verifiedBy'], $iFt['heightVerifiedMm'], $iFt['trigValidated']);
                                    }
                                }
                                unset($iFt);
                            } elseif (isset($incCo['flightTests']) && is_array($incCo['flightTests'])) {
                                foreach ($incCo['flightTests'] as &$iFt) {
                                    if (is_array($iFt)) unset($iFt['verified'], $iFt['verifiedAt'], $iFt['verifiedBy'], $iFt['heightVerifiedMm'], $iFt['trigValidated']);
                                }
                                unset($iFt);
                            }
                            // Blindar ledger y balance de alumno: asientos previos inmutables, solo nuevas salidas (delta < 0) y saldo recalculado en servidor
                            $srvLedger = is_array($otherCo['ledger'] ?? null) ? $otherCo['ledger'] : [];
                            $incLedger = is_array($incCo['ledger'] ?? null) ? $incCo['ledger'] : [];
                            $srvTxIds = [];
                            foreach ($srvLedger as $sTx) {
                                if (is_array($sTx)) {
                                    $txId = (string)($sTx['id'] ?? $sTx['tx_id'] ?? '');
                                    if ($txId !== '') $srvTxIds[$txId] = true;
                                }
                            }
                            $newStudentDebits = [];
                            foreach ($incLedger as $iTx) {
                                if (!is_array($iTx)) continue;
                                $txId = (string)($iTx['id'] ?? $iTx['tx_id'] ?? '');
                                if ($txId === '' || isset($srvTxIds[$txId])) continue;
                                $delta = (float)($iTx['delta'] ?? 0);
                                if ($delta < 0) {
                                    $newStudentDebits[] = $iTx;
                                    $srvTxIds[$txId] = true;
                                }
                            }
                            $mergedStudentLedger = array_merge($newStudentDebits, $srvLedger);
                            $incCo['ledger'] = $mergedStudentLedger;
                            $initBalSrv = isset($otherCo['initialBalance']) ? (float)$otherCo['initialBalance'] : 2400.0;
                            $sumDeltaSrv = 0.0;
                            foreach ($mergedStudentLedger as $mTx) {
                                if (is_array($mTx)) $sumDeltaSrv += (float)($mTx['delta'] ?? 0);
                            }
                            $incCo['balance'] = round($initBalSrv + $sumDeltaSrv, 2);
                            if (isset($otherCo['launchLicense']) && is_array($otherCo['launchLicense'])) {
                                $sLic = $otherCo['launchLicense'];
                                $lLic = is_array($incCo['launchLicense'] ?? null) ? $incCo['launchLicense'] : [];
                                $sLicDecTs = max((int)($sLic['approvedAt'] ?? 0), (int)($sLic['rejectedAt'] ?? 0));
                                $lLicAppTs = (int)($lLic['appliedAt'] ?? 0);
                                if (in_array($sLic['status'] ?? '', ['APROBADA', 'APROBADO'], true) || ($sLicDecTs > 0 && $sLicDecTs >= $lLicAppTs)) {
                                    $incCo['launchLicense'] = $sLic;
                                }
                            }
                            if (isset($otherCo['contracts']) && is_array($otherCo['contracts'])) {
                                $incCont = is_array($incCo['contracts'] ?? null) ? $incCo['contracts'] : [];
                                foreach ($otherCo['contracts'] as $ph => $sC) {
                                    if (is_array($sC) && !empty($sC['settledAt'])) {
                                        $incCont[$ph] = $sC;
                                    }
                                }
                                $incCo['contracts'] = $incCont;
                            }
                            // Proteger entregables devueltos o revisados por docente (LWW)
                            if (isset($otherCo['deliverables']) && is_array($otherCo['deliverables'])) {
                                $incCo['deliverables'] = is_array($incCo['deliverables'] ?? null) ? $incCo['deliverables'] : [];
                                foreach ($otherCo['deliverables'] as $dKey => $sDel) {
                                    if (!is_array($sDel)) continue;
                                    $lDel = is_array($incCo['deliverables'][$dKey] ?? null) ? $incCo['deliverables'][$dKey] : null;
                                    $sDT = parseMsTimestamp($sDel['updatedAt'] ?? 0);
                                    $lDT = $lDel ? parseMsTimestamp($lDel['updatedAt'] ?? 0) : 0;
                                    if (!$lDel || $sDT > $lDT || (!empty($sDel['returnByTeacher']) && $sDT >= $lDT)) {
                                        $incCo['deliverables'][$dKey] = $sDel;
                                    }
                                    if (!empty($sDel['firstDeliveredAt']) && is_array($incCo['deliverables'][$dKey] ?? null) && empty($incCo['deliverables'][$dKey]['firstDeliveredAt'])) {
                                        $incCo['deliverables'][$dKey]['firstDeliveredAt'] = $sDel['firstDeliveredAt'];
                                    }
                                    if (is_array($incCo['deliverables'][$dKey] ?? null)) {
                                        $incCo['deliverables'][$dKey]['returnCount'] = max((int)($sDel['returnCount'] ?? 0), (int)($incCo['deliverables'][$dKey]['returnCount'] ?? 0));
                                    }
                                }
                            }
                            // Proteger Notas de Prensa DOC_15 (devoluciones docentes y portadas Nano Banana)
                            if (isset($otherCo['pressReleases']) && is_array($otherCo['pressReleases'])) {
                                $incCo['pressReleases'] = is_array($incCo['pressReleases'] ?? null) ? $incCo['pressReleases'] : [];
                                $getPrTs = function ($p) {
                                    return is_array($p) ? max((int)($p['updatedAt'] ?? 0), (int)($p['returnedAt'] ?? 0), (int)($p['publishedAt'] ?? 0), (int)($p['ceoValidatedAt'] ?? 0)) : 0;
                                };
                                foreach ($otherCo['pressReleases'] as $ph => $sPr) {
                                    if (!is_array($sPr)) continue;
                                    $lPr = $incCo['pressReleases'][$ph] ?? null;
                                    if (!$lPr || $getPrTs($sPr) > $getPrTs($lPr) || (($sPr['status'] ?? '') === 'RETURNED' && $getPrTs($sPr) >= $getPrTs($lPr))) {
                                        $incCo['pressReleases'][$ph] = $sPr;
                                    }
                                }
                            }
                            // Proteger Nombre Social / Modificación Estatutaria y Marca (DOC_1 / DOC_11)
                            $sNameTs = (int)($otherCo['nameUpdatedAt'] ?? 0);
                            $lNameTs = (int)($incCo['nameUpdatedAt'] ?? 0);
                            if ($sNameTs > $lNameTs) {
                                if (!empty($otherCo['name'])) $incCo['name'] = $otherCo['name'];
                                if (isset($otherCo['previousNames'])) $incCo['previousNames'] = $otherCo['previousNames'];
                                $incCo['nameUpdatedAt'] = $sNameTs;
                            }
                            if (isset($otherCo['nameChangeRequest']) && is_array($otherCo['nameChangeRequest'])) {
                                $getNcrTs = function ($r) {
                                    return is_array($r) ? max((int)($r['resolvedAt'] ?? 0), (int)($r['updatedAt'] ?? 0), (int)($r['requestedAt'] ?? 0), (int)($r['rejectedAt'] ?? 0), (int)($r['dismissedAt'] ?? 0)) : 0;
                                };
                                if (!isset($incCo['nameChangeRequest']) || $getNcrTs($otherCo['nameChangeRequest']) >= $getNcrTs($incCo['nameChangeRequest'])) {
                                    $incCo['nameChangeRequest'] = $otherCo['nameChangeRequest'];
                                }
                            }
                            $sBrandTs = max((int)($otherCo['brandUpdatedAt'] ?? 0), (int)($otherCo['brandApproval']['updatedAt'] ?? 0));
                            $lBrandTs = max((int)($incCo['brandUpdatedAt'] ?? 0), (int)($incCo['brandApproval']['updatedAt'] ?? 0));
                            if ($sBrandTs > $lBrandTs) {
                                if (isset($otherCo['brandApproval'])) $incCo['brandApproval'] = $otherCo['brandApproval'];
                                if (isset($otherCo['brandStatus'])) $incCo['brandStatus'] = $otherCo['brandStatus'];
                                if (array_key_exists('logo', $otherCo)) $incCo['logo'] = $otherCo['logo'];
                                if (array_key_exists('slogan', $otherCo)) $incCo['slogan'] = $otherCo['slogan'];
                                $incCo['brandUpdatedAt'] = $sBrandTs;
                            }
                            // Proteger Buzón HR (DOC_2) resuelto por docente y Solicitudes I+D (DOC_13)
                            if (isset($otherCo['inactivityReports']) && is_array($otherCo['inactivityReports'])) {
                                $hrMap = [];
                                foreach (($incCo['inactivityReports'] ?? []) as $h) {
                                    if (is_array($h) && !empty($h['id'])) $hrMap[(string)$h['id']] = $h;
                                }
                                $getHrTs = function ($h) {
                                    return max((int)($h['resolvedAt'] ?? 0), (int)($h['updatedAt'] ?? 0), (int)($h['warnedAt'] ?? 0), (int)($h['timestamp'] ?? 0));
                                };
                                foreach ($otherCo['inactivityReports'] as $sH) {
                                    if (!is_array($sH) || empty($sH['id'])) continue;
                                    $hid = (string)$sH['id'];
                                    if (!isset($hrMap[$hid]) || $getHrTs($sH) >= $getHrTs($hrMap[$hid])) {
                                        $hrMap[$hid] = $sH;
                                    }
                                }
                                $incCo['inactivityReports'] = array_values($hrMap);
                            }
                            if (isset($otherCo['specialItemRequests']) && is_array($otherCo['specialItemRequests'])) {
                                $spMap = [];
                                foreach (($incCo['specialItemRequests'] ?? []) as $sp) {
                                    if (is_array($sp) && !empty($sp['id'])) $spMap[(string)$sp['id']] = $sp;
                                }
                                $getSpTs2 = function ($r) {
                                    return max((int)($r['resolvedAt'] ?? 0), (int)($r['updatedAt'] ?? 0), (int)($r['resubmittedAt'] ?? 0), (int)($r['rejectedAt'] ?? 0), (int)($r['approvedAt'] ?? 0), (int)($r['createdAt'] ?? 0));
                                };
                                foreach ($otherCo['specialItemRequests'] as $sSp) {
                                    if (!is_array($sSp) || empty($sSp['id'])) continue;
                                    $spId = (string)$sSp['id'];
                                    if (!isset($spMap[$spId]) || $getSpTs2($sSp) >= $getSpTs2($spMap[$spId])) {
                                        $spMap[$spId] = $sSp;
                                    }
                                }
                                $incCo['specialItemRequests'] = array_values($spMap);
                            }
                            unset($incCo);
                        }
                    }

                    // Proteger b2bMarket y b2bContracts frente a sobrescritura por caché obsoleta o ajena de alumno
                    $srvMarket = is_array($currentState['b2bMarket'] ?? null) ? $currentState['b2bMarket'] : [];
                    $incMarket = is_array($payload['b2bMarket'] ?? null) ? $payload['b2bMarket'] : [];
                    $marketMap = [];
                    foreach ($srvMarket as $sm) {
                        if (is_array($sm) && !empty($sm['id'])) $marketMap[(string)$sm['id']] = $sm;
                    }
                    foreach ($incMarket as $im) {
                        if (!is_array($im) || empty($im['id'])) continue;
                        $mid = (string)$im['id'];
                        $existing = $marketMap[$mid] ?? null;
                        $isOwnOffer = (string)($im['sellerCoId'] ?? '') === (string)$studentCoId;
                        $existingSt = $existing ? (string)($existing['status'] ?? '') : '';
                        $isOwnExisting = $existing && (string)($existing['sellerCoId'] ?? '') === (string)$studentCoId && !in_array($existingSt, ['EN_ADUANA', 'VENDIDO'], true);
                        $isOwnBuyClaim = $existing && $existingSt === 'EN_VENTA' && ($im['status'] ?? '') === 'EN_ADUANA' && (string)($im['buyerCoId'] ?? '') === (string)$studentCoId;
                        if ((!$existing && $isOwnOffer) || $isOwnExisting || $isOwnBuyClaim) {
                            $marketMap[$mid] = $im;
                        }
                    }
                    $payload['b2bMarket'] = array_values($marketMap);

                    $srvB2bContracts = is_array($currentState['b2bContracts'] ?? null) ? $currentState['b2bContracts'] : [];
                    $incB2bContracts = is_array($payload['b2bContracts'] ?? null) ? $payload['b2bContracts'] : [];
                    $b2bCMap = [];
                    foreach ($srvB2bContracts as $sc) {
                        if (is_array($sc) && !empty($sc['id'])) $b2bCMap[(string)$sc['id']] = $sc;
                    }
                    foreach ($incB2bContracts as $ic) {
                        if (!is_array($ic) || empty($ic['id'])) continue;
                        $cidB2b = (string)$ic['id'];
                        $existingC = $b2bCMap[$cidB2b] ?? null;
                        $existingCSt = $existingC ? (string)($existingC['status'] ?? '') : '';
                        if ($existingC && in_array($existingCSt, ['APROBADO', 'RECHAZADO', 'EJECUTADO'], true)) {
                            continue;
                        }
                        $involvesMe = ((string)($ic['buyerCoId'] ?? '') === (string)$studentCoId) || ((string)($ic['sellerCoId'] ?? '') === (string)$studentCoId);
                        if ($involvesMe) {
                            $b2bCMap[$cidB2b] = $ic;
                        }
                    }
                    $payload['b2bContracts'] = array_values($b2bCMap);

                    // Propagación controlada cross-company cuando Finanzas del comprador bloquea una compra B2B (EN_ADUANA)
                    $currContractIds = [];
                    foreach (($currentState['b2bContracts'] ?? []) as $cc) {
                        if (is_array($cc) && !empty($cc['id'])) $currContractIds[(string)$cc['id']] = true;
                    }
                    $nowB2B = round(microtime(true) * 1000);
                    foreach (($payload['b2bContracts'] ?? []) as $nc) {
                        if (!is_array($nc) || empty($nc['id']) || isset($currContractIds[(string)$nc['id']])) continue;
                        if ((string)($nc['buyerCoId'] ?? '') !== (string)$studentCoId || ($nc['status'] ?? '') !== 'PENDIENTE_ADUANA') continue;
                        $offerId = (string)($nc['offerId'] ?? '');
                        $sellerCid = (string)($nc['sellerCoId'] ?? '');
                        $itemNameB2B = (string)($nc['itemName'] ?? 'Componente B2B');
                        $buyerNameB2B = (string)($nc['buyerName'] ?? $studentCoId);
                        $priceB2B = (float)($nc['price'] ?? 0);

                        if ($sellerCid !== '' && $sellerCid !== (string)$studentCoId && isset($payload['companies'][$sellerCid]) && is_array($payload['companies'][$sellerCid])) {
                            $sellerNotifs = is_array($payload['companies'][$sellerCid]['notifications'] ?? null) ? $payload['companies'][$sellerCid]['notifications'] : [];
                            $alreadyNotified = false;
                            foreach ($sellerNotifs as $sn) {
                                if (is_array($sn) && ($sn['b2bOfferId'] ?? '') === $offerId && $offerId !== '') {
                                    $alreadyNotified = true;
                                    break;
                                }
                            }
                            if (!$alreadyNotified) {
                                array_unshift($sellerNotifs, [
                                    'id' => 'NTF-B2B-' . $nowB2B . '-' . substr(md5($offerId . $sellerCid), 0, 5),
                                    'b2bOfferId' => $offerId,
                                    'role' => 'TECNICO',
                                    'message' => "🤝 ¡Oferta adquirida! {$buyerNameB2B} ha bloqueado \"{$itemNameB2B}\" por " . number_format($priceB2B, 2, '.', '') . " €v. Pendiente de validación en Aduana Docente.",
                                    'type' => 'info',
                                    'target' => ['view' => 'market'],
                                    'date' => date('d/m/Y, H:i:s'),
                                    'timestamp' => $nowB2B,
                                    'read' => false
                                ]);
                                $payload['companies'][$sellerCid]['notifications'] = array_slice($sellerNotifs, 0, 150);
                                $payload['companies'][$sellerCid]['updatedAt'] = $nowB2B;
                                $dirtyCompanyIds[$sellerCid] = true;
                            }
                        }

                        if ($offerId !== '') {
                            foreach ($payload['companies'] as $oCid => &$oCo) {
                                if ((string)$oCid === (string)$studentCoId || !is_array($oCo)) continue;
                                $changedComp = false;
                                if (!empty($oCo['orders']) && is_array($oCo['orders'])) {
                                    foreach ($oCo['orders'] as &$oOrd) {
                                        if (is_array($oOrd) && ($oOrd['offerId'] ?? '') === $offerId && ($oOrd['status'] ?? '') === 'PENDIENTE_FINANZAS') {
                                            $oOrd['status'] = 'CANCELADO_OTRA_EMPRESA';
                                            $oOrd['cancelledAt'] = $nowB2B;
                                            $oOrd['updatedAt'] = $nowB2B;
                                            $changedComp = true;
                                        }
                                    }
                                    unset($oOrd);
                                }
                                if ($changedComp) {
                                    $oCo['updatedAt'] = $nowB2B;
                                    $dirtyCompanyIds[(string)$oCid] = true;
                                }
                            }
                            unset($oCo);
                        }
                    }
                }
            } else {
                if (!$isCoord) {
                    if (isset($currentState['catalog'])) $payload['catalog'] = $currentState['catalog'];
                    if (isset($currentState['deletedCatalogIds'])) $payload['deletedCatalogIds'] = $currentState['deletedCatalogIds'];
                    if (isset($currentState['deletedCompanyIds'])) $payload['deletedCompanyIds'] = $currentState['deletedCompanyIds'];
                }
                // Filtrar borrados definitivos de catálogo y solicitudes especiales en guardados docentes
                if (is_array($payload['catalog'] ?? null) && !empty($payload['deletedCatalogIds'])) {
                    $delCatSet = array_flip($payload['deletedCatalogIds']);
                    $payload['catalog'] = array_values(array_filter($payload['catalog'], function ($it) use ($delCatSet) {
                        return is_array($it) && !isset($delCatSet[(string)($it['id'] ?? '')]);
                    }));
                }
                if (is_array($payload['pendingCustom'] ?? null) && !empty($payload['deletedPendingCustomIds'])) {
                    $delPcSet = array_flip($payload['deletedPendingCustomIds']);
                    $payload['pendingCustom'] = array_values(array_filter($payload['pendingCustom'], function ($it) use ($delPcSet) {
                        return is_array($it) && !isset($delPcSet[(string)($it['id'] ?? '')]);
                    }));
                }
                if (is_array($payload['suggestionsToAlex'] ?? null) && !empty($payload['deletedSuggestionIds'])) {
                    $delSuggSet = array_flip($payload['deletedSuggestionIds']);
                    $payload['suggestionsToAlex'] = array_values(array_filter($payload['suggestionsToAlex'], function ($it) use ($delSuggSet) {
                        return is_array($it) && !isset($delSuggSet[(string)($it['id'] ?? '')]);
                    }));
                }
            }

            // Blindaje Fase V (finalContest) y recordHistory: escritura reservada exclusivamente a roles COORD_*
            if (!$isCoord) {
                if (isset($currentState['recordHistory'])) {
                    $payload['recordHistory'] = $currentState['recordHistory'];
                } else {
                    unset($payload['recordHistory']);
                }
            }
            if (!$isCoord) {
                if (isset($currentState['finalContest'])) {
                    $payload['finalContest'] = $currentState['finalContest'];
                } else {
                    unset($payload['finalContest']);
                }
            } elseif (!empty($currentState['finalContest']) && !empty($payload['finalContest']) && is_array($currentState['finalContest']) && is_array($payload['finalContest'])) {
                $currFcUpd = (int)($currentState['finalContest']['updatedAt'] ?? 0);
                $incFcUpd = (int)($payload['finalContest']['updatedAt'] ?? 0);
                if ($currFcUpd > $incFcUpd) {
                    $payload['finalContest'] = $currentState['finalContest'];
                }
            }

            // Fusión de Secretos en Servidor (Evitar que el payload sanitizado borre PINs)
            $defaultTeacherPins = [
                'COORD_MARIO' => '0001',
                'COORD_ALEX' => '0002',
                'FYQ' => '0101',
                'ECO' => '0202',
                'LYE' => '0303',
                'LEN' => '0404',
                'MAT' => '0505',
                'ING' => '0606'
            ];
            if (isset($payload['config']['teachers']) && is_array($payload['config']['teachers'])) {
                unset($payload['config']['teachers']['BIO']);
                foreach ($payload['config']['teachers'] as $tk => &$t) {
                    if (!empty($currentState['config']['teachers'][$tk]['pin'])) {
                        $t['pin'] = $currentState['config']['teachers'][$tk]['pin'];
                    } elseif (empty($t['pin'])) {
                        $t['pin'] = $defaultTeacherPins[$tk] ?? '1234';
                    }
                    $srvTeacherPinUpd = (int)($currentState['config']['teachers'][$tk]['pinUpdatedAt'] ?? 0);
                    $incTeacherPinUpd = (int)($t['pinUpdatedAt'] ?? 0);
                    if ($srvTeacherPinUpd > 0 || $incTeacherPinUpd > 0) {
                        $t['pinUpdatedAt'] = max($srvTeacherPinUpd, $incTeacherPinUpd);
                    }
                }
                if (isset($currentState['config']['teachers']) && is_array($currentState['config']['teachers'])) {
                    foreach ($currentState['config']['teachers'] as $tk => $ct) {
                        if ($tk === 'BIO') continue;
                        if (!isset($payload['config']['teachers'][$tk])) {
                            $payload['config']['teachers'][$tk] = $ct;
                        }
                    }
                }
            } elseif (isset($currentState['config'])) {
                $payload['config'] = $currentState['config'];
                if (isset($payload['config']['teachers']) && is_array($payload['config']['teachers'])) {
                    unset($payload['config']['teachers']['BIO']);
                }
            }

            // Protección granular LWW de config.deliverableSchedule, config.deadlines, config.scheduleBaselineVersion y config.guidelines
            if ($isTeacher && isset($currentState['config']) && is_array($currentState['config'])) {
                $currCfg = $currentState['config'];
                $incCfg = is_array($payload['config'] ?? null) ? $payload['config'] : [];
                $currCfgUpdated = (int)($currCfg['updatedAt'] ?? 0);
                $incCfgUpdated = (int)($incCfg['updatedAt'] ?? 0);

                $currBaseline = (int)($currCfg['scheduleBaselineVersion'] ?? 0);
                $incBaseline = (int)($incCfg['scheduleBaselineVersion'] ?? 0);
                $incCfg['scheduleBaselineVersion'] = max($currBaseline, $incBaseline);

                $currSched = is_array($currCfg['deliverableSchedule'] ?? null) ? $currCfg['deliverableSchedule'] : [];
                $incSched = is_array($incCfg['deliverableSchedule'] ?? null) ? $incCfg['deliverableSchedule'] : [];
                $mergedSched = [];
                $allSchedKeys = array_unique(array_merge(array_keys($currSched), array_keys($incSched)));

                foreach ($allSchedKeys as $dKey) {
                    $cItem = is_array($currSched[$dKey] ?? null) ? $currSched[$dKey] : null;
                    $iItem = is_array($incSched[$dKey] ?? null) ? $incSched[$dKey] : null;
                    if ($cItem && !$iItem) {
                        $mergedSched[$dKey] = $cItem;
                    } elseif (!$cItem && $iItem) {
                        $mergedSched[$dKey] = $iItem;
                    } elseif ($cItem && $iItem) {
                        $cUpd = (int)($cItem['updatedAt'] ?? 0);
                        $iUpd = (int)($iItem['updatedAt'] ?? 0);
                        if ($cUpd > $iUpd) {
                            $mergedSched[$dKey] = $cItem;
                        } elseif ($iUpd > $cUpd) {
                            $mergedSched[$dKey] = $iItem;
                        } else {
                            $cHasExplicit = !empty($cItem['guideDocUrl']) || !empty($cItem['clearedGuide']);
                            $iHasExplicit = !empty($iItem['guideDocUrl']) || !empty($iItem['clearedGuide']);
                            $mergedSched[$dKey] = ($cHasExplicit && !$iHasExplicit) ? $cItem : $iItem;
                        }
                    }
                }
                if (!empty($mergedSched)) {
                    $incCfg['deliverableSchedule'] = $mergedSched;
                }

                $currDeadlines = is_array($currCfg['deadlines'] ?? null) ? $currCfg['deadlines'] : [];
                $incDeadlines = is_array($incCfg['deadlines'] ?? null) ? $incCfg['deadlines'] : [];
                $mergedDeadlines = ($currCfgUpdated > $incCfgUpdated)
                    ? array_merge($incDeadlines, $currDeadlines)
                    : array_merge($currDeadlines, $incDeadlines);
                foreach ($mergedSched as $dKey => $sItem) {
                    if (!empty($sItem['deadline'])) {
                        $mergedDeadlines[$dKey] = $sItem['deadline'];
                    }
                }
                $incCfg['deadlines'] = $mergedDeadlines;

                if ($currCfgUpdated > $incCfgUpdated && isset($currCfg['guidelines'])) {
                    $incCfg['guidelines'] = $currCfg['guidelines'];
                }

                // Protección granular LWW de config.contractWindows (edición exclusiva de Coordinación)
                $currCw = (isset($currCfg['contractWindows']) && is_array($currCfg['contractWindows'])) ? $currCfg['contractWindows'] : [];
                $incCw = (isset($incCfg['contractWindows']) && is_array($incCfg['contractWindows'])) ? $incCfg['contractWindows'] : [];
                if (!$isCoord) {
                    $incCfg['contractWindows'] = $currCw;
                } else {
                    $mergedCw = [];
                    foreach (['I', 'II', 'III', 'IV'] as $cwPh) {
                        $cCwItem = (isset($currCw[$cwPh]) && is_array($currCw[$cwPh])) ? $currCw[$cwPh] : null;
                        $iCwItem = (isset($incCw[$cwPh]) && is_array($incCw[$cwPh])) ? $incCw[$cwPh] : null;
                        if ($cCwItem && !$iCwItem) {
                            $mergedCw[$cwPh] = $cCwItem;
                        } elseif (!$cCwItem && $iCwItem) {
                            $mergedCw[$cwPh] = $iCwItem;
                        } elseif ($cCwItem && $iCwItem) {
                            $cCwUpd = (int)($cCwItem['updatedAt'] ?? 0);
                            $iCwUpd = (int)($iCwItem['updatedAt'] ?? 0);
                            $mergedCw[$cwPh] = ($iCwUpd >= $cCwUpd) ? $iCwItem : $cCwItem;
                        }
                    }
                    $incCfg['contractWindows'] = $mergedCw;
                }

                // Protección exclusiva de Coordinación para config.featureFlags y config.leagueWeights
                if (!$isCoord) {
                    if (isset($currCfg['featureFlags'])) $incCfg['featureFlags'] = $currCfg['featureFlags'];
                    if (isset($currCfg['leagueWeights'])) $incCfg['leagueWeights'] = $currCfg['leagueWeights'];
                } else {
                    $validModes = ['off', 'test', 'all'];
                    $rawFf = is_array($incCfg['featureFlags'] ?? null) ? $incCfg['featureFlags'] : [];
                    $currFf = is_array($currCfg['featureFlags'] ?? null) ? $currCfg['featureFlags'] : [];
                    $mergedFf = [];
                    foreach (['medals', 'cards', 'league', 'brent'] as $fk) {
                        $cand = strtolower(trim((string)($rawFf[$fk] ?? $currFf[$fk] ?? 'off')));
                        $mergedFf[$fk] = in_array($cand, $validModes, true) ? $cand : 'off';
                    }
                    $incCfg['featureFlags'] = $mergedFf;
                    if (!is_array($incCfg['leagueWeights'] ?? null)) {
                        $incCfg['leagueWeights'] = is_array($currCfg['leagueWeights'] ?? null) ? $currCfg['leagueWeights'] : ['tech' => 25, 'econ' => 20, 'academic' => 20, 'brand' => 15, 'culture' => 20, 'sanctionCap' => 15];
                    }
                }

                // Protección granular LWW + RBAC por asignatura de config.structuredRubrics
                $safeSlice = function (string $s, int $len): string {
                    return function_exists('mb_substr') ? mb_substr($s, 0, $len, 'UTF-8') : substr($s, 0, $len);
                };
                $currRubrics = (isset($currCfg['structuredRubrics']) && is_array($currCfg['structuredRubrics'])) ? $currCfg['structuredRubrics'] : [];
                $incRubrics = (isset($incCfg['structuredRubrics']) && is_array($incCfg['structuredRubrics'])) ? $incCfg['structuredRubrics'] : [];
                $teacherRoleUpper = strtoupper(trim((string)($auth['role'] ?? '')));
                $mergedRubrics = $currRubrics;
                foreach ($incRubrics as $rKey => $iRub) {
                    if (!is_string($rKey) || !preg_match('/^(FYQ|LYE|LEN|ECO|MAT|ING):[a-zA-Z0-9_-]{1,24}$/', $rKey)) continue;
                    if (!is_array($iRub)) continue;
                    $keySubj = explode(':', $rKey, 2)[0];
                    if (!$isCoord && $teacherRoleUpper !== 'DOCENTE' && $teacherRoleUpper !== $keySubj) {
                        continue;
                    }
                    $cRub = (isset($currRubrics[$rKey]) && is_array($currRubrics[$rKey])) ? $currRubrics[$rKey] : null;
                    $cRubUpd = (int)($cRub['updatedAt'] ?? 0);
                    $iRubUpd = (int)($iRub['updatedAt'] ?? 0);
                    if (!$cRub || $iRubUpd >= $cRubUpd) {
                        $cleanItems = [];
                        $rawItems = is_array($iRub['items'] ?? null) ? array_slice($iRub['items'], 0, 15) : [];
                        foreach ($rawItems as $idx => $it) {
                            if (!is_array($it)) continue;
                            $lv = is_array($it['levels'] ?? null) ? $it['levels'] : [];
                            $cleanItems[] = [
                                'id' => substr(preg_replace('/[^a-zA-Z0-9_-]/', '', (string)($it['id'] ?? ('it_' . ($idx + 1)))), 0, 32) ?: ('it_' . ($idx + 1)),
                                'title' => $safeSlice(trim((string)($it['title'] ?? '')), 120),
                                'weightPct' => max(0, min(100, (float)($it['weightPct'] ?? 0))),
                                'isBonus' => !empty($it['isBonus']),
                                'bonusMaxPts' => max(0, min(10, (float)($it['bonusMaxPts'] ?? 1))),
                                'levels' => [
                                    'l1' => $safeSlice(trim((string)($lv['l1'] ?? '')), 400),
                                    'l2' => $safeSlice(trim((string)($lv['l2'] ?? '')), 400),
                                    'l3' => $safeSlice(trim((string)($lv['l3'] ?? '')), 400),
                                    'l4' => $safeSlice(trim((string)($lv['l4'] ?? '')), 400),
                                ]
                            ];
                        }
                        $mergedRubrics[$rKey] = [
                            'version' => max(1, (int)($iRub['version'] ?? 1)),
                            'title' => $safeSlice(trim((string)($iRub['title'] ?? '')), 140),
                            'updatedAt' => $iRubUpd > 0 ? $iRubUpd : (int)(microtime(true) * 1000),
                            'updatedBy' => substr(trim((string)($iRub['updatedBy'] ?? $teacherRoleUpper)), 0, 32),
                            'items' => $cleanItems
                        ];
                    }
                }
                $incCfg['structuredRubrics'] = $mergedRubrics;

                $incCfg['updatedAt'] = max($currCfgUpdated, $incCfgUpdated);
                $payload['config'] = $incCfg;
            }

            // Manejo de deletedCompanyIds (Lista negra persistente de startups eliminadas; no aplicar al restaurar backup)
            if (!$isRestoreBackup && !$isCoord) {
                $allDeletedCompanyIds = is_array($currentState['deletedCompanyIds'] ?? null) ? array_values(array_unique(array_map('strval', $currentState['deletedCompanyIds']))) : [];
                $payload['deletedCompanyIds'] = $allDeletedCompanyIds;
            } elseif (!$isRestoreBackup) {
                $allDeletedCompanyIds = array_values(array_unique(array_map('strval', array_merge(
                    is_array($currentState['deletedCompanyIds'] ?? null) ? $currentState['deletedCompanyIds'] : [],
                    is_array($payload['deletedCompanyIds'] ?? null) ? $payload['deletedCompanyIds'] : []
                ))));
                $payload['deletedCompanyIds'] = $allDeletedCompanyIds;
                $currentState['deletedCompanyIds'] = $allDeletedCompanyIds;

                foreach ($allDeletedCompanyIds as $delCid) {
                    if (isset($currentState['companies'][$delCid])) {
                        unset($currentState['companies'][$delCid]);
                    }
                    if (isset($payload['companies'][$delCid])) {
                        unset($payload['companies'][$delCid]);
                    }
                    if (isset($currentState['finalContest']) && is_array($currentState['finalContest'])) {
                        purgeCompanyFromFinalContest($currentState['finalContest'], (string)$delCid);
                    }
                    if (isset($payload['finalContest']) && is_array($payload['finalContest'])) {
                        purgeCompanyFromFinalContest($payload['finalContest'], (string)$delCid);
                    }
                    try {
                        $pdo->prepare("DELETE FROM company_state WHERE company_id = :cid")->execute([':cid' => $delCid]);
                    } catch (\Exception $e) {}
                }
            }

            if (!$isRestoreBackup && isset($payload['companies']) && is_array($payload['companies'])) {
                foreach ($payload['companies'] as $cid => &$co) {
                    $sCo = $currentState['companies'][$cid] ?? null;
                    if ($sCo) {
                        $coordHasUpdatedAuth = $isCoord && !empty($co['authUpdatedAt']) && (!isset($sCo['authUpdatedAt']) || $co['authUpdatedAt'] >= $sCo['authUpdatedAt']);
                        if (!$coordHasUpdatedAuth) {
                            if (!empty($sCo['authVault']['code']) || !empty($sCo['authVault']['roles'])) {
                                $co['authVault'] = $sCo['authVault'];
                            }
                            if (!empty($sCo['accessCode'])) $co['accessCode'] = $sCo['accessCode'];
                            if (!empty($sCo['roles'])) $co['roles'] = $sCo['roles'];
                            if (!empty($sCo['authUpdatedAt'])) $co['authUpdatedAt'] = $sCo['authUpdatedAt'];
                        }
                        $clientResetNewer = ((int)($co['resetAt'] ?? 0) > (int)($sCo['resetAt'] ?? 0));
                        if (!$clientResetNewer && !empty($sCo['loginStats']) && is_array($sCo['loginStats'])) {
                            $co['loginStats'] = mergeLoginStatsArr($sCo['loginStats'], is_array($co['loginStats'] ?? null) ? $co['loginStats'] : []);
                        }
                        // Protección LWW por asignatura de calificaciones docentes (evita que un POST /api/state obsoleto pise notas más recientes)
                        if (!$clientResetNewer && !empty($sCo['grades']) && is_array($sCo['grades'])) {
                            $co['grades'] = is_array($co['grades'] ?? null) ? $co['grades'] : [];
                            foreach ($sCo['grades'] as $gSubj => $sG) {
                                if (!is_array($sG)) continue;
                                $iG = is_array($co['grades'][$gSubj] ?? null) ? $co['grades'][$gSubj] : null;
                                if (!$iG) {
                                    $co['grades'][$gSubj] = $sG;
                                } else {
                                    $sGTime = (int)($sG['updatedAt'] ?? 0);
                                    $iGTime = (int)($iG['updatedAt'] ?? 0);
                                    if ($sGTime > $iGTime) {
                                        $co['grades'][$gSubj] = $sG;
                                    }
                                }
                            }
                        }
                        if ($isTeacherAdmin && !$isCoord) {
                            $teacherSubjUpper = strtoupper(trim((string)($auth['role'] ?? '')));
                            if ($teacherSubjUpper !== '' && isset($co['grades']) && is_array($co['grades'])) {
                                $sGradesMap = is_array($sCo['grades'] ?? null) ? $sCo['grades'] : [];
                                foreach (array_keys($co['grades']) as $gSubjKey) {
                                    if (strtoupper((string)$gSubjKey) !== $teacherSubjUpper) {
                                        if (isset($sGradesMap[$gSubjKey])) {
                                            $co['grades'][$gSubjKey] = $sGradesMap[$gSubjKey];
                                        } else {
                                            unset($co['grades'][$gSubjKey]);
                                        }
                                    }
                                }
                            }
                        }
                        // Proteger unlockAllContracts y contractWindowOverrides (LWW por fase solo para Coordinación)
                        if (!$isCoord) {
                            if (array_key_exists('unlockAllContracts', $sCo)) {
                                $co['unlockAllContracts'] = $sCo['unlockAllContracts'];
                            } else {
                                unset($co['unlockAllContracts']);
                            }
                            if (array_key_exists('contractWindowOverrides', $sCo)) {
                                $co['contractWindowOverrides'] = $sCo['contractWindowOverrides'];
                            } else {
                                unset($co['contractWindowOverrides']);
                            }
                        } else {
                            $sCwo = (isset($sCo['contractWindowOverrides']) && is_array($sCo['contractWindowOverrides'])) ? $sCo['contractWindowOverrides'] : [];
                            $iCwo = (isset($co['contractWindowOverrides']) && is_array($co['contractWindowOverrides'])) ? $co['contractWindowOverrides'] : [];
                            $mergedCwo = [];
                            foreach (['I', 'II', 'III', 'IV'] as $phKey) {
                                $sOv = (isset($sCwo[$phKey]) && is_array($sCwo[$phKey])) ? $sCwo[$phKey] : null;
                                $iOv = (isset($iCwo[$phKey]) && is_array($iCwo[$phKey])) ? $iCwo[$phKey] : null;
                                if ($sOv && !$iOv) {
                                    $mergedCwo[$phKey] = $sOv;
                                } elseif ($iOv && !$sOv) {
                                    $mergedCwo[$phKey] = $iOv;
                                } elseif ($sOv && $iOv) {
                                    $sOvTs = max((int)($sOv['updatedAt'] ?? 0), (int)($sOv['reopenedAt'] ?? 0));
                                    $iOvTs = max((int)($iOv['updatedAt'] ?? 0), (int)($iOv['reopenedAt'] ?? 0));
                                    $mergedCwo[$phKey] = ($iOvTs >= $sOvTs) ? $iOv : $sOv;
                                }
                            }
                            $co['contractWindowOverrides'] = $mergedCwo;
                        }
                        // Unión e imposición de tombstones contables (deletedLedgerTxIds) para impedir resurrección de asientos rectificados
                        $sDelTx = is_array($sCo['deletedLedgerTxIds'] ?? null) ? $sCo['deletedLedgerTxIds'] : [];
                        $iDelTx = ($isTeacher && is_array($co['deletedLedgerTxIds'] ?? null)) ? $co['deletedLedgerTxIds'] : [];
                        $mergedDelTx = array_values(array_unique(array_map('strval', array_merge($sDelTx, $iDelTx))));
                        if (!empty($mergedDelTx)) {
                            $co['deletedLedgerTxIds'] = $mergedDelTx;
                            if (isset($co['ledger']) && is_array($co['ledger'])) {
                                $delTxSet = array_flip($mergedDelTx);
                                $origCount = count($co['ledger']);
                                $filteredLedger = [];
                                $seenTx = [];
                                $baseInit = (isset($co['initialBalance']) && is_numeric($co['initialBalance']))
                                    ? (float)$co['initialBalance']
                                    : ((isset($sCo['initialBalance']) && is_numeric($sCo['initialBalance'])) ? (float)$sCo['initialBalance'] : 2400.0);
                                $sumDelta = 0.0;
                                foreach ($co['ledger'] as $tx) {
                                    if (!is_array($tx)) continue;
                                    $txId = (string)($tx['id'] ?? $tx['tx_id'] ?? '');
                                    if ($txId !== '' && isset($delTxSet[$txId])) continue;
                                    $filteredLedger[] = $tx;
                                    if ($txId !== '' && !isset($seenTx[$txId])) {
                                        $seenTx[$txId] = true;
                                        $sumDelta += (float)($tx['delta'] ?? 0);
                                    }
                                }
                            if (count($filteredLedger) !== $origCount) {
                                $co['ledger'] = $filteredLedger;
                                $co['balance'] = round($baseInit + $sumDelta, 2);
                            }
                        }
                    }
                    // Unión e imposición de tombstones de ensayos de vuelo (deletedFlightTestIds)
                    $sDelFt = is_array($sCo['deletedFlightTestIds'] ?? null) ? $sCo['deletedFlightTestIds'] : [];
                    $iDelFt = is_array($co['deletedFlightTestIds'] ?? null) ? $co['deletedFlightTestIds'] : [];
                    $mergedDelFt = array_values(array_unique(array_map('strval', array_merge($sDelFt, $iDelFt))));
                    if (!empty($mergedDelFt)) {
                        $co['deletedFlightTestIds'] = $mergedDelFt;
                        if (isset($co['flightTests']) && is_array($co['flightTests'])) {
                            $delFtSet = array_flip($mergedDelFt);
                            $co['flightTests'] = array_values(array_filter($co['flightTests'], function ($ft) use ($delFtSet) {
                                return is_array($ft) && !isset($delFtSet[(string)($ft['id'] ?? '')]);
                            }));
                        }
                    }
                    // Unión e imposición de tombstones de sanciones retiradas (revokedSanctionIds)
                    $sRevSanc = is_array($sCo['revokedSanctionIds'] ?? null) ? $sCo['revokedSanctionIds'] : [];
                    $iRevSanc = ($isCoord && is_array($co['revokedSanctionIds'] ?? null)) ? $co['revokedSanctionIds'] : [];
                    $mergedRevSanc = array_values(array_unique(array_map('strval', array_merge($sRevSanc, $iRevSanc))));
                    if (!empty($mergedRevSanc)) {
                        $co['revokedSanctionIds'] = $mergedRevSanc;
                        $revSancSet = array_flip($mergedRevSanc);
                        if (isset($co['sanctions']) && is_array($co['sanctions'])) {
                            foreach ($co['sanctions'] as &$sRef) {
                                if (is_array($sRef) && !empty($sRef['id']) && isset($revSancSet[(string)$sRef['id']])) {
                                    $sRef['revoked'] = true;
                                }
                            }
                            unset($sRef);
                        }
                        if (isset($co['crisisAlerts']) && is_array($co['crisisAlerts'])) {
                            $co['crisisAlerts'] = array_values(array_filter($co['crisisAlerts'], function ($ca) use ($revSancSet) {
                                return is_array($ca) && !isset($revSancSet[(string)($ca['id'] ?? '')]);
                            }));
                        }
                    }
                    // Filtrar notificaciones descartadas (dismissedNotificationIds)
                    if (!empty($payload['dismissedNotificationIds']) && isset($co['notifications']) && is_array($co['notifications'])) {
                        $dNotifSet = array_flip(array_map('strval', $payload['dismissedNotificationIds']));
                        $co['notifications'] = array_values(array_filter($co['notifications'], function ($nt) use ($dNotifSet) {
                            return is_array($nt) && !isset($dNotifSet[(string)($nt['id'] ?? '')]);
                        }));
                    }
                }
            }
        } elseif (isset($currentState['companies'])) {
                $payload['companies'] = $currentState['companies'];
            }
            ensureTestCompaniesInState($payload);
            if (!$isRestoreBackup) {
                if (!$isTeacher && !empty($studentCoId)) {
                    evaluateAchievementsServer($pdo, $payload, (string)$studentCoId, 'STATE_SYNC', ['isStudentActor' => true]);
                } elseif ($isTeacher && isset($payload['companies']) && is_array($payload['companies'])) {
                    foreach (array_keys($payload['companies']) as $tCid) {
                        evaluateAchievementsServer($pdo, $payload, (string)$tCid, 'STATE_SYNC', ['isStudentActor' => false]);
                    }
                }
            }

            // Control Optimista de Concurrencia: por empresa para alumnos (evita tormenta 409 entre 30 startups), global para docentes
            $serverVersion = isset($currentState['version']) ? (int)$currentState['version'] : 0;
            $incomingVersion = $payload['version'] ?? null;
            $incomingCompanyVersion = $payload['companyVersion'] ?? null;

            if (!$isRestoreBackup) {
                $hasConflict = false;
                if (!$isTeacher && !empty($studentCoId) && is_numeric($incomingCompanyVersion) && (int)$incomingCompanyVersion > 0) {
                    $coVerStmt = $pdo->prepare("SELECT version FROM company_state WHERE company_id = :cid");
                    $coVerStmt->execute([':cid' => (string)$studentCoId]);
                    $coVerRow = $coVerStmt->fetch();
                    $serverCoVer = $coVerRow ? (int)$coVerRow['version'] : 0;
                    if ($serverCoVer > 0 && (int)$incomingCompanyVersion < $serverCoVer) {
                        $hasConflict = true;
                    }
                } elseif (!is_numeric($incomingVersion) || (int)$incomingVersion <= $serverVersion) {
                    $hasConflict = true;
                }
                if ($hasConflict) {
                    rollbackQuietly($pdo);
                    http_response_code(409);
                    echo json_encode([
                        'error' => 'CONFLICT',
                        'serverVersion' => $serverVersion,
                        'message' => 'Versión obsoleta o ausente. Conflicto de concurrencia detectado.'
                    ], JSON_UNESCAPED_UNICODE);
                    exit;
                }
            }
            unset($payload['companyVersion']);

            $nowMs = round(microtime(true) * 1000);
            $prevSharedUpdatedAt = (int)($currentState['sharedUpdatedAt'] ?? $currentState['lastUpdated'] ?? 0);
            $sharedChanged = $isRestoreBackup;
            if (!$sharedChanged) {
                $sharedKeysToCheck = $isTeacher
                    ? ['config', 'catalog', 'news', 'printEditions', 'printAdLibrary', 'b2bMarket', 'b2bContracts', 'pendingCustom', 'suggestions', 'suggestionsToAlex', 'securityIncidents', 'finalContest', 'realCompanyLogos']
                    : ['b2bMarket', 'b2bContracts', 'pendingCustom', 'suggestions', 'suggestionsToAlex', 'securityIncidents'];
                foreach ($sharedKeysToCheck as $sharedKey) {
                    $prevJson = json_encode($currentState[$sharedKey] ?? [], JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
                    $nextJson = json_encode($payload[$sharedKey] ?? [], JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
                    if ($prevJson !== $nextJson) {
                        $sharedChanged = true;
                        break;
                    }
                }
            }
            $payload['sharedUpdatedAt'] = $sharedChanged ? $nowMs : $prevSharedUpdatedAt;
            $payload['version'] = $serverVersion + 1;
            $payload['lastUpdated'] = $nowMs;
            externalizeBase64ImagesInState($payload);
            stripDangerousUrlsRecursive($payload);
            $jsonString = json_encode($payload, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);

            $saveStmt = $pdo->prepare("INSERT OR REPLACE INTO state (id, data, updated_at) VALUES ('current', :data, CURRENT_TIMESTAMP)");
            $saveStmt->execute([':data' => $jsonString]);
            syncStateMeta($pdo, $payload);

            // Sincronizar la tabla company_state dentro de la misma transacción (solo empresas modificadas cuando guarda un alumno)
            if (!empty($payload['companies']) && is_array($payload['companies'])) {
                if ($isRestoreBackup) {
                    $pdo->exec("DELETE FROM company_state");
                }
                $coStmt = $pdo->prepare("
                    INSERT OR REPLACE INTO company_state (company_id, data, version, updated_at)
                    VALUES (:cid, :data, :version, :updated_at)
                ");
                $syncVer = (int)$payload['version'];
                $syncTargets = (!$isTeacher && !$isRestoreBackup && !empty($dirtyCompanyIds))
                    ? array_keys($dirtyCompanyIds)
                    : array_keys($payload['companies']);
                foreach ($syncTargets as $compCid) {
                    if (!isset($payload['companies'][$compCid]) || !is_array($payload['companies'][$compCid])) continue;
                    $compData = $payload['companies'][$compCid];
                    $coStmt->execute([
                        ':cid' => $compCid,
                        ':data' => json_encode($compData, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES),
                        ':version' => $syncVer,
                        ':updated_at' => (int)($compData['updatedAt'] ?? $payload['lastUpdated'] ?? $nowMs)
                    ]);
                }
            }
            commitTx($pdo);

            // Auto-backup diario lazy + retención de últimos 4 backups semanales
            if (!$isRestoreBackup) {
                try {
                    $bkCheck = $pdo->query("SELECT updated_at FROM state WHERE id = 'backup_daily'")->fetch();
                    $bkAgeSec = $bkCheck && !empty($bkCheck['updated_at']) ? (time() - strtotime((string)$bkCheck['updated_at'])) : 999999;
                    if ($bkAgeSec >= 86400) {
                        $bkIns = $pdo->prepare("INSERT OR REPLACE INTO state (id, data, updated_at) VALUES (:id, :data, CURRENT_TIMESTAMP)");
                        $bkIns->execute([':id' => 'backup_daily', ':data' => $jsonString]);
                        $weeklyId = 'backup_weekly_' . date('Y-m-d', strtotime('monday this week'));
                        $hasWeekly = $pdo->prepare("SELECT 1 FROM state WHERE id = :id");
                        $hasWeekly->execute([':id' => $weeklyId]);
                        if (!$hasWeekly->fetch()) {
                            $bkIns->execute([':id' => $weeklyId, ':data' => $jsonString]);
                            $pdo->exec("DELETE FROM state WHERE id LIKE 'backup_weekly_%' AND id NOT IN (SELECT id FROM state WHERE id LIKE 'backup_weekly_%' ORDER BY id DESC LIMIT 4)");
                        }
                    }
                } catch (\Exception $e) {}
            }

            $savedCfgUpdated = (int)($payload['config']['updatedAt'] ?? 0);
            $savedScope = $isCoord ? 'coord' : ($isTeacher ? 'teacher' : (!empty($studentCoId) ? ('student_' . $studentCoId) : 'pub'));
            $savedETag = 'W/"v-' . $payload['version'] . '-' . $savedCfgUpdated . '-' . $savedScope . '"';
            $savedCompanyETag = null;
            if (!$isTeacher && !empty($studentCoId)) {
                $savedCoVer = (int)$payload['version'];
                $savedCoUpd = (int)($payload['companies'][$studentCoId]['updatedAt'] ?? $nowMs);
                $savedCompanyETag = 'W/"co-' . $studentCoId . '-' . $savedCoVer . '-' . $savedCoUpd . '-' . $savedCfgUpdated . '-s' . $payload['sharedUpdatedAt'] . '"';
            }
            header('ETag: ' . $savedETag);
            header('Cache-Control: private, no-cache');
            header('Vary: X-Marsket-Auth');
            echo json_encode([
                'success' => true,
                'version' => $payload['version'],
                'companyVersion' => (!$isTeacher && !empty($studentCoId)) ? (int)$payload['version'] : null,
                'companyETag' => $savedCompanyETag,
                'configUpdatedAt' => $savedCfgUpdated,
                'sharedUpdatedAt' => $payload['sharedUpdatedAt'],
                'serverTimeMs' => $nowMs,
                'etag' => $savedETag
            ]);
            exit;
        }

        http_response_code(405);
        echo json_encode(['error' => 'Method Not Allowed']);
        exit;
    }

    // -------------------------------------------------------------------------
        // -------------------------------------------------------------------------
    // A2. ENDPOINT: /api/company/:cid/version (Sondeo Reactivo 3s ETag - v1.1.11)
    // -------------------------------------------------------------------------
    if (preg_match('#^company/([^/]+)/version$#', $endpoint, $matches)) {
        $cid = $matches[1];
        if ($method === 'OPTIONS') { http_response_code(200); exit; }
        if (!isValidCompanyId($cid)) {
            http_response_code(400);
            echo json_encode(['error' => 'INVALID_COMPANY_ID']);
            exit;
        }

        $stmt = $pdo->prepare("SELECT version, updated_at FROM company_state WHERE company_id = :cid");
        $stmt->execute([':cid' => $cid]);
        $row = $stmt->fetch();

        $version = 1;
        $updatedAt = 0;
        if ($row) {
            $version = (int)$row['version'];
            $updatedAt = (int)$row['updated_at'];
        } else {
            $stmtLegacy = $pdo->prepare("SELECT json_extract(data, '$.version') AS v, json_extract(data, '$.companies.' || :cid || '.updatedAt') AS u FROM state WHERE id = 'current'");
            $stmtLegacy->execute([':cid' => $cid]);
            $lRow = $stmtLegacy->fetch();
            if ($lRow) {
                $version = (int)($lRow['v'] ?? 1);
                $updatedAt = (int)($lRow['u'] ?? 0);
            }
        }

        $metaCoVer = readStateMeta($pdo);
        $configUpdatedAt = $metaCoVer['configUpdatedAt'];
        $globalVersion = $metaCoVer['version'];
        $globalUpdatedAt = $metaCoVer['lastUpdated'];
        $sharedUpdatedAt = $metaCoVer['sharedUpdatedAt'];

        $serverETag = 'W/"co-' . $cid . '-' . $version . '-' . $updatedAt . '-' . $configUpdatedAt . '-s' . $sharedUpdatedAt . '"';
        $clientETag = $_SERVER['HTTP_IF_NONE_MATCH'] ?? '';

        if ($clientETag === $serverETag) {
            header('ETag: ' . $serverETag);
            header('Cache-Control: private, no-cache');
            http_response_code(304);
            exit;
        }

        header('Content-Type: application/json; charset=utf-8');
        header('ETag: ' . $serverETag);
        header('Cache-Control: private, no-cache');
        if ($method === 'HEAD') { exit; }

        echo json_encode([
            'companyId' => $cid,
            'version' => $version,
            'updatedAt' => $updatedAt,
            'configUpdatedAt' => $configUpdatedAt,
            'globalVersion' => $globalVersion,
            'globalUpdatedAt' => $globalUpdatedAt,
            'sharedUpdatedAt' => $sharedUpdatedAt,
            'etag' => $serverETag
        ], JSON_UNESCAPED_UNICODE);
        exit;
    }

    // -------------------------------------------------------------------------
    // A3. ENDPOINT: /api/company/:cid/action (Mutación Atómica Particionada - v1.1.11)
    // -------------------------------------------------------------------------
    if (preg_match('#^company/([^/]+)/action$#', $endpoint, $matches)) {
        $cid = $matches[1];
        if ($method === 'OPTIONS') { http_response_code(200); exit; }
        if (!isValidCompanyId($cid)) {
            http_response_code(400);
            echo json_encode(['error' => 'INVALID_COMPANY_ID']);
            exit;
        }
        if ($method !== 'POST') {
            http_response_code(405);
            echo json_encode(['error' => 'Method Not Allowed']);
            exit;
        }

        $auth = verifySession($pdo);
        $isCoord = !empty($auth['isCoordinator']);
        $isTeacherAdmin = !empty($auth['authorized']);
        $isStudentOfCompany = !empty($auth['isStudent']) && ($auth['coId'] === $cid);

        if (!$isTeacherAdmin && !$isStudentOfCompany) {
            http_response_code(403);
            echo json_encode(['error' => 'UNAUTHORIZED_MUTATION'], JSON_UNESCAPED_UNICODE);
            exit;
        }

        $payload = json_decode($rawInput, true);
        if (!is_array($payload) || empty($payload['action'])) {
            http_response_code(400);
            echo json_encode(['error' => 'INVALID_PAYLOAD']);
            exit;
        }

        $action = strtoupper((string)$payload['action']);
        if (isset($payload['resetEpoch']) && is_numeric($payload['resetEpoch'])) {
            $serverEpoch = (int)($pdo->query("SELECT COALESCE(json_extract(data, '$.resetEpoch'), 0) FROM state WHERE id = 'current'")->fetchColumn() ?: 0);
            if ($serverEpoch > (int)$payload['resetEpoch']) {
                http_response_code(409);
                echo json_encode([
                    'error' => 'EPOCH_MISMATCH',
                    'serverEpoch' => $serverEpoch,
                    'message' => 'El servidor ha restaurado una nueva época. Sincronizando datos...'
                ], JSON_UNESCAPED_UNICODE);
                exit;
            }
        }
        $inner = (isset($payload['payload']) && is_array($payload['payload'])) ? $payload['payload'] : $payload;

        beginImmediateTx($pdo);
        $stmt = $pdo->prepare("SELECT data, version FROM company_state WHERE company_id = :cid");
        $stmt->execute([':cid' => $cid]);
        $row = $stmt->fetch();

        $co = null;
        $version = 1;
        if ($row && !empty($row['data'])) {
            $co = json_decode($row['data'], true);
            $version = (int)$row['version'];
        }

        if (!$co) {
            $stmtLegacy = $pdo->query("SELECT data FROM state WHERE id = 'current'");
            $sRow = $stmtLegacy->fetch();
            if ($sRow && !empty($sRow['data'])) {
                $legacyData = json_decode($sRow['data'], true);
                if (!empty($legacyData['companies'][$cid])) {
                    $co = $legacyData['companies'][$cid];
                    $version = (int)($legacyData['version'] ?? 1);
                }
            }
        }

        if (!$co && ($cid === 'sandbox_master' || $cid === 'sandbox_student')) {
            $tmpState = ['companies' => []];
            ensureTestCompaniesInState($tmpState);
            $co = $tmpState['companies'][$cid] ?? null;
        }

        if (!$co) {
            rollbackQuietly($pdo);
            http_response_code(404);
            echo json_encode(['error' => 'COMPANY_NOT_FOUND']);
            exit;
        }

        // Blindaje de credenciales y campos docentes: extraer bóveda, calificaciones y licencias de state para no degradarlas
        try {
            $stmtAuth = $pdo->prepare("
                SELECT 
                    json_extract(data, '$.companies.' || :cid) AS state_co,
                    json_extract(data, '$.companies.' || :cid || '.authVault') AS vlt,
                    json_extract(data, '$.companies.' || :cid || '.authUpdatedAt') AS au,
                    json_extract(data, '$.companies.' || :cid || '.accessCode') AS ac
                FROM state WHERE id = 'current'
            ");
            $stmtAuth->execute([':cid' => $cid]);
            $aRow = $stmtAuth->fetch();
            if ($aRow) {
                if (!empty($aRow['state_co'])) {
                    $sCo = json_decode($aRow['state_co'], true);
                    if (is_array($sCo)) {
                        // Si la empresa fue reseteada (TEST-0000 / TEST-1111) más recientemente en state, limpiar caché vieja de company_state
                        if ((int)($sCo['resetAt'] ?? 0) > (int)($co['resetAt'] ?? 0)) {
                            $co = $sCo;
                        }
                        // Preservar siempre calificaciones docentes sCo.grades
                        if (!empty($sCo['grades']) && is_array($sCo['grades'])) {
                            $co['grades'] = is_array($co['grades'] ?? null) ? $co['grades'] : [];
                            foreach ($sCo['grades'] as $gSubj => $gVal) {
                                $lG = $co['grades'][$gSubj] ?? null;
                                $sGTime = (int)($gVal['updatedAt'] ?? 0);
                                $lGTime = (int)($lG['updatedAt'] ?? 0);
                                if (!$lG || $sGTime >= $lGTime) {
                                    $co['grades'][$gSubj] = $gVal;
                                }
                            }
                        }
                        // Preservar patrocinio docente (LWW por sponsorUpdatedAt)
                        $sSpTs = (int)($sCo['sponsorUpdatedAt'] ?? $sCo['sponsorData']['updatedAt'] ?? 0);
                        $lSpTs = (int)($co['sponsorUpdatedAt'] ?? $co['sponsorData']['updatedAt'] ?? 0);
                        if (($sSpTs > 0 && $sSpTs >= $lSpTs) || (!empty($sCo['sponsorAwarded']) && $lSpTs === 0)) {
                            $co['sponsorAwarded'] = $sCo['sponsorAwarded'] ?? null;
                            if (array_key_exists('sponsorData', $sCo)) $co['sponsorData'] = $sCo['sponsorData'];
                            if ($sSpTs > 0) $co['sponsorUpdatedAt'] = $sSpTs;
                        }
                        // Preservar licencia de vuelo AESA (LWW por marca de tiempo)
                        if (!empty($sCo['launchLicense']) && is_array($sCo['launchLicense'])) {
                            $cLic = is_array($co['launchLicense'] ?? null) ? $co['launchLicense'] : null;
                            $sLicTime = max((int)($sCo['launchLicense']['approvedAt'] ?? 0), (int)($sCo['launchLicense']['rejectedAt'] ?? 0), (int)($sCo['launchLicense']['appliedAt'] ?? 0));
                            $cLicTime = $cLic ? max((int)($cLic['approvedAt'] ?? 0), (int)($cLic['rejectedAt'] ?? 0), (int)($cLic['appliedAt'] ?? 0)) : 0;
                            if (!$cLic || $sLicTime > $cLicTime) {
                                $co['launchLicense'] = $sCo['launchLicense'];
                            }
                        }
                        // Preservar contratos comerciales por fase (LWW)
                        if (!empty($sCo['contracts']) && is_array($sCo['contracts'])) {
                            $co['contracts'] = is_array($co['contracts'] ?? null) ? $co['contracts'] : [];
                            foreach ($sCo['contracts'] as $ph => $sC) {
                                $lC = $co['contracts'][$ph] ?? null;
                                $sCTime = (int)($sC['settledAt'] ?? $sC['signedAt'] ?? 0);
                                $lCTime = (int)($lC['settledAt'] ?? $lC['signedAt'] ?? 0);
                                if (!$lC || $sCTime >= $lCTime) {
                                    $co['contracts'][$ph] = $sC;
                                }
                            }
                        }
                        // Preservar sanciones docentes
                        if (!empty($sCo['sanctions']) && is_array($sCo['sanctions'])) {
                            $co['sanctions'] = $sCo['sanctions'];
                        }
                        // Preservar medallas concedidas en servidor
                        if (!empty($sCo['achievements']) && is_array($sCo['achievements'])) {
                            $co['achievements'] = is_array($co['achievements'] ?? null) ? $co['achievements'] : [];
                            foreach ($sCo['achievements'] as $achCode => $achData) {
                                if (!isset($co['achievements'][$achCode])) {
                                    $co['achievements'][$achCode] = $achData;
                                }
                            }
                            $co['medalsCount'] = count($co['achievements']);
                        }
                        // Preservar verificación docente de vuelos
                        if (!empty($sCo['flightTests']) && is_array($sCo['flightTests']) && !empty($co['flightTests']) && is_array($co['flightTests'])) {
                            $sFtMap = [];
                            foreach ($sCo['flightTests'] as $sFt) {
                                if (is_array($sFt) && !empty($sFt['id'])) $sFtMap[(string)$sFt['id']] = $sFt;
                            }
                            foreach ($co['flightTests'] as &$cFt) {
                                if (!is_array($cFt) || empty($cFt['id'])) continue;
                                $sFtMatch = $sFtMap[(string)$cFt['id']] ?? null;
                                if ($sFtMatch && !empty($sFtMatch['verified']) && empty($cFt['verified'])) {
                                    foreach (['verified', 'verifiedAt', 'verifiedBy', 'heightVerifiedMm', 'trigValidated'] as $vK) {
                                        if (array_key_exists($vK, $sFtMatch)) $cFt[$vK] = $sFtMatch[$vK];
                                    }
                                }
                            }
                            unset($cFt);
                        }
                        // Preservar entregables devueltos o revisados por docente (LWW)
                        if (!empty($sCo['deliverables']) && is_array($sCo['deliverables'])) {
                            $co['deliverables'] = is_array($co['deliverables'] ?? null) ? $co['deliverables'] : [];
                            foreach ($sCo['deliverables'] as $dKey => $sDel) {
                                if (!is_array($sDel)) continue;
                                $lDel = is_array($co['deliverables'][$dKey] ?? null) ? $co['deliverables'][$dKey] : null;
                                $sDT = parseMsTimestamp($sDel['updatedAt'] ?? 0);
                                $lDT = $lDel ? parseMsTimestamp($lDel['updatedAt'] ?? 0) : 0;
                                if (!$lDel || $sDT > $lDT || (!empty($sDel['returnByTeacher']) && $sDT >= $lDT)) {
                                    $co['deliverables'][$dKey] = $sDel;
                                }
                                if (!empty($sDel['firstDeliveredAt']) && is_array($co['deliverables'][$dKey] ?? null) && empty($co['deliverables'][$dKey]['firstDeliveredAt'])) {
                                    $co['deliverables'][$dKey]['firstDeliveredAt'] = $sDel['firstDeliveredAt'];
                                }
                                if (is_array($co['deliverables'][$dKey] ?? null)) {
                                    $co['deliverables'][$dKey]['returnCount'] = max((int)($sDel['returnCount'] ?? 0), (int)($co['deliverables'][$dKey]['returnCount'] ?? 0));
                                }
                            }
                        }
                        // Preservar Notas de Prensa DOC_15
                        if (!empty($sCo['pressReleases']) && is_array($sCo['pressReleases'])) {
                            $co['pressReleases'] = is_array($co['pressReleases'] ?? null) ? $co['pressReleases'] : [];
                            $getPrTs = function ($p) {
                                return is_array($p) ? max((int)($p['updatedAt'] ?? 0), (int)($p['returnedAt'] ?? 0), (int)($p['publishedAt'] ?? 0), (int)($p['ceoValidatedAt'] ?? 0)) : 0;
                            };
                            foreach ($sCo['pressReleases'] as $ph => $sPr) {
                                if (!is_array($sPr)) continue;
                                $lPr = $co['pressReleases'][$ph] ?? null;
                                if (!$lPr || $getPrTs($sPr) > $getPrTs($lPr) || (($sPr['status'] ?? '') === 'RETURNED' && $getPrTs($sPr) >= $getPrTs($lPr))) {
                                    $co['pressReleases'][$ph] = $sPr;
                                }
                            }
                        }
                        // Preservar Nombre Social / Estatutos y Marca
                        $sNameTs = (int)($sCo['nameUpdatedAt'] ?? 0);
                        $lNameTs = (int)($co['nameUpdatedAt'] ?? 0);
                        if ($sNameTs > $lNameTs) {
                            if (!empty($sCo['name'])) $co['name'] = $sCo['name'];
                            if (isset($sCo['previousNames'])) $co['previousNames'] = $sCo['previousNames'];
                            $co['nameUpdatedAt'] = $sNameTs;
                        }
                        if (isset($sCo['nameChangeRequest']) && is_array($sCo['nameChangeRequest'])) {
                            $getNcrTs = function ($r) {
                                return is_array($r) ? max((int)($r['resolvedAt'] ?? 0), (int)($r['updatedAt'] ?? 0), (int)($r['requestedAt'] ?? 0), (int)($r['rejectedAt'] ?? 0), (int)($r['dismissedAt'] ?? 0)) : 0;
                            };
                            if (!isset($co['nameChangeRequest']) || $getNcrTs($sCo['nameChangeRequest']) >= $getNcrTs($co['nameChangeRequest'])) {
                                $co['nameChangeRequest'] = $sCo['nameChangeRequest'];
                            }
                        }
                        $sBrandTs = max((int)($sCo['brandUpdatedAt'] ?? 0), (int)($sCo['brandApproval']['updatedAt'] ?? 0));
                        $lBrandTs = max((int)($co['brandUpdatedAt'] ?? 0), (int)($co['brandApproval']['updatedAt'] ?? 0));
                        if ($sBrandTs > $lBrandTs) {
                            if (isset($sCo['brandApproval'])) $co['brandApproval'] = $sCo['brandApproval'];
                            if (isset($sCo['brandStatus'])) $co['brandStatus'] = $sCo['brandStatus'];
                            if (array_key_exists('logo', $sCo)) $co['logo'] = $sCo['logo'];
                            if (array_key_exists('slogan', $sCo)) $co['slogan'] = $sCo['slogan'];
                            $co['brandUpdatedAt'] = $sBrandTs;
                        }
                        // Preservar Buzón HR DOC_2
                        if (!empty($sCo['inactivityReports']) && is_array($sCo['inactivityReports'])) {
                            $hrMap = [];
                            foreach (($co['inactivityReports'] ?? []) as $h) {
                                if (is_array($h) && !empty($h['id'])) $hrMap[(string)$h['id']] = $h;
                            }
                            $getHrTs = function ($h) {
                                return max((int)($h['resolvedAt'] ?? 0), (int)($h['updatedAt'] ?? 0), (int)($h['warnedAt'] ?? 0), (int)($h['timestamp'] ?? 0));
                            };
                            foreach ($sCo['inactivityReports'] as $sH) {
                                if (!is_array($sH) || empty($sH['id'])) continue;
                                $hid = (string)$sH['id'];
                                if (!isset($hrMap[$hid]) || $getHrTs($sH) >= $getHrTs($hrMap[$hid])) {
                                    $hrMap[$hid] = $sH;
                                }
                            }
                            $co['inactivityReports'] = array_values($hrMap);
                        }
                        // Preservar solicitudes especiales DOC_13 resueltas por docente/CEO (LWW por id)
                        if (!empty($sCo['specialItemRequests']) && is_array($sCo['specialItemRequests'])) {
                            $coSpMap = [];
                            foreach (($co['specialItemRequests'] ?? []) as $cSp) {
                                if (is_array($cSp) && !empty($cSp['id'])) $coSpMap[(string)$cSp['id']] = $cSp;
                            }
                            $getSpTs = function ($r) {
                                return max((int)($r['resolvedAt'] ?? 0), (int)($r['updatedAt'] ?? 0), (int)($r['resubmittedAt'] ?? 0), (int)($r['rejectedAt'] ?? 0), (int)($r['approvedAt'] ?? 0), (int)($r['createdAt'] ?? 0));
                            };
                            foreach ($sCo['specialItemRequests'] as $sSp) {
                                if (!is_array($sSp) || empty($sSp['id'])) continue;
                                $spId = (string)$sSp['id'];
                                if (!isset($coSpMap[$spId]) || $getSpTs($sSp) >= $getSpTs($coSpMap[$spId])) {
                                    $coSpMap[$spId] = $sSp;
                                }
                            }
                            $co['specialItemRequests'] = array_values($coSpMap);
                        }
                        // Preservar tombstones contables deletedLedgerTxIds y filtrar ledger antes del recálculo
                        $sDelTx = is_array($sCo['deletedLedgerTxIds'] ?? null) ? $sCo['deletedLedgerTxIds'] : [];
                        $cDelTx = is_array($co['deletedLedgerTxIds'] ?? null) ? $co['deletedLedgerTxIds'] : [];
                        $mergedDelTx = array_values(array_unique(array_map('strval', array_merge($sDelTx, $cDelTx))));
                        if (!empty($mergedDelTx)) {
                            $co['deletedLedgerTxIds'] = $mergedDelTx;
                            $delSet = array_flip($mergedDelTx);
                            $co['ledger'] = array_values(array_filter(is_array($co['ledger'] ?? null) ? $co['ledger'] : [], function ($tx) use ($delSet) {
                                $tid = (string)($tx['id'] ?? $tx['tx_id'] ?? '');
                                return $tid === '' || !isset($delSet[$tid]);
                            }));
                        }
                        $clientResetNewer = ((int)($co['resetAt'] ?? 0) > (int)($sCo['resetAt'] ?? 0));
                        if (!$clientResetNewer && !empty($sCo['loginStats']) && is_array($sCo['loginStats'])) {
                            $co['loginStats'] = mergeLoginStatsArr($sCo['loginStats'], is_array($co['loginStats'] ?? null) ? $co['loginStats'] : []);
                        }
                        // Protección LWW por asignatura de calificaciones docentes (evita que un POST /api/state obsoleto pise notas más recientes)
                        if (!$clientResetNewer && !empty($sCo['grades']) && is_array($sCo['grades'])) {
                            $co['grades'] = is_array($co['grades'] ?? null) ? $co['grades'] : [];
                            foreach ($sCo['grades'] as $gSubj => $sG) {
                                if (!is_array($sG)) continue;
                                $iG = is_array($co['grades'][$gSubj] ?? null) ? $co['grades'][$gSubj] : null;
                                if (!$iG) {
                                    $co['grades'][$gSubj] = $sG;
                                } else {
                                    $sGTime = (int)($sG['updatedAt'] ?? 0);
                                    $iGTime = (int)($iG['updatedAt'] ?? 0);
                                    if ($sGTime > $iGTime) {
                                        $co['grades'][$gSubj] = $sG;
                                    }
                                }
                            }
                        }
                        if ($isTeacherAdmin && !$isCoord) {
                            $teacherSubjUpper = strtoupper(trim((string)($auth['role'] ?? '')));
                            if ($teacherSubjUpper !== '' && isset($co['grades']) && is_array($co['grades'])) {
                                $sGradesMap = is_array($sCo['grades'] ?? null) ? $sCo['grades'] : [];
                                foreach (array_keys($co['grades']) as $gSubjKey) {
                                    if (strtoupper((string)$gSubjKey) !== $teacherSubjUpper) {
                                        if (isset($sGradesMap[$gSubjKey])) {
                                            $co['grades'][$gSubjKey] = $sGradesMap[$gSubjKey];
                                        } else {
                                            unset($co['grades'][$gSubjKey]);
                                        }
                                    }
                                }
                            }
                        }
                        // Proteger unlockAllContracts y contractWindowOverrides (LWW por fase solo para Coordinación)
                        if (!$isCoord) {
                            if (array_key_exists('unlockAllContracts', $sCo)) {
                                $co['unlockAllContracts'] = $sCo['unlockAllContracts'];
                            } else {
                                unset($co['unlockAllContracts']);
                            }
                            if (array_key_exists('contractWindowOverrides', $sCo)) {
                                $co['contractWindowOverrides'] = $sCo['contractWindowOverrides'];
                            } else {
                                unset($co['contractWindowOverrides']);
                            }
                        } else {
                            $sCwo = (isset($sCo['contractWindowOverrides']) && is_array($sCo['contractWindowOverrides'])) ? $sCo['contractWindowOverrides'] : [];
                            $iCwo = (isset($co['contractWindowOverrides']) && is_array($co['contractWindowOverrides'])) ? $co['contractWindowOverrides'] : [];
                            $mergedCwo = [];
                            foreach (['I', 'II', 'III', 'IV'] as $phKey) {
                                $sOv = (isset($sCwo[$phKey]) && is_array($sCwo[$phKey])) ? $sCwo[$phKey] : null;
                                $iOv = (isset($iCwo[$phKey]) && is_array($iCwo[$phKey])) ? $iCwo[$phKey] : null;
                                if ($sOv && !$iOv) {
                                    $mergedCwo[$phKey] = $sOv;
                                } elseif ($iOv && !$sOv) {
                                    $mergedCwo[$phKey] = $iOv;
                                } elseif ($sOv && $iOv) {
                                    $sOvTs = max((int)($sOv['updatedAt'] ?? 0), (int)($sOv['reopenedAt'] ?? 0));
                                    $iOvTs = max((int)($iOv['updatedAt'] ?? 0), (int)($iOv['reopenedAt'] ?? 0));
                                    $mergedCwo[$phKey] = ($iOvTs >= $sOvTs) ? $iOv : $sOv;
                                }
                            }
                            $co['contractWindowOverrides'] = $mergedCwo;
                        }
                    }
                }
                if (!empty($aRow['vlt'])) {
                    $parsedVlt = is_string($aRow['vlt']) ? json_decode($aRow['vlt'], true) : $aRow['vlt'];
                    if (!empty($parsedVlt['code'])) {
                        $co['authVault'] = $parsedVlt;
                    }
                }
                if (!empty($aRow['ac']) && empty($co['accessCode'])) $co['accessCode'] = $aRow['ac'];
                if (!empty($aRow['au'])) $co['authUpdatedAt'] = (int)$aRow['au'];
            }
        } catch(\Exception $e) {}

        $now = (int)round(microtime(true) * 1000);
        $co['ledger'] = is_array($co['ledger'] ?? null) ? $co['ledger'] : [];
        $co['cart'] = is_array($co['cart'] ?? null) ? $co['cart'] : [];
        $co['orders'] = is_array($co['orders'] ?? null) ? $co['orders'] : [];

        $initialCap = isset($co['initialBalance']) && is_numeric($co['initialBalance']) ? (float)$co['initialBalance'] : 2400.0;
        $calcBalance = function(array $ledger) use ($initialCap): float {
            $initial = $initialCap;
            $seen = [];
            $deltaSum = 0.0;
            foreach ($ledger as $tx) {
                $id = (string)($tx['id'] ?? $tx['tx_id'] ?? '');
                if ($id === '' || isset($seen[$id])) continue;
                $seen[$id] = true;
                $d = (float)($tx['delta'] ?? 0);
                $deltaSum += $d;
            }
            return round($initial + $deltaSum, 2);
        };

        $rawRole = (string)($auth['role'] ?? '');
        $auxDept = trim((string)($co['auxRoleDept'] ?? ''));
        $effectiveRole = ($rawRole === 'AUXILIAR' && $auxDept !== '') ? $auxDept : $rawRole;
        if ($effectiveRole === 'OPERACIONES') $effectiveRole = 'OPERACIONES_IA';

        switch ($action) {
            case 'EXECUTE_PURCHASE':
                $items = !empty($inner['items']) && is_array($inner['items']) ? $inner['items'] : $co['cart'];
                if (empty($items)) {
                    rollbackQuietly($pdo);
                    http_response_code(400);
                    echo json_encode(['error' => 'EMPTY_CART']);
                    exit;
                }
                $totalPurchase = 0.0;
                $catPriceMap = [];
                $stCatRow = $pdo->query("SELECT json_extract(data, '$.catalog') AS cat FROM state WHERE id = 'current'")->fetch();
                $srvCat = ($stCatRow && !empty($stCatRow['cat'])) ? json_decode((string)$stCatRow['cat'], true) : [];
                if (is_array($srvCat)) {
                    foreach ($srvCat as $catIt) {
                        if (is_array($catIt) && !empty($catIt['id']) && isset($catIt['price']) && is_numeric($catIt['price'])) {
                            $catPriceMap[(string)$catIt['id']] = (float)$catIt['price'];
                        }
                    }
                }
                foreach ($items as &$it) {
                    $itId = (string)($it['id'] ?? '');
                    if ($itId !== '' && isset($catPriceMap[$itId])) {
                        $it['price'] = $catPriceMap[$itId];
                    }
                    $p = (float)($it['price'] ?? 0);
                    $q = (int)($it['qty'] ?? 1);
                    if ($p < 0 || $q < 1) {
                        rollbackQuietly($pdo);
                        http_response_code(400);
                        echo json_encode(['error' => 'INVALID_ITEM_VALUES']);
                        exit;
                    }
                    $totalPurchase += round($p * $q, 2);
                }
                unset($it);
                $curBal = $calcBalance($co['ledger']);
                if ($curBal <= 0 || $curBal < $totalPurchase) {
                    rollbackQuietly($pdo);
                    http_response_code(400);
                    echo json_encode([
                        'error' => 'INSUFFICIENT_FUNDS',
                        'message' => $curBal <= 0 ? 'Empresa bloqueada en números rojos (saldo <= 0 €v).' : 'Saldo insuficiente para completar la compra.',
                        'currentBalance' => $curBal,
                        'required' => $totalPurchase
                    ]);
                    exit;
                }
                $orderId = (string)($inner['orderId'] ?? ('ORD-' . substr((string)$now, -4)));
                $txId = 'TX-' . strtoupper(base_convert((string)$now, 10, 36)) . '-' . strtoupper(substr(md5(uniqid()), 0, 4));
                $concept = (string)($inner['concept'] ?? ("Compra Catálogo (" . count($items) . " ítems) - Pedido #" . $orderId));
                array_unshift($co['ledger'], [
                    'id' => $txId,
                    'tx_id' => $txId,
                    'date' => date('d/m/Y, H:i:s'),
                    'concept' => $concept,
                    'dept' => $inner['dept'] ?? 'TECNICO',
                    'delta' => -$totalPurchase,
                    'timestamp' => $now,
                    'orderId' => $orderId
                ]);
                array_unshift($co['orders'], [
                    'id' => $orderId,
                    'items' => $items,
                    'total' => $totalPurchase,
                    'date' => date('c'),
                    'status' => 'ENTREGADO'
                ]);
                $co['cart'] = [];
                break;

            case 'ADD_LEDGER_TX':
                $delta = round((float)($inner['delta'] ?? 0), 2);
                if (empty($auth['isCoordinator'])) {
                    if ($delta > 0) {
                        rollbackQuietly($pdo);
                        http_response_code(403);
                        echo json_encode(['error' => 'UNAUTHORIZED_LEDGER_CREDIT', 'message' => 'Solo Coordinación puede abonar capital en Ledger.'], JSON_UNESCAPED_UNICODE);
                        exit;
                    }
                    if ($delta < 0) {
                        $curBal = $calcBalance($co['ledger']);
                        if ($curBal <= 0) {
                            rollbackQuietly($pdo);
                            http_response_code(400);
                            echo json_encode([
                                'error' => 'INSUFFICIENT_FUNDS',
                                'message' => 'Empresa bloqueada en números rojos (saldo <= 0 €v).',
                                'currentBalance' => $curBal
                            ]);
                            exit;
                        }
                    }
                }
                $txId = (string)($inner['txId'] ?? ('TX-' . strtoupper(base_convert((string)$now, 10, 36)) . '-' . strtoupper(substr(md5(uniqid()), 0, 4))));
                array_unshift($co['ledger'], [
                    'id' => $txId,
                    'tx_id' => $txId,
                    'date' => date('d/m/Y, H:i:s'),
                    'concept' => $inner['concept'] ?? 'Ajuste financiero',
                    'dept' => $inner['dept'] ?? 'FINANZAS',
                    'delta' => $delta,
                    'timestamp' => $now
                ]);
                break;

            case 'RECORD_REAL_SPEND':
            case 'EXECUTE_PHYSICAL_ORDER':
                if ($effectiveRole !== 'OPERACIONES_IA' && empty($auth['isAdmin']) && empty($auth['isCoordinator'])) {
                    rollbackQuietly($pdo);
                    http_response_code(403);
                    echo json_encode(['error' => 'FORBIDDEN_ROLE', 'message' => 'Acceso restringido: Solo Operaciones o Administrador puede registrar compras físicas reales.']);
                    exit;
                }
                if (!empty($inner['realCosts']) && is_array($inner['realCosts'])) {
                    $co['realCosts'] = is_array($co['realCosts'] ?? null) ? $co['realCosts'] : [];
                    foreach ($inner['realCosts'] as $rc) {
                        $co['realCosts'][] = $rc;
                    }
                }
                if (!empty($inner['orderId'])) {
                    $co['orders'] = is_array($co['orders'] ?? null) ? $co['orders'] : [];
                    $executedIndices = is_array($inner['executedIndices'] ?? null) ? array_map('intval', $inner['executedIndices']) : null;
                    $chargeEurV = 0.0;
                    foreach ($co['orders'] as &$ord) {
                        if ((string)($ord['id'] ?? '') === (string)($inner['orderId'])) {
                            $itemsArr = is_array($ord['items'] ?? null) ? $ord['items'] : [];
                            $allDone = true;
                            foreach ($itemsArr as $idx => &$it) {
                                if (!empty($it['executed'])) continue;
                                if ($executedIndices === null || in_array((int)$idx, $executedIndices, true)) {
                                    $it['executed'] = true;
                                    $chargeEurV += ((float)($it['price'] ?? 0)) * ((float)($it['qty'] ?? 1));
                                } else {
                                    $allDone = false;
                                }
                            }
                            unset($it);
                            $ord['items'] = $itemsArr;
                            $ord['status'] = $allDone ? 'EJECUTADO' : ($ord['status'] ?? 'APROBADO_FINANZAS');
                            if (!$allDone) $ord['partialExecuted'] = true;
                            $ord['updatedAt'] = $now;
                        }
                    }
                    unset($ord);
                    if ($chargeEurV > 0 && (!$isTeacherAdmin || empty($inner['skipLedger']))) {
                        $co['ledger'] = is_array($co['ledger'] ?? null) ? $co['ledger'] : [];
                        $txId = 'TX-' . $now . '-' . substr(md5((string)$inner['orderId'] . $now), 0, 5);
                        array_unshift($co['ledger'], [
                            'id' => $txId,
                            'tx_id' => $txId,
                            'date' => date('d/m/Y, H:i:s'),
                            'concept' => 'Recepción física Orden #' . $inner['orderId'],
                            'dept' => 'OPERACIONES_IA',
                            'delta' => -round($chargeEurV, 2),
                            'timestamp' => $now
                        ]);
                    }
                }
                break;

            case 'UPDATE_MARKETING':
                $co['marketingCampaigns'] = is_array($co['marketingCampaigns'] ?? null) ? $co['marketingCampaigns'] : [];
                $mktPackages = [
                    'MK-SAT' => ['price' => 200, 'actions' => 3],
                    'MK-TRA' => ['price' => 300, 'actions' => 3],
                    'MK-HYB' => ['price' => 375, 'actions' => 4],
                    'MK-SUP' => ['price' => 550, 'actions' => 6]
                ];
                if (!empty($inner['campaign'])) {
                    $curBal = $calcBalance($co['ledger']);
                    if ($curBal <= 0) {
                        rollbackQuietly($pdo);
                        http_response_code(400);
                        echo json_encode([
                            'error' => 'INSUFFICIENT_FUNDS',
                            'message' => 'Empresa bloqueada en números rojos (saldo <= 0 €v).',
                            'currentBalance' => $curBal
                        ]);
                        exit;
                    }
                    $camp = $inner['campaign'];
                    if (isset($camp['packageId'], $mktPackages[$camp['packageId']])) {
                        $camp['price'] = $mktPackages[$camp['packageId']]['price'];
                        $camp['totalActions'] = $mktPackages[$camp['packageId']]['actions'];
                    }
                    $campIdStr = (string)($camp['id'] ?? '');
                    $foundCampIdx = -1;
                    if ($campIdStr !== '') {
                        foreach ($co['marketingCampaigns'] as $cIdx => $existingCamp) {
                            if ((string)($existingCamp['id'] ?? '') === $campIdStr) {
                                $foundCampIdx = $cIdx;
                                break;
                            }
                        }
                    }
                    if ($foundCampIdx >= 0) {
                        $co['marketingCampaigns'][$foundCampIdx] = array_merge($co['marketingCampaigns'][$foundCampIdx], $camp);
                    } else {
                        if (empty($auth['isTeacher']) && empty($auth['isCoordinator'])) {
                            $camp['status'] = 'PENDIENTE_FINANZAS';
                        }
                        array_unshift($co['marketingCampaigns'], $camp);
                    }
                }
                if (!empty($inner['actionItem']) && !empty($inner['campaignId'])) {
                    $incomingItem = $inner['actionItem'];
                    $incomingId = (string)($incomingItem['id'] ?? '');
                    $isCeoOrCoordMkt = ($effectiveRole === 'CEO' || !empty($auth['isCoordinator']) || !empty($auth['isAdmin']));
                    if (!$isCeoOrCoordMkt || empty($incomingItem['status'])) {
                        $incomingItem['status'] = 'PENDIENTE_CEO';
                    }
                    foreach ($co['marketingCampaigns'] as &$c) {
                        if ((string)($c['id'] ?? '') === (string)($inner['campaignId'])) {
                            $c['executedActions'] = is_array($c['executedActions'] ?? null) ? $c['executedActions'] : [];
                            $totalAllowedMkt = (int)($c['totalActions'] ?? 3);
                            $updated = false;
                            if ($incomingId !== '') {
                                foreach ($c['executedActions'] as &$exAct) {
                                    if ((string)($exAct['id'] ?? '') === $incomingId) {
                                        $exTs = max((int)($exAct['resubmittedAt'] ?? 0), (int)($exAct['reviewedAt'] ?? 0), (int)($exAct['updatedAt'] ?? 0));
                                        $inTs = max((int)($incomingItem['resubmittedAt'] ?? 0), (int)($incomingItem['reviewedAt'] ?? 0), (int)($incomingItem['updatedAt'] ?? 0));
                                        if ($inTs === 0 || $inTs >= $exTs) {
                                            $exAct = array_merge($exAct, $incomingItem);
                                            if (($exAct['status'] ?? '') === 'PENDIENTE_CEO') {
                                                $resubTs = max($now, (int)($exAct['reviewedAt'] ?? 0) + 1);
                                                $exAct['resubmittedAt'] = $resubTs;
                                                $exAct['updatedAt'] = $resubTs;
                                                $exAct['feedback'] = '';
                                                $exAct['returnDriveUrl'] = '';
                                                $c['updatedAt'] = $resubTs;
                                            } else {
                                                $c['updatedAt'] = $now;
                                            }
                                        }
                                        $updated = true;
                                        break;
                                    }
                                }
                                unset($exAct);
                            }
                            if (!$updated) {
                                if (count($c['executedActions']) >= $totalAllowedMkt) {
                                    rollbackQuietly($pdo);
                                    http_response_code(400);
                                    echo json_encode(['error' => 'CAMPAIGN_QUOTA_EXCEEDED', 'message' => 'Cupo de acciones publicitarias agotado para este paquete.']);
                                    exit;
                                }
                                $c['executedActions'][] = $incomingItem;
                                $c['updatedAt'] = $now;
                            }
                        }
                    }
                    unset($c);
                }
                if (!empty($inner['decideAction']) && is_array($inner['decideAction'])) {
                    if ($effectiveRole !== 'CEO' && empty($auth['isCoordinator']) && empty($auth['isAdmin'])) {
                        rollbackQuietly($pdo);
                        http_response_code(403);
                        echo json_encode(['error' => 'UNAUTHORIZED_ROLE', 'message' => 'Solo el CEO o Docente puede validar o devolver acciones publicitarias.']);
                        exit;
                    }
                    $da = $inner['decideAction'];
                    $campIdDa = (string)($da['campId'] ?? '');
                    $actIdDa = (string)($da['actId'] ?? '');
                    $approvedDa = !empty($da['approved']);
                    foreach ($co['marketingCampaigns'] as &$c) {
                        if ((string)($c['id'] ?? '') === $campIdDa && is_array($c['executedActions'] ?? null)) {
                            foreach ($c['executedActions'] as &$exAct) {
                                if ((string)($exAct['id'] ?? '') === $actIdDa) {
                                    $revTs = max($now, (int)($exAct['resubmittedAt'] ?? 0) + 1);
                                    $exAct['status'] = $approvedDa ? 'VALIDADO_CEO' : 'RECHAZADO_CEO';
                                    $exAct['reviewedAt'] = $revTs;
                                    $exAct['updatedAt'] = $revTs;
                                    $exAct['feedback'] = $approvedDa ? '' : (string)($da['feedback'] ?? 'Revisión requerida por CEO');
                                    $exAct['returnDriveUrl'] = $approvedDa ? '' : (string)($da['returnDriveUrl'] ?? '');
                                    $c['updatedAt'] = $revTs;
                                    break;
                                }
                            }
                            unset($exAct);
                        }
                    }
                    unset($c);
                }
                break;

            case 'SUBMIT_DELIVERABLE':
                $co['deliverables'] = is_array($co['deliverables'] ?? null) ? $co['deliverables'] : [];
                $rawKey = trim((string)($inner['key'] ?? $inner['docKey'] ?? $inner['docType'] ?? ''));
                if ($rawKey !== '') {
                    $driveUrl = trim((string)($inner['driveUrl'] ?? $inner['url'] ?? ''));
                    $isAdminOverride = !empty($auth['isCoordinator']) || !empty($auth['isAdmin']);
                    $reqDelivStatus = trim((string)($inner['status'] ?? ''));
                    if ($isAdminOverride) {
                        $status = 'DELIVERED_TO_TEACHER';
                    } elseif ($effectiveRole === 'CEO' && $reqDelivStatus === 'DELIVERED_TO_TEACHER') {
                        $status = 'DELIVERED_TO_TEACHER';
                    } else {
                        $status = 'SUBMITTED_TO_CEO';
                    }
                    $returnReasonId = null;
                    $returnReason = null;

                    $existingDoc = is_array($co['deliverables'][$rawKey] ?? null) ? $co['deliverables'][$rawKey] : [];
                    $existingHistory = is_array($existingDoc['history'] ?? null) ? $existingDoc['history'] : [];
                    $lastWorkshopCheckAt = $existingDoc['lastWorkshopCheckAt'] ?? null;
                    $prevTeacherReturned = !empty($existingDoc['returnByTeacher']) || !empty($existingDoc['wasTeacherReturned']);
                    $prevTeacherRole = $existingDoc['returnByTeacherRole'] ?? null;

                    if ($rawKey === 'hoja_taller_fyq') {
                        $reqStatus = trim((string)($inner['status'] ?? ''));
                        $validWorkshop = ['DRAFT_TECNICO', 'EN_TALLER_OPERARIO', 'DEVUELTO_A_TECNICO', 'CEO_REVISION', 'SUBMITTED_TO_CEO', 'DELIVERED_TO_TEACHER'];
                        if (in_array($reqStatus, $validWorkshop, true)) {
                            $status = $reqStatus;
                        } elseif ($isAdminOverride) {
                            $status = 'DELIVERED_TO_TEACHER';
                        } else {
                            $status = 'EN_TALLER_OPERARIO';
                        }
                        $returnReasonId = $inner['returnReasonId'] ?? null;
                        $returnReason = $inner['returnReason'] ?? null;
                        if (is_array($inner['history'] ?? null)) {
                            $histById = [];
                            foreach ($existingHistory as $ev) {
                                if (is_array($ev) && !empty($ev['id'])) $histById[(string)$ev['id']] = $ev;
                            }
                            foreach ($inner['history'] as $ev) {
                                if (is_array($ev) && !empty($ev['id'])) $histById[(string)$ev['id']] = $ev;
                            }
                            $existingHistory = array_values($histById);
                        }
                        if (!empty($inner['lastWorkshopCheckAt'])) {
                            $lastWorkshopCheckAt = (string)$inner['lastWorkshopCheckAt'];
                        }
                    }

                    $prevDocMs = parseMsTimestamp($co['deliverables'][$rawKey]['updatedAt'] ?? 0);
                    $monoDelivIso = isoMsNow($prevDocMs + 1);
                    $newDelivObj = [
                        'driveUrl' => $driveUrl,
                        'status' => $status,
                        'returnReasonId' => $returnReasonId,
                        'returnReason' => $returnReason,
                        'returnDriveUrl' => $inner['returnDriveUrl'] ?? null,
                        'returnByTeacher' => !empty($inner['returnByTeacher']),
                        'returnCount' => (int)($existingDoc['returnCount'] ?? 0),
                        'updatedAt' => $monoDelivIso
                    ];
                    if (!empty($existingDoc['firstDeliveredAt'])) {
                        $newDelivObj['firstDeliveredAt'] = $existingDoc['firstDeliveredAt'];
                    } elseif ($status === 'DELIVERED_TO_TEACHER') {
                        $newDelivObj['firstDeliveredAt'] = $monoDelivIso;
                    }
                    if ($status === 'DELIVERED_TO_TEACHER' && (!empty($inner['resubmittedAfterTeacherReturn']) || $prevTeacherReturned)) {
                        $newDelivObj['resubmittedAfterTeacherReturn'] = true;
                        $newDelivObj['resubmittedAt'] = !empty($inner['resubmittedAt']) ? (string)$inner['resubmittedAt'] : $monoDelivIso;
                    } elseif ($status === 'SUBMITTED_TO_CEO' && (!empty($inner['wasTeacherReturned']) || $prevTeacherReturned)) {
                        $newDelivObj['wasTeacherReturned'] = true;
                        $tRole = trim((string)($inner['returnByTeacherRole'] ?? $prevTeacherRole ?? ''));
                        if ($tRole !== '') {
                            $newDelivObj['returnByTeacherRole'] = $tRole;
                        }
                    }
                    if ($rawKey === 'hoja_taller_fyq') {
                        $newDelivObj['history'] = $existingHistory;
                        if ($lastWorkshopCheckAt) {
                            $newDelivObj['lastWorkshopCheckAt'] = $lastWorkshopCheckAt;
                        }
                    }
                    $co['deliverables'][$rawKey] = $newDelivObj;
                }
                break;

            case 'CEO_REVIEW_DELIVERABLE':
                if ($effectiveRole !== 'CEO' && empty($auth['isCoordinator']) && empty($auth['isAdmin'])) {
                    rollbackQuietly($pdo);
                    http_response_code(403);
                    echo json_encode(['error' => 'UNAUTHORIZED_ROLE', 'message' => 'Solo el CEO o Coordinación puede supervisar entregables.']);
                    exit;
                }
                $rawKey = trim((string)($inner['key'] ?? $inner['docKey'] ?? $inner['docType'] ?? ''));
                $co['deliverables'] = is_array($co['deliverables'] ?? null) ? $co['deliverables'] : [];
                if ($rawKey === '' || !isset($co['deliverables'][$rawKey])) {
                    rollbackQuietly($pdo);
                    http_response_code(404);
                    echo json_encode(['error' => 'DELIVERABLE_NOT_FOUND']);
                    exit;
                }
                $currentDoc = &$co['deliverables'][$rawKey];
                $prevDocMs = is_array($currentDoc) ? parseMsTimestamp($currentDoc['updatedAt'] ?? 0) : 0;
                $monoIso = isoMsNow($prevDocMs + 1);
                $rawSubAction = (string)($inner['ceoAction'] ?? $inner['subAction'] ?? $inner['action'] ?? '');
                $subAction = strtoupper(trim($rawSubAction === 'CEO_REVIEW_DELIVERABLE' ? '' : $rawSubAction));
                if ($subAction === 'APPROVE') {
                    $cameFromTeacher = (is_array($currentDoc) && (!empty($currentDoc['returnByTeacher']) || !empty($currentDoc['wasTeacherReturned'])))
                        || !empty($inner['resubmittedAfterTeacherReturn']);
                    if (is_string($currentDoc)) {
                        $currentDoc = ['driveUrl' => $currentDoc, 'status' => 'DELIVERED_TO_TEACHER', 'updatedAt' => $monoIso];
                    } else {
                        $currentDoc['status'] = 'DELIVERED_TO_TEACHER';
                        if (empty($currentDoc['firstDeliveredAt'])) {
                            $currentDoc['firstDeliveredAt'] = $monoIso;
                        }
                        unset($currentDoc['returnReasonId'], $currentDoc['returnReason'], $currentDoc['returnDriveUrl'], $currentDoc['returnByTeacher'], $currentDoc['returnByTeacherRole'], $currentDoc['wasTeacherReturned']);
                        $currentDoc['updatedAt'] = $monoIso;
                    }
                    if ($cameFromTeacher) {
                        $currentDoc['resubmittedAfterTeacherReturn'] = true;
                        $currentDoc['resubmittedAt'] = $monoIso;
                    }
                    if ($rawKey === 'hoja_taller_fyq' && is_array($inner['history'] ?? null)) {
                        $histById = [];
                        foreach ((is_array($currentDoc['history'] ?? null) ? $currentDoc['history'] : []) as $ev) {
                            if (is_array($ev) && !empty($ev['id'])) $histById[(string)$ev['id']] = $ev;
                        }
                        foreach ($inner['history'] as $ev) {
                            if (is_array($ev) && !empty($ev['id'])) $histById[(string)$ev['id']] = $ev;
                        }
                        $currentDoc['history'] = array_values($histById);
                    }
                } elseif ($subAction === 'RESUBMIT_TO_TEACHER') {
                    $newUrl = trim((string)($inner['driveUrl'] ?? ''));
                    if (is_string($currentDoc)) {
                        $currentDoc = [
                            'driveUrl' => $newUrl !== '' ? $newUrl : $currentDoc,
                            'status' => 'DELIVERED_TO_TEACHER',
                            'resubmittedAfterTeacherReturn' => true,
                            'resubmittedAt' => $monoIso,
                            'updatedAt' => $monoIso
                        ];
                    } else {
                        if ($newUrl !== '') {
                            $currentDoc['driveUrl'] = $newUrl;
                        }
                        $currentDoc['status'] = 'DELIVERED_TO_TEACHER';
                        if (empty($currentDoc['firstDeliveredAt'])) {
                            $currentDoc['firstDeliveredAt'] = $monoIso;
                        }
                        $currentDoc['resubmittedAfterTeacherReturn'] = true;
                        $currentDoc['resubmittedAt'] = $monoIso;
                        $currentDoc['updatedAt'] = $monoIso;
                        unset($currentDoc['returnReasonId'], $currentDoc['returnReason'], $currentDoc['returnDriveUrl'], $currentDoc['returnByTeacher'], $currentDoc['returnByTeacherRole'], $currentDoc['wasTeacherReturned']);
                    }
                    if ($rawKey === 'hoja_taller_fyq' && is_array($inner['history'] ?? null)) {
                        $histById = [];
                        foreach ((is_array($currentDoc['history'] ?? null) ? $currentDoc['history'] : []) as $ev) {
                            if (is_array($ev) && !empty($ev['id'])) $histById[(string)$ev['id']] = $ev;
                        }
                        foreach ($inner['history'] as $ev) {
                            if (is_array($ev) && !empty($ev['id'])) $histById[(string)$ev['id']] = $ev;
                        }
                        $currentDoc['history'] = array_values($histById);
                    }
                } elseif ($subAction === 'RETURN') {
                    $reasonId = trim((string)($inner['reasonId'] ?? ''));
                    $reasonText = trim((string)($inner['reasonText'] ?? $inner['reason'] ?? $reasonId));
                    $retDriveUrl = trim((string)($inner['returnDriveUrl'] ?? ''));
                    if (is_string($currentDoc)) {
                        $currentDoc = [
                            'driveUrl' => $currentDoc,
                            'status' => 'CEO_REVISION',
                            'returnReasonId' => $reasonId,
                            'returnReason' => $reasonText,
                            'returnDriveUrl' => $retDriveUrl ?: null,
                            'returnByTeacher' => false,
                            'updatedAt' => $monoIso
                        ];
                    } else {
                        $currentDoc['status'] = 'CEO_REVISION';
                        $currentDoc['returnReasonId'] = $reasonId;
                        $currentDoc['returnReason'] = $reasonText;
                        if ($retDriveUrl) {
                            $currentDoc['returnDriveUrl'] = $retDriveUrl;
                        }
                        unset($currentDoc['returnByTeacher'], $currentDoc['returnByTeacherRole'], $currentDoc['wasTeacherReturned']);
                        $currentDoc['updatedAt'] = $monoIso;
                    }
                    if ($rawKey === 'hoja_taller_fyq' && is_array($inner['history'] ?? null)) {
                        $histById = [];
                        foreach ((is_array($currentDoc['history'] ?? null) ? $currentDoc['history'] : []) as $ev) {
                            if (is_array($ev) && !empty($ev['id'])) $histById[(string)$ev['id']] = $ev;
                        }
                        foreach ($inner['history'] as $ev) {
                            if (is_array($ev) && !empty($ev['id'])) $histById[(string)$ev['id']] = $ev;
                        }
                        $currentDoc['history'] = array_values($histById);
                    }
                } else {
                    rollbackQuietly($pdo);
                    http_response_code(400);
                    echo json_encode(['error' => 'INVALID_REVIEW_ACTION']);
                    exit;
                }
                break;

            case 'DOCENTE_REVIEW_DELIVERABLE':
                if (empty($auth['isAdmin']) && empty($auth['isCoordinator'])) {
                    rollbackQuietly($pdo);
                    http_response_code(403);
                    echo json_encode(['error' => 'UNAUTHORIZED_ROLE', 'message' => 'Solo el profesorado o Coordinación puede devolver entregables.']);
                    exit;
                }
                $rawKey = trim((string)($inner['key'] ?? $inner['docKey'] ?? $inner['docType'] ?? ''));
                if ($rawKey === '') {
                    rollbackQuietly($pdo);
                    http_response_code(400);
                    echo json_encode(['error' => 'MISSING_DELIVERABLE_KEY', 'message' => 'Falta la clave del entregable.']);
                    exit;
                }
                $co['deliverables'] = is_array($co['deliverables'] ?? null) ? $co['deliverables'] : [];
                $currentDoc = $co['deliverables'][$rawKey] ?? null;
                $reasonId = trim((string)($inner['reasonId'] ?? ''));
                $reasonText = trim((string)($inner['reasonText'] ?? $inner['reason'] ?? $reasonId));
                $driveUrl = is_array($currentDoc) ? ($currentDoc['driveUrl'] ?? '') : (string)$currentDoc;

                $prevDocMs = is_array($currentDoc) ? parseMsTimestamp($currentDoc['updatedAt'] ?? 0) : 0;
                $returnDriveUrl = trim((string)($inner['returnDriveUrl'] ?? ''));
                $returnByTeacherRole = trim((string)($inner['returnByTeacherRole'] ?? $auth['role'] ?? 'DOCENTE'));
                $preservedDoc = [
                    'driveUrl' => $driveUrl,
                    'status' => 'CEO_REVISION',
                    'returnReasonId' => $reasonId,
                    'returnReason' => $reasonText,
                    'returnDriveUrl' => !empty($returnDriveUrl) ? $returnDriveUrl : null,
                    'returnByTeacher' => true,
                    'returnByTeacherRole' => $returnByTeacherRole !== '' ? $returnByTeacherRole : 'DOCENTE',
                    'returnCount' => ((int)(is_array($currentDoc) ? ($currentDoc['returnCount'] ?? 0) : 0)) + 1,
                    'updatedAt' => isoMsNow($prevDocMs + 1)
                ];
                if (is_array($currentDoc)) {
                    if (!empty($currentDoc['firstDeliveredAt'])) $preservedDoc['firstDeliveredAt'] = $currentDoc['firstDeliveredAt'];
                    if (is_array($currentDoc['history'] ?? null)) $preservedDoc['history'] = $currentDoc['history'];
                    if (!empty($currentDoc['lastWorkshopCheckAt'])) $preservedDoc['lastWorkshopCheckAt'] = $currentDoc['lastWorkshopCheckAt'];
                }
                $co['deliverables'][$rawKey] = $preservedDoc;
                break;

            case 'COORDINATOR_DECIDE_BRAND':
                if (empty($auth['isCoordinator'])) {
                    rollbackQuietly($pdo);
                    http_response_code(403);
                    echo json_encode(['error' => 'UNAUTHORIZED_ROLE', 'message' => 'Solo Coordinación puede validar marcas.']);
                    exit;
                }
                $approved = !empty($inner['approved']);
                $co['brandUpdatedAt'] = $now;
                if ($approved) {
                    $incSlogan = trim((string)($inner['officialSlogan'] ?? ''));
                    $pendingSl = trim((string)($co['pendingSlogan'] ?? ($co['brandApproval']['pendingSlogan'] ?? '')));
                    $currSlogan = trim((string)($co['slogan'] ?? ''));
                    $co['slogan'] = $incSlogan !== '' ? $incSlogan : ($pendingSl !== '' ? $pendingSl : $currSlogan);
                    if (array_key_exists('logo', $inner) && $inner['logo']) {
                        $co['logo'] = $inner['logo'];
                    } elseif (!empty($co['brandApproval']['pendingLogo'])) {
                        $co['logo'] = $co['brandApproval']['pendingLogo'];
                    }
                    $co['mission'] = $co['pendingMission'] ?? ($co['valueProposition'] ?? ($co['mission'] ?? ''));
                    $co['valueProposition'] = $co['mission'];
                    unset($co['pendingSlogan'], $co['pendingMission']);
                    $co['brandStatus'] = 'APPROVED';
                    if (isset($co['brandApproval']) && is_array($co['brandApproval'])) {
                        $co['brandApproval']['status'] = 'APROBADO';
                        $co['brandApproval']['pendingLogo'] = null;
                        $co['brandApproval']['pendingSlogan'] = '';
                        $co['brandApproval']['feedback'] = '';
                        $co['brandApproval']['updatedAt'] = $now;
                    }
                } else {
                    unset($co['pendingSlogan'], $co['pendingMission']);
                    $co['brandStatus'] = 'REJECTED';
                    $rejReason = trim((string)($inner['reason'] ?? ''));
                    $rejDrive = trim((string)($inner['returnDriveUrl'] ?? ''));
                    if (isset($co['brandApproval']) && is_array($co['brandApproval'])) {
                        $co['brandApproval']['status'] = 'RECHAZADO';
                        $co['brandApproval']['updatedAt'] = $now;
                        unset($co['brandApproval']['pendingSlogan']);
                        if ($rejReason !== '') {
                            $co['brandApproval']['feedback'] = $rejReason;
                        } elseif (empty($co['brandApproval']['feedback'])) {
                            $co['brandApproval']['feedback'] = 'Propuesta de marca rechazada por Coordinación.';
                        }
                        if ($rejDrive !== '') {
                            $co['brandApproval']['returnDriveUrl'] = $rejDrive;
                        }
                    }
                }
                break;

            case 'VOTE_MOTION':
                $motionId = trim((string)($inner['id'] ?? $inner['motionId'] ?? ''));
                $voteValue = trim((string)($inner['vote'] ?? ''));
                $validVotes = ['A_FAVOR', 'EN_CONTRA', 'NO_ESTOY_SEGURO'];
                if (!in_array($voteValue, $validVotes, true)) {
                    rollbackQuietly($pdo);
                    http_response_code(400);
                    echo json_encode(['error' => 'INVALID_VOTE_VALUE', 'allowed' => $validVotes]);
                    exit;
                }
                $co['votingMotions'] = is_array($co['votingMotions'] ?? null) ? $co['votingMotions'] : [];
                foreach ($co['votingMotions'] as &$m) {
                    if (($m['id'] ?? '') === $motionId) {
                        if (!isset($m['votes']) || !is_array($m['votes'])) {
                            $m['votes'] = [];
                        }
                        $roleKey = $rawRole ?: 'ESTUDIANTE';
                        $m['votes'][$roleKey] = $voteValue;
                        break;
                    }
                }
                unset($m);
                break;

            case 'REQUEST_AUX_ROLE':
                $reqDept = strtoupper(trim((string)($inner['dept'] ?? '')));
                $reqPin = trim((string)($inner['pin'] ?? ''));
                $allowedDepts = ['CEO', 'TECNICO', 'FINANZAS', 'MARKETING', 'OPERACIONES_IA'];
                if (!in_array($reqDept, $allowedDepts, true)) {
                    rollbackQuietly($pdo);
                    http_response_code(400);
                    echo json_encode(['error' => 'INVALID_DEPT', 'message' => 'Departamento auxiliar no válido.']);
                    exit;
                }
                if (!preg_match('/^\d{4}$/', $reqPin)) {
                    rollbackQuietly($pdo);
                    http_response_code(400);
                    echo json_encode(['error' => 'INVALID_PIN', 'message' => 'El PIN debe tener 4 dígitos.']);
                    exit;
                }
                $co['auxRoleRequest'] = [
                    'status' => 'PENDIENTE',
                    'dept' => $reqDept,
                    'pin' => $reqPin,
                    'date' => (string)($inner['date'] ?? date('d/m/Y, H:i:s')),
                    'updatedAt' => $now
                ];
                break;

            case 'GENERIC_PATCH':
                $allowed = ['slogan', 'valueProposition', 'cart', 'votingMotions', 'flightTests', 'bom', 'pendingSlogan', 'pendingMission', 'executiveResolutions'];
                foreach ($allowed as $k) {
                    if (isset($inner[$k])) {
                        $co[$k] = $inner[$k];
                    }
                }
                break;

            case 'SET_CONTRACT_WINDOW_OVERRIDE':
                if (!$isCoord) {
                    rollbackQuietly($pdo);
                    http_response_code(403);
                    echo json_encode(['error' => 'COORD_ONLY', 'message' => 'Solo Coordinación puede reabrir o cerrar prórrogas de contratos.']);
                    exit;
                }
                $ph = strtoupper(trim((string)($inner['phase'] ?? '')));
                if (!in_array($ph, ['I', 'II', 'III', 'IV'], true)) {
                    rollbackQuietly($pdo);
                    http_response_code(400);
                    echo json_encode(['error' => 'INVALID_PHASE', 'message' => 'Fase de contrato no válida.']);
                    exit;
                }
                $currCwo = (isset($co['contractWindowOverrides']) && is_array($co['contractWindowOverrides']))
                    ? $co['contractWindowOverrides']
                    : [];
                $cleanCwo = [];
                foreach (['I', 'II', 'III', 'IV'] as $validPh) {
                    if (isset($currCwo[$validPh]) && is_array($currCwo[$validPh])) {
                        $cleanCwo[$validPh] = $currCwo[$validPh];
                    }
                }
                $until = (int)($inner['until'] ?? 0);
                $bypassBudget = !empty($inner['bypassBudget']);
                $revoke = !empty($inner['revoke']) || $until <= 0;
                $coordActor = (string)($auth['role'] ?? 'COORD');
                if ($revoke) {
                    $cleanCwo[$ph] = [
                        'until' => 0,
                        'bypassBudget' => false,
                        'updatedAt' => $now,
                        'revokedBy' => $coordActor
                    ];
                } else {
                    $cleanCwo[$ph] = [
                        'until' => $until,
                        'bypassBudget' => $bypassBudget,
                        'reopenedAt' => $now,
                        'reopenedBy' => $coordActor,
                        'updatedAt' => $now
                    ];
                }
                $co['contractWindowOverrides'] = $cleanCwo;

                if (!$revoke && isset($inner['notification']) && is_array($inner['notification']) && !empty($inner['notification']['message'])) {
                    $notifArr = is_array($co['notifications'] ?? null) ? $co['notifications'] : [];
                    $notifId = (string)($inner['notification']['id'] ?? ('NOTIF-' . $now . '-' . substr(md5($cid . $ph . $until), 0, 5)));
                    $alreadyExists = false;
                    foreach ($notifArr as $existingN) {
                        if (is_array($existingN) && (string)($existingN['id'] ?? '') === $notifId) {
                            $alreadyExists = true;
                            break;
                        }
                    }
                    if (!$alreadyExists) {
                        array_unshift($notifArr, [
                            'id' => $notifId,
                            'role' => 'CEO',
                            'message' => (string)$inner['notification']['message'],
                            'type' => (string)($inner['notification']['type'] ?? 'success'),
                            'date' => (string)($inner['notification']['date'] ?? date('d/m/Y, H:i:s')),
                            'read' => false,
                            'updatedAt' => $now,
                            'target' => $inner['notification']['target'] ?? ['view' => 'contracts']
                        ]);
                        $co['notifications'] = array_slice($notifArr, 0, 150);
                    }
                }
                break;

            case 'ASSIGN_CONTRACT_COORD':
                if (!$isCoord) {
                    rollbackQuietly($pdo);
                    http_response_code(403);
                    echo json_encode(['error' => 'COORD_ONLY', 'message' => 'Solo Coordinación puede asignar contratos manualmente.']);
                    exit;
                }
                $ph = strtoupper(trim((string)($inner['phase'] ?? '')));
                if (!in_array($ph, ['I', 'II', 'III', 'IV'], true)) {
                    rollbackQuietly($pdo);
                    http_response_code(400);
                    echo json_encode(['error' => 'INVALID_PHASE', 'message' => 'Fase de contrato no válida.']);
                    exit;
                }
                $cData = isset($inner['contract']) && is_array($inner['contract']) ? $inner['contract'] : null;
                if (!$cData || empty($cData['contractId']) || empty($cData['title'])) {
                    rollbackQuietly($pdo);
                    http_response_code(400);
                    echo json_encode(['error' => 'INVALID_CONTRACT', 'message' => 'Datos de contrato incompletos.']);
                    exit;
                }
                $currContracts = (isset($co['contracts']) && is_array($co['contracts'])) ? $co['contracts'] : [];
                if (!empty($currContracts[$ph]['contractId'])) {
                    rollbackQuietly($pdo);
                    http_response_code(409);
                    echo json_encode(['error' => 'CONTRACT_ALREADY_SIGNED', 'message' => 'Esta empresa ya tiene un contrato firmado en esta fase.']);
                    exit;
                }
                $coordActor = (string)($auth['role'] ?? 'COORD');
                $currContracts[$ph] = [
                    'contractId' => (string)$cData['contractId'],
                    'phase' => $ph,
                    'company' => (string)($cData['company'] ?? ''),
                    'title' => (string)$cData['title'],
                    'requirements' => (string)($cData['requirements'] ?? ''),
                    'reward' => (float)($cData['reward'] ?? 0),
                    'penalty' => (float)($cData['penalty'] ?? 0),
                    'verification' => (string)($cData['verification'] ?? ''),
                    'dept' => (string)($cData['dept'] ?? ''),
                    'signedAt' => $now,
                    'signedDate' => date('d/m/Y, H:i:s'),
                    'signedBy' => $coordActor . ' (Asignación Coordinación)',
                    'status' => 'EN_CURSO',
                    'settledAt' => null,
                    'settledBy' => null,
                    'settlementNote' => null,
                    'ledgerTxId' => null
                ];
                $co['contracts'] = $currContracts;

                if (isset($inner['notification']) && is_array($inner['notification']) && !empty($inner['notification']['message'])) {
                    $notifArr = is_array($co['notifications'] ?? null) ? $co['notifications'] : [];
                    $notifId = (string)($inner['notification']['id'] ?? ('NOTIF-CTR-' . $now . '-' . substr(md5($cid . $ph), 0, 5)));
                    $alreadyExists = false;
                    foreach ($notifArr as $existingN) {
                        if (is_array($existingN) && (string)($existingN['id'] ?? '') === $notifId) {
                            $alreadyExists = true;
                            break;
                        }
                    }
                    if (!$alreadyExists) {
                        array_unshift($notifArr, [
                            'id' => $notifId,
                            'role' => 'CEO',
                            'message' => (string)$inner['notification']['message'],
                            'type' => (string)($inner['notification']['type'] ?? 'info'),
                            'date' => (string)($inner['notification']['date'] ?? date('d/m/Y, H:i:s')),
                            'read' => false,
                            'updatedAt' => $now,
                            'target' => $inner['notification']['target'] ?? ['view' => 'contracts']
                        ]);
                        $co['notifications'] = array_slice($notifArr, 0, 150);
                    }
                }
                break;

            case 'SAVE_GRADE':
                $canGrade = !empty($auth['isAdmin']) || !empty($auth['isTeacher']) || $isCoord;
                if (!$canGrade) {
                    rollbackQuietly($pdo);
                    http_response_code(403);
                    echo json_encode(['error' => 'TEACHER_ONLY', 'message' => 'Solo el profesorado puede guardar calificaciones.']);
                    exit;
                }
                $subj = strtoupper(trim((string)($inner['subject'] ?? '')));
                if (!in_array($subj, ['FYQ', 'LYE', 'LEN', 'ECO', 'MAT', 'ING'], true)) {
                    rollbackQuietly($pdo);
                    http_response_code(400);
                    echo json_encode(['error' => 'INVALID_SUBJECT', 'message' => 'Asignatura no válida.']);
                    exit;
                }
                $actorRole = strtoupper(trim((string)($auth['role'] ?? '')));
                if (!$isCoord && $actorRole !== 'DOCENTE' && $actorRole !== $subj) {
                    rollbackQuietly($pdo);
                    http_response_code(403);
                    echo json_encode(['error' => 'SUBJECT_FORBIDDEN', 'message' => 'No tienes permisos para calificar esta asignatura.']);
                    exit;
                }
                $gIn = isset($inner['grade']) && is_array($inner['grade']) ? $inner['grade'] : null;
                if (!$gIn) {
                    rollbackQuietly($pdo);
                    http_response_code(400);
                    echo json_encode(['error' => 'INVALID_GRADE_PAYLOAD', 'message' => 'Datos de calificación inválidos.']);
                    exit;
                }

                $co['grades'] = is_array($co['grades'] ?? null) ? $co['grades'] : [];
                $prevG = is_array($co['grades'][$subj] ?? null) ? $co['grades'][$subj] : [];
                $prevSubjTs = (int)($prevG['updatedAt'] ?? 0);
                $monoGradeTs = (int)max($now, $prevSubjTs + 1, (int)($gIn['updatedAt'] ?? 0));

                $cleanScores = [];
                if (isset($gIn['scores']) && is_array($gIn['scores'])) {
                    foreach ($gIn['scores'] as $cId => $sVal) {
                        if ($sVal === '' || $sVal === null || !is_numeric($sVal)) continue;
                        $num = (float)$sVal;
                        if ($num >= 0 && $num <= 10) {
                            $cleanScores[(string)$cId] = round($num, 2);
                        }
                    }
                }
                $prevBreakdowns = is_array($prevG['rubricBreakdowns'] ?? null) ? $prevG['rubricBreakdowns'] : [];
                $incBreakdowns = is_array($gIn['rubricBreakdowns'] ?? null) ? $gIn['rubricBreakdowns'] : [];
                $mergedBreakdowns = array_merge($prevBreakdowns, $incBreakdowns);

                $finalVal = (isset($gIn['final']) && $gIn['final'] !== null && is_numeric($gIn['final']))
                    ? round(max(0, min(10, (float)$gIn['final'])), 2)
                    : null;

                $co['grades'][$subj] = [
                    'scores' => $cleanScores,
                    'feedback' => trim((string)($gIn['feedback'] ?? '')),
                    'final' => $finalVal,
                    'updatedAt' => $monoGradeTs,
                    'gradedBy' => (string)((isset($gIn['gradedBy']) && trim((string)$gIn['gradedBy']) !== '') ? $gIn['gradedBy'] : ($actorRole !== '' ? $actorRole : 'DOCENTE')),
                ];
                if (!empty($mergedBreakdowns)) {
                    $co['grades'][$subj]['rubricBreakdowns'] = $mergedBreakdowns;
                }

                if (!empty($inner['clearDocKeys']) && is_array($inner['clearDocKeys']) && isset($co['deliverables']) && is_array($co['deliverables'])) {
                    foreach ($inner['clearDocKeys'] as $dk) {
                        $dkStr = (string)$dk;
                        if (isset($co['deliverables'][$dkStr]) && is_array($co['deliverables'][$dkStr])) {
                            unset($co['deliverables'][$dkStr]['resubmittedAfterTeacherReturn']);
                            unset($co['deliverables'][$dkStr]['wasTeacherReturned']);
                            $co['deliverables'][$dkStr]['updatedAt'] = date('c');
                        }
                    }
                }
                if ($subj === 'LEN' && isset($co['pressReleases']) && is_array($co['pressReleases'])) {
                    $clearPrPhases = is_array($inner['clearPressReleasePhases'] ?? null) ? array_map('strval', $inner['clearPressReleasePhases']) : null;
                    if ($clearPrPhases !== null) {
                        foreach ($clearPrPhases as $prPh) {
                            if ($prPh !== '' && isset($co['pressReleases'][$prPh]) && is_array($co['pressReleases'][$prPh])) {
                                $co['pressReleases'][$prPh]['resubmittedAfterTeacherReturn'] = false;
                                $co['pressReleases'][$prPh]['wasTeacherReturned'] = false;
                            }
                        }
                    } else {
                        foreach ($co['pressReleases'] as &$prRef) {
                            if (is_array($prRef)) {
                                $prRef['resubmittedAfterTeacherReturn'] = false;
                                $prRef['wasTeacherReturned'] = false;
                            }
                        }
                        unset($prRef);
                    }
                }

                if (!empty($inner['notifyMsg'])) {
                    $notifArr = is_array($co['notifications'] ?? null) ? $co['notifications'] : [];
                    $subjectRoleMap = ['FYQ' => 'TECNICO', 'LYE' => 'MARKETING', 'ECO' => 'FINANZAS', 'MAT' => 'TECNICO', 'LEN' => 'MARKETING', 'ING' => 'MARKETING'];
                    $deptRole = $subjectRoleMap[$subj] ?? 'CEO';
                    $rolesToNotify = $deptRole === 'CEO' ? ['CEO'] : ['CEO', $deptRole];
                    foreach ($rolesToNotify as $rIdx => $rTarget) {
                        array_unshift($notifArr, [
                            'id' => 'NOTIF-GRD-' . $monoGradeTs . '-' . $rIdx . '-' . substr(md5($cid . $subj), 0, 4),
                            'role' => $rTarget,
                            'message' => (string)$inner['notifyMsg'],
                            'type' => 'success',
                            'date' => date('d/m/Y, H:i:s'),
                            'read' => false,
                            'updatedAt' => $monoGradeTs,
                            'target' => ['view' => 'dossier', 'subTab' => 'eval']
                        ]);
                    }
                    $co['notifications'] = array_slice($notifArr, 0, 150);
                }
                $now = max($now, $monoGradeTs);
                break;

            case 'VERIFY_FLIGHT':
                if (empty($auth['isAdmin']) && empty($auth['isTeacher']) && !$isCoord) {
                    rollbackQuietly($pdo);
                    http_response_code(403);
                    echo json_encode(['error' => 'TEACHER_ONLY', 'message' => 'Solo el profesorado o Coordinación pueden verificar vuelos.']);
                    exit;
                }
                $flightId = trim((string)($inner['flightId'] ?? $inner['id'] ?? ''));
                if ($flightId === '') {
                    rollbackQuietly($pdo);
                    http_response_code(400);
                    echo json_encode(['error' => 'MISSING_FLIGHT_ID']);
                    exit;
                }
                $verifyFlag = array_key_exists('verified', $inner) ? !empty($inner['verified']) : true;
                $co['flightTests'] = is_array($co['flightTests'] ?? null) ? $co['flightTests'] : [];
                $ftIdx = -1;
                foreach ($co['flightTests'] as $idx => $ftRow) {
                    if (is_array($ftRow) && (string)($ftRow['id'] ?? '') === $flightId) {
                        $ftIdx = $idx;
                        break;
                    }
                }
                if ($ftIdx < 0) {
                    rollbackQuietly($pdo);
                    http_response_code(404);
                    echo json_encode(['error' => 'FLIGHT_NOT_FOUND', 'message' => 'Ensayo de vuelo no encontrado.']);
                    exit;
                }
                $ftTarget = $co['flightTests'][$ftIdx];
                $ftPhase = strtoupper(trim((string)($ftTarget['phase'] ?? 'II')));
                if (!in_array($ftPhase, ['I', 'II', 'III', 'IV'], true)) $ftPhase = 'II';
                $ftVideo = trim((string)($ftTarget['videoUrl'] ?? ''));

                if ($verifyFlag) {
                    if ($ftVideo === '' || !isValidDriveUrlServer($ftVideo)) {
                        rollbackQuietly($pdo);
                        http_response_code(400);
                        echo json_encode(['error' => 'VIDEO_REQUIRED_FOR_VERIFICATION', 'message' => 'El enlace de vídeo en Google Drive es obligatorio para verificar la eficiencia E en Liga y medallas.'], JSON_UNESCAPED_UNICODE);
                        exit;
                    }
                    $quotaMax = $ftPhase === 'III' ? 6 : ($ftPhase === 'II' ? 10 : 10);
                    $alreadyVerifiedInPhase = 0;
                    foreach ($co['flightTests'] as $idx => $ftRow) {
                        if ($idx === $ftIdx || !is_array($ftRow)) continue;
                        $rPh = strtoupper(trim((string)($ftRow['phase'] ?? 'II')));
                        if (!empty($ftRow['verified']) && $rPh === $ftPhase) {
                            $alreadyVerifiedInPhase++;
                        }
                    }
                    if ($alreadyVerifiedInPhase >= $quotaMax) {
                        rollbackQuietly($pdo);
                        http_response_code(400);
                        echo json_encode(['error' => 'FLIGHT_QUOTA_REACHED', 'message' => "Cupo máximo de vuelos verificables alcanzado en Fase {$ftPhase} ({$alreadyVerifiedInPhase}/{$quotaMax})."], JSON_UNESCAPED_UNICODE);
                        exit;
                    }
                }

                $hMm = (float)($ftTarget['heightMm'] ?? 0);
                $hVer = (isset($inner['heightVerifiedMm']) && is_numeric($inner['heightVerifiedMm']) && (float)$inner['heightVerifiedMm'] > 0)
                    ? (float)$inner['heightVerifiedMm']
                    : $hMm;
                $costV = (float)($ftTarget['costEurV'] ?? 0);
                $effV = ($costV > 0) ? round($hVer / $costV, 4) : (float)($ftTarget['efficiency'] ?? 0);
                $naG = (float)($ftTarget['naHCO3'] ?? 0);
                $vinMl = (float)($ftTarget['vinegar'] ?? 0);
                $concPct = (float)($ftTarget['acidConcPct'] ?? 0);
                $stoichDev = ($naG > 0 && $vinMl > 0 && $concPct > 0) ? calcStoichDevPctServer($naG, $vinMl, $concPct) : ($ftTarget['stoichDevPct'] ?? null);
                $h1 = (float)($ftTarget['trigH1Mm'] ?? 0);
                $h2 = (float)($ftTarget['trigH2Mm'] ?? 0);
                $trigDev = ($h1 > 0 && $h2 > 0) ? calcTrigDevPctServer($h1, $h2) : ($ftTarget['trigDevPct'] ?? null);

                $co['flightTests'][$ftIdx]['verified'] = $verifyFlag;
                $co['flightTests'][$ftIdx]['verifiedAt'] = $verifyFlag ? getMadridDateTime()->format('c') : null;
                $co['flightTests'][$ftIdx]['verifiedBy'] = $verifyFlag ? (string)($auth['role'] ?? 'DOCENTE') : null;
                $co['flightTests'][$ftIdx]['heightVerifiedMm'] = $verifyFlag ? $hVer : null;
                $co['flightTests'][$ftIdx]['efficiency'] = $effV;
                if ($stoichDev !== null) $co['flightTests'][$ftIdx]['stoichDevPct'] = $stoichDev;
                if ($trigDev !== null) $co['flightTests'][$ftIdx]['trigDevPct'] = $trigDev;
                if (array_key_exists('trigValidated', $inner) && $inner['trigValidated'] !== null) {
                    $co['flightTests'][$ftIdx]['trigValidated'] = !empty($inner['trigValidated']);
                }
                $co['flightTests'][$ftIdx]['updatedAt'] = $now;
                break;

            case 'GRADE_MKT_ACTION':
                $actorUpper = strtoupper(trim((string)($auth['role'] ?? '')));
                $canGradeMkt = $isCoord || in_array($actorUpper, ['LEN', 'LYE', 'DOCENTE'], true);
                if (!$canGradeMkt) {
                    rollbackQuietly($pdo);
                    http_response_code(403);
                    echo json_encode(['error' => 'FORBIDDEN_ROLE', 'message' => 'Solo Coordinación, Lengua o LYE pueden valorar acciones de Marketing.'], JSON_UNESCAPED_UNICODE);
                    exit;
                }
                $campIdM = trim((string)($inner['campId'] ?? ''));
                $actIdM = trim((string)($inner['actId'] ?? ''));
                $approveM = !empty($inner['approve']);
                $rawScore = isset($inner['score']) && is_numeric($inner['score']) ? (int)$inner['score'] : 6;
                if (!in_array($rawScore, [4, 6, 8, 10], true)) {
                    $rawScore = 6;
                }
                $co['marketingCampaigns'] = is_array($co['marketingCampaigns'] ?? null) ? $co['marketingCampaigns'] : [];
                $foundMkt = false;
                $actTitle = 'Acción publicitaria';
                $campName = 'Campaña MKT';
                foreach ($co['marketingCampaigns'] as &$mcRef) {
                    if ((string)($mcRef['id'] ?? '') !== $campIdM) continue;
                    $campName = (string)($mcRef['packageName'] ?? $mcRef['title'] ?? 'Campaña MKT');
                    if (!is_array($mcRef['executedActions'] ?? null)) continue;
                    foreach ($mcRef['executedActions'] as &$actRef) {
                        if ((string)($actRef['id'] ?? '') !== $actIdM) continue;
                        $foundMkt = true;
                        $actTitle = (string)($actRef['title'] ?? 'Acción publicitaria');
                        if ($approveM && ($actRef['status'] ?? '') !== 'APROBADO_DOCENTE') {
                            $actRef['status'] = 'APROBADO_DOCENTE';
                            $actRef['approvedByCoordAt'] = $now;
                        }
                        $actRef['teacherScore'] = $rawScore;
                        $actRef['gradedBy'] = $actorUpper ?: 'DOCENTE';
                        $actRef['gradedAt'] = $now;
                        $actRef['updatedAt'] = $now;
                        $mcRef['updatedAt'] = $now;
                        break 2;
                    }
                    unset($actRef);
                }
                unset($mcRef);
                if (!$foundMkt) {
                    rollbackQuietly($pdo);
                    http_response_code(404);
                    echo json_encode(['error' => 'MKT_ACTION_NOT_FOUND', 'message' => 'Acción publicitaria no encontrada.'], JSON_UNESCAPED_UNICODE);
                    exit;
                }
                $notifArr = is_array($co['notifications'] ?? null) ? $co['notifications'] : [];
                $msgMkt = $approveM
                    ? "📰 Acción «{$actTitle}» aprobada y valorada con {$rawScore}/10 pt ({$campName})."
                    : "⭐ Nota docente actualizada para «{$actTitle}»: {$rawScore}/10 pt.";
                foreach (['MARKETING', 'CEO'] as $rIdx => $rTarget) {
                    array_unshift($notifArr, [
                        'id' => 'NOTIF-MKTGRD-' . $now . '-' . $rIdx,
                        'role' => $rTarget,
                        'message' => $msgMkt,
                        'type' => 'success',
                        'date' => date('d/m/Y, H:i:s'),
                        'timestamp' => $now,
                        'updatedAt' => $now,
                        'read' => false,
                        'target' => ['view' => 'campaigns']
                    ]);
                }
                $co['notifications'] = array_slice($notifArr, 0, 150);
                break;

            case 'REGISTER_AI_PROMPT':
                $toolAi = trim((string)($inner['tool'] ?? ''));
                $urlAi = trim((string)($inner['bitacoraUrl'] ?? $inner['url'] ?? ''));
                if ($toolAi === '' || $urlAi === '' || !isValidDriveUrlServer($urlAi)) {
                    rollbackQuietly($pdo);
                    http_response_code(400);
                    echo json_encode(['error' => 'INVALID_AI_PROMPT_DATA', 'message' => 'Se requiere herramienta y un enlace válido de Google Drive (sin /copy).'], JSON_UNESCAPED_UNICODE);
                    exit;
                }
                $normAiUrl = normalizeDriveUrlServer($urlAi);
                $co['aiPrompts'] = is_array($co['aiPrompts'] ?? null) ? $co['aiPrompts'] : [];
                $isDupAi = false;
                foreach ($co['aiPrompts'] as $exPrompt) {
                    if (!is_array($exPrompt)) continue;
                    $exNorm = normalizeDriveUrlServer((string)($exPrompt['bitacoraUrl'] ?? ''));
                    if ($exNorm !== '' && $exNorm === $normAiUrl) {
                        $isDupAi = true;
                        break;
                    }
                }
                if (!$isDupAi) {
                    $chkAi = $pdo->prepare("SELECT 1 FROM bitacora_ia_urls WHERE company_id = :cid AND normalized_url = :u LIMIT 1");
                    $chkAi->execute([':cid' => $cid, ':u' => $normAiUrl]);
                    if ($chkAi->fetchColumn()) {
                        $isDupAi = true;
                    }
                }
                if ($isDupAi) {
                    rollbackQuietly($pdo);
                    http_response_code(409);
                    echo json_encode(['error' => 'DUPLICATE_DRIVE_URL', 'message' => 'Este enlace de Google Drive ya fue registrado anteriormente por tu empresa en la Bitácora IA.'], JSON_UNESCAPED_UNICODE);
                    exit;
                }
                $promptId = 'AI-' . $now;
                $aiPhase = strtoupper(trim((string)($inner['phase'] ?? 'II')));
                if (!in_array($aiPhase, ['I', 'II', 'III', 'IV', 'V'], true)) $aiPhase = 'II';
                $insAi = $pdo->prepare("INSERT OR IGNORE INTO bitacora_ia_urls (company_id, normalized_url, prompt_id, created_at) VALUES (:cid, :u, :pid, :ts)");
                $insAi->execute([':cid' => $cid, ':u' => $normAiUrl, ':pid' => $promptId, ':ts' => $now]);
                array_unshift($co['aiPrompts'], [
                    'id' => $promptId,
                    'role' => $effectiveRole ?: 'OPERACIONES_IA',
                    'submittedBy' => $rawRole ?: $effectiveRole,
                    'tool' => $toolAi,
                    'bitacoraUrl' => $urlAi,
                    'normalizedUrl' => $normAiUrl,
                    'phase' => $aiPhase,
                    'date' => date('d/m/Y, H:i:s'),
                    'timestamp' => $now,
                    'updatedAt' => $now,
                    'status' => 'APROBADO'
                ]);
                break;

            case 'INVALIDATE_AI_PROMPT':
                if (empty($auth['isAdmin']) && empty($auth['isTeacher']) && !$isCoord) {
                    rollbackQuietly($pdo);
                    http_response_code(403);
                    echo json_encode(['error' => 'TEACHER_ONLY', 'message' => 'Solo el profesorado puede anular registros de Bitácora IA.'], JSON_UNESCAPED_UNICODE);
                    exit;
                }
                $pId = trim((string)($inner['promptId'] ?? $inner['id'] ?? ''));
                $co['aiPrompts'] = is_array($co['aiPrompts'] ?? null) ? $co['aiPrompts'] : [];
                $foundPrompt = false;
                foreach ($co['aiPrompts'] as &$pRef) {
                    if (is_array($pRef) && (string)($pRef['id'] ?? '') === $pId) {
                        $pRef['status'] = 'ANULADO_DOCENTE';
                        $pRef['invalidatedBy'] = (string)($auth['role'] ?? 'DOCENTE');
                        $pRef['invalidatedAt'] = $now;
                        $pRef['updatedAt'] = $now;
                        $foundPrompt = true;
                        break;
                    }
                }
                unset($pRef);
                if (!$foundPrompt) {
                    rollbackQuietly($pdo);
                    http_response_code(404);
                    echo json_encode(['error' => 'AI_PROMPT_NOT_FOUND']);
                    exit;
                }
                break;

            default:
                rollbackQuietly($pdo);
                http_response_code(400);
                echo json_encode(['error' => 'UNKNOWN_ACTION', 'action' => $action]);
                exit;
        }

        $co['balance'] = $calcBalance($co['ledger']);
        $co['updatedAt'] = $now;
        stripDangerousUrlsRecursive($co);

        $unlockedAchievements = [];
        $stolenAchievements = [];
        $evalTriggers = ['VERIFY_FLIGHT', 'GRADE_MKT_ACTION', 'REGISTER_AI_PROMPT', 'CEO_REVIEW_DELIVERABLE', 'SAVE_GRADE', 'EXECUTE_PURCHASE', 'EXECUTE_PHYSICAL_ORDER', 'UPDATE_MARKETING', 'COORDINATOR_DECIDE_BRAND'];
        $fullStateSaved = false;

        if (in_array($action, $evalTriggers, true)) {
            $stRowEval = $pdo->query("SELECT data FROM state WHERE id = 'current'")->fetch();
            $fullState = ($stRowEval && !empty($stRowEval['data'])) ? json_decode($stRowEval['data'], true) : [];
            if (!is_array($fullState)) $fullState = [];
            $fullState['companies'] = is_array($fullState['companies'] ?? null) ? $fullState['companies'] : [];
            $fullState['companies'][$cid] = $co;

            $evalRes = evaluateAchievementsServer($pdo, $fullState, $cid, $action, [
                'isStudentActor' => $isStudentOfCompany,
                'trigValidated' => !empty($inner['trigValidated'])
            ]);
            $unlockedAchievements = $evalRes['unlocked'] ?? [];
            $stolenAchievements = $evalRes['stolen'] ?? [];
            $co = $fullState['companies'][$cid];

            if (!empty($evalRes['modifiedCompanyIds']) || !empty($stolenAchievements)) {
                $extraCoStmt = $pdo->prepare("INSERT OR REPLACE INTO company_state (company_id, data, version, updated_at) VALUES (:cid, :data, :ver, :upd)");
                foreach (($evalRes['modifiedCompanyIds'] ?? []) as $mCid) {
                    if ((string)$mCid === (string)$cid) continue;
                    if (isset($fullState['companies'][$mCid]) && is_array($fullState['companies'][$mCid])) {
                        $extraCoStmt->execute([
                            ':cid' => $mCid,
                            ':data' => json_encode($fullState['companies'][$mCid], JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES),
                            ':ver' => (int)($fullState['version'] ?? 1) + 1,
                            ':upd' => $now
                        ]);
                    }
                }
                if (!empty($stolenAchievements)) {
                    $fullState['version'] = (int)($fullState['version'] ?? 0) + 1;
                    $fullState['lastUpdated'] = $now;
                    $fullState['sharedUpdatedAt'] = $now;
                    $pdo->prepare("UPDATE state SET data = :d, updated_at = CURRENT_TIMESTAMP WHERE id = 'current'")
                        ->execute([':d' => json_encode($fullState, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES)]);
                    syncStateMeta($pdo, $fullState);
                    $fullStateSaved = true;
                }
            }
        }

        $newVersion = $version + 1;

        $coJsonEncoded = json_encode($co, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
        $saveStmt = $pdo->prepare("
            INSERT OR REPLACE INTO company_state (company_id, data, version, updated_at)
            VALUES (:cid, :data, :version, :updated_at)
        ");
        $saveStmt->execute([
            ':cid' => $cid,
            ':data' => $coJsonEncoded,
            ':version' => $newVersion,
            ':updated_at' => $now
        ]);

        if (!$fullStateSaved) {
            if (strpos($cid, '-') === false) {
                $syncStmt = $pdo->prepare("
                    UPDATE state
                    SET data = json_set(
                        data,
                        '$.companies.' || :cid, json(:co_json),
                        '$.version', COALESCE(json_extract(data, '$.version'), 0) + 1,
                        '$.lastUpdated', :lu
                    )
                    WHERE id = 'current'
                ");
                $syncStmt->execute([
                    ':cid' => $cid,
                    ':co_json' => $coJsonEncoded,
                    ':lu' => $now
                ]);
                try {
                    $pdo->prepare("UPDATE state_meta SET version = COALESCE(version, 0) + 1, last_updated = :lu WHERE id = 'current'")
                        ->execute([':lu' => $now]);
                } catch (\Throwable $e) {}
            } else {
                $stRow = $pdo->query("SELECT data FROM state WHERE id = 'current'")->fetch();
                $stArr = ($stRow && !empty($stRow['data'])) ? json_decode($stRow['data'], true) : [];
                if (!is_array($stArr)) $stArr = [];
                $stArr['companies'] = is_array($stArr['companies'] ?? null) ? $stArr['companies'] : [];
                $stArr['companies'][$cid] = $co;
                $stArr['version'] = (int)($stArr['version'] ?? 0) + 1;
                $stArr['lastUpdated'] = $now;
                $pdo->prepare("UPDATE state SET data = :d, updated_at = CURRENT_TIMESTAMP WHERE id = 'current'")
                    ->execute([':d' => json_encode($stArr, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES)]);
                syncStateMeta($pdo, $stArr);
            }
        }
        $gMeta = readStateMeta($pdo);
        $newGlobalVersion = $gMeta['version'];
        $cfgUpdAct = $gMeta['configUpdatedAt'];
        $sharedUpdAct = $gMeta['sharedUpdatedAt'];
        commitTx($pdo);

        $coETag = 'W/"co-' . $cid . '-' . $newVersion . '-' . $now . '-' . $cfgUpdAct . '-s' . $sharedUpdAct . '"';
        header('Content-Type: application/json; charset=utf-8');
        header('ETag: ' . $coETag);
        echo json_encode([
            'success' => true,
            'companyId' => $cid,
            'version' => $newVersion,
            'globalVersion' => $newGlobalVersion,
            'configUpdatedAt' => $cfgUpdAct,
            'etag' => $coETag,
            'balance' => $co['balance'],
            'action' => $action,
            'updatedAt' => $now,
            'unlockedAchievements' => $unlockedAchievements,
            'stolenAchievements' => $stolenAchievements
        ], JSON_UNESCAPED_UNICODE);
        exit;
    }

    // -------------------------------------------------------------------------
    // B. ENDPOINT: /api/moderation/report
    // -------------------------------------------------------------------------
    if ($endpoint === 'moderation/report') {
        $authMod = verifySession($pdo);
        if ($method === 'POST') {
            if (empty($authMod['isAdmin']) && empty($authMod['isStudent'])) {
                http_response_code(403);
                echo json_encode(['error' => 'UNAUTHORIZED_MODERATION_REPORT'], JSON_UNESCAPED_UNICODE);
                exit;
            }
            $payload = json_decode($rawInput, true) ?? [];
            $record = [
                'id' => 'MOD-' . round(microtime(true) * 1000),
                'team_id' => (string)($payload['team_id'] ?? ($authMod['coId'] ?? 'UNKNOWN')),
                'student_alias' => (string)($payload['student_alias'] ?? ($authMod['role'] ?? 'ESTUDIANTE')),
                'offending_text' => (string)($payload['offending_text'] ?? ''),
                'matched_term' => (string)($payload['matched_term'] ?? ''),
                'timestamp' => $payload['timestamp'] ?? date('c')
            ];

            $stmt = $pdo->prepare("INSERT INTO moderation_alerts (team_id, student_alias, offending_text, matched_term, timestamp) VALUES (:t, :s, :o, :m, :ts)");
            $stmt->execute([
                ':t' => $record['team_id'],
                ':s' => $record['student_alias'],
                ':o' => $record['offending_text'],
                ':m' => $record['matched_term'],
                ':ts' => $record['timestamp']
            ]);

            echo json_encode(['ok' => true, 'success' => true, 'record' => $record], JSON_UNESCAPED_UNICODE);
            exit;
        }

        if ($method === 'GET') {
            if (empty($authMod['isAdmin']) && empty($authMod['isCoordinator'])) {
                http_response_code(403);
                echo json_encode(['error' => 'UNAUTHORIZED_MODERATION_READ'], JSON_UNESCAPED_UNICODE);
                exit;
            }
            $limit = min(100, max(1, (int)($_GET['limit'] ?? 50)));
            $stmt = $pdo->prepare("SELECT id, team_id, student_alias, offending_text, matched_term, timestamp FROM moderation_alerts ORDER BY id DESC LIMIT :lim");
            $stmt->bindValue(':lim', $limit, PDO::PARAM_INT);
            $stmt->execute();
            $results = $stmt->fetchAll();
            echo json_encode($results ?: [], JSON_UNESCAPED_UNICODE);
            exit;
        }

        http_response_code(405);
        echo json_encode(['error' => 'Method Not Allowed']);
        exit;
    }

    // -------------------------------------------------------------------------
    // C. ENDPOINT: /api/catalog/:id
    // -------------------------------------------------------------------------
    if (preg_match('#^catalog/([^/]+)$#', $endpoint, $matches)) {
        $targetId = urldecode($matches[1]);
        $auth = verifySession($pdo);
        if (empty($auth['isCoordinator'])) {
            http_response_code(403);
            echo json_encode(['error' => 'UNAUTHORIZED', 'message' => 'Acceso restringido a Coordinación docente.']);
            exit;
        }

        beginImmediateTx($pdo);
        $stmt = $pdo->query("SELECT data FROM state WHERE id = 'current'");
        $row = $stmt->fetch();
        if (!$row) {
            rollbackQuietly($pdo);
            http_response_code(404);
            echo json_encode(['error' => 'State not found']);
            exit;
        }

        $currentState = json_decode($row['data'], true);
        $serverVersion = (int)($currentState['version'] ?? 1);

        if ($method === 'PATCH') {
            $body = json_decode($rawInput, true) ?? [];
            $clientVersion = $body['version'] ?? null;
            $force = !empty($body['force']) || (($_GET['force'] ?? '') === 'true');

            if (!is_numeric($clientVersion)) {
                rollbackQuietly($pdo);
                http_response_code(400);
                echo json_encode(['error' => 'Falta parámetro version']);
                exit;
            }

            if (!$force && (int)$clientVersion !== $serverVersion) {
                rollbackQuietly($pdo);
                http_response_code(409);
                echo json_encode(['error' => 'CONFLICT', 'serverVersion' => $serverVersion]);
                exit;
            }

            $catalog = &$currentState['catalog'];
            $itemIndex = -1;
            foreach ($catalog as $idx => $item) {
                if ((string)$item['id'] === (string)$targetId) {
                    $itemIndex = $idx;
                    break;
                }
            }

            if ($itemIndex === -1) {
                rollbackQuietly($pdo);
                http_response_code(404);
                echo json_encode(['error' => 'Not found']);
                exit;
            }

            $changes = $body['changes'] ?? [];
            if (isset($body['price']) && !isset($changes['price'])) $changes['price'] = (float)$body['price'];
            if (isset($body['name']) && !isset($changes['name'])) $changes['name'] = (string)$body['name'];
            if (isset($body['stock']) && !isset($changes['stock'])) $changes['stock'] = (int)$body['stock'];

            $nowCat = round(microtime(true) * 1000);
            $changes['updatedAt'] = $nowCat;
            $catalog[$itemIndex] = array_merge($catalog[$itemIndex], $changes);
            $currentState['version'] = $serverVersion + 1;
            $currentState['lastUpdated'] = $nowCat;
            $currentState['sharedUpdatedAt'] = $nowCat;

            $saveStmt = $pdo->prepare("UPDATE state SET data = :data, updated_at = CURRENT_TIMESTAMP WHERE id = 'current'");
            $saveStmt->execute([':data' => json_encode($currentState, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES)]);
            syncStateMeta($pdo, $currentState);
            commitTx($pdo);

            echo json_encode([
                'success' => true,
                'version' => $currentState['version'],
                'item' => $catalog[$itemIndex]
            ], JSON_UNESCAPED_UNICODE);
            exit;
        }

        if ($method === 'DELETE') {
            $body = json_decode($rawInput, true) ?? [];
            $clientVersion = $body['version'] ?? ($_GET['version'] ?? null);
            $force = !empty($body['force']) || (($_GET['force'] ?? '') === 'true');

            if (!is_numeric($clientVersion)) {
                rollbackQuietly($pdo);
                http_response_code(400);
                echo json_encode(['error' => 'Falta parámetro version']);
                exit;
            }

            $catalog = &$currentState['catalog'];
            $itemIndex = -1;
            foreach ($catalog as $idx => $item) {
                if ((string)$item['id'] === (string)$targetId) {
                    $itemIndex = $idx;
                    break;
                }
            }

            // Éxito idempotente si ya no existe
            if ($itemIndex === -1) {
                rollbackQuietly($pdo);
                echo json_encode([
                    'success' => true,
                    'alreadyDeleted' => true,
                    'message' => 'Artículo ya purgado previamente.',
                    'version' => $serverVersion
                ]);
                exit;
            }

            if (!$force && (int)$clientVersion !== $serverVersion) {
                rollbackQuietly($pdo);
                http_response_code(409);
                echo json_encode(['error' => 'CONFLICT', 'serverVersion' => $serverVersion]);
                exit;
            }

            $deletedItem = array_splice($catalog, $itemIndex, 1)[0];
            $currentState['deletedCatalogIds'] = array_values(array_unique(array_merge(
                is_array($currentState['deletedCatalogIds'] ?? null) ? $currentState['deletedCatalogIds'] : [],
                [(string)$targetId]
            )));
            $nowDel = round(microtime(true) * 1000);
            $currentState['version'] = $serverVersion + 1;
            $currentState['lastUpdated'] = $nowDel;
            $currentState['sharedUpdatedAt'] = $nowDel;

            $saveStmt = $pdo->prepare("UPDATE state SET data = :data, updated_at = CURRENT_TIMESTAMP WHERE id = 'current'");
            $saveStmt->execute([':data' => json_encode($currentState, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES)]);
            syncStateMeta($pdo, $currentState);
            commitTx($pdo);

            echo json_encode([
                'success' => true,
                'deleted' => $deletedItem,
                'version' => $currentState['version']
            ], JSON_UNESCAPED_UNICODE);
            exit;
        }

        rollbackQuietly($pdo);
        http_response_code(405);
        echo json_encode(['error' => 'Method Not Allowed']);
        exit;
    }

    // -------------------------------------------------------------------------
    // D. ENDPOINT: /api/admin/credentials
    // -------------------------------------------------------------------------
    if ($endpoint === 'admin/credentials') {
        $auth = verifySession($pdo);
        if (!$auth['authorized'] || !$auth['isCoordinator']) {
            http_response_code(403);
            echo json_encode([
                'error' => 'UNAUTHORIZED_COORDINATOR_ACCESS',
                'message' => 'Acceso restringido exclusivamente a Coordinación docente.'
            ], JSON_UNESCAPED_UNICODE);
            exit;
        }

        beginImmediateTx($pdo);
        $stmt = $pdo->query("SELECT data FROM state WHERE id = 'current'");
        $row = $stmt->fetch();
        if (!$row) {
            rollbackQuietly($pdo);
            http_response_code(404);
            echo json_encode(['error' => 'Estado corriente no encontrado']);
            exit;
        }

        $currentState = json_decode($row['data'], true);
        if (!is_array($currentState)) {
            $currentState = [];
        }

        if ($method === 'GET') {
            $ensuredChanged = ensureTestCompaniesInState($currentState);
            $teachers = $currentState['config']['teachers'] ?? [];
            $companies = [];
            $allRoles = ['CEO', 'TECNICO', 'FINANZAS', 'MARKETING', 'OPERACIONES_IA', 'AUXILIAR'];
            $defaultCodes = [
                'sandbox_master' => 'TEST-0000',
                'sandbox_student' => 'TEST-1111',
                'astromars' => 'AST-1010',
                'redares' => 'RED-2020',
                'olympus' => 'OLY-3030',
                'curiosity' => 'CUR-4040',
                'phoenix' => 'PHX-5050',
                'valleys' => 'VAL-6060',
                'titan' => 'TTN-7070',
                'nova' => 'NOV-8080',
                'vortex' => 'VTX-9090',
                'astra' => 'AST-1010',
                'orion' => 'ORI-2020',
                'stellar' => 'STL-3030'
            ];
            $hasMutations = $ensuredChanged;
            $now = (int)round(microtime(true) * 1000);

            foreach ($currentState['companies'] ?? [] as $cid => &$co) {
                if (!isset($co['authVault']) || !is_array($co['authVault'])) {
                    $co['authVault'] = ['code' => '', 'roles' => []];
                }
                if (!isset($co['authVault']['roles']) || !is_array($co['authVault']['roles'])) {
                    $co['authVault']['roles'] = [];
                }

                $plainCode = '';
                if (!empty($co['authVault']['code'])) {
                    $plainCode = decodeSecret((string)$co['authVault']['code']);
                }
                if (empty($plainCode) && !empty($co['accessCode'])) {
                    $plainCode = (string)$co['accessCode'];
                }
                if (empty($plainCode)) {
                    $plainCode = $defaultCodes[$cid] ?? (strtoupper(substr($cid, 0, 3)) . '-1010');
                    $co['authVault']['code'] = encodeSecret($plainCode);
                    unset($co['accessCode']);
                    $hasMutations = true;
                }

                $plainRoles = [];
                foreach ($allRoles as $r) {
                    $rPin = '';
                    if (!empty($co['authVault']['roles'][$r])) {
                        $rPin = decodeSecret((string)$co['authVault']['roles'][$r]);
                    } elseif (!empty($co['roles'][$r]) && strpos((string)$co['roles'][$r], 'VLT_') !== 0 && (string)$co['roles'][$r] !== 'PROTECTED') {
                        $rPin = (string)$co['roles'][$r];
                    }
                    if (($r !== 'AUXILIAR' || $cid === 'sandbox_master' || $cid === 'sandbox_student') && (empty($rPin) || $rPin === 'PROTECTED')) {
                        $rPin = '1234';
                        $co['authVault']['roles'][$r] = encodeSecret($rPin);
                        $co['roles'][$r] = 'PROTECTED';
                        $hasMutations = true;
                    }
                    if ($rPin !== '' && $rPin !== 'PROTECTED') {
                        $plainRoles[$r] = $rPin;
                    }
                }

                $companies[$cid] = [
                    'id' => $cid,
                    'name' => $co['name'] ?? $cid,
                    'classGroup' => $co['classGroup'] ?? 'A',
                    'accessCode' => $plainCode,
                    'roles' => $plainRoles,
                    'auxRoleDept' => $co['auxRoleDept'] ?? '',
                    'auxRoleRequest' => $co['auxRoleRequest'] ?? null
                ];
            }
            unset($co);

            if ($hasMutations) {
                $currentState['version'] = ((int)($currentState['version'] ?? 0)) + 1;
                $currentState['lastUpdated'] = $now;
                $saveStmt = $pdo->prepare("UPDATE state SET data = :data, updated_at = CURRENT_TIMESTAMP WHERE id = 'current'");
                $saveStmt->execute([':data' => json_encode($currentState, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES)]);
                syncStateMeta($pdo, $currentState);
            }
            commitTx($pdo);

            $currentVersion = $currentState['version'] ?? 1;
            $savedCu = (int)($currentState['config']['updatedAt'] ?? 0);
            header('ETag: W/"v-' . $currentVersion . '-' . $savedCu . '-coord"');
            header('Cache-Control: private, no-cache');
            echo json_encode([
                'teachers' => $teachers,
                'companies' => $companies,
                'version' => $currentVersion
            ], JSON_UNESCAPED_UNICODE);
            exit;
        }

        if ($method === 'PATCH') {
            $body = json_decode($rawInput, true) ?? [];
            $type = $body['type'] ?? '';
            $id = (string)($body['id'] ?? '');
            $role = $body['role'] ?? null;
            $newPin = (string)($body['newPin'] ?? '');
            $newCode = (string)($body['newCode'] ?? $newPin);
            $now = (int)round(microtime(true) * 1000);

            if ($type !== 'teacher' && $type !== 'company') {
                rollbackQuietly($pdo);
                http_response_code(400);
                echo json_encode(['error' => 'Parámetros inválidos. Requiere type ("teacher"|"company") e id.']);
                exit;
            }

            if ($type === 'teacher') {
                if (empty($currentState['config']['teachers'][$id])) {
                    rollbackQuietly($pdo);
                    http_response_code(404);
                    echo json_encode(['error' => "Docente $id no encontrado"]);
                    exit;
                }
                $cleanPin = trim($newPin);
                if (!preg_match('/^\d{4}$/', $cleanPin)) {
                    rollbackQuietly($pdo);
                    http_response_code(400);
                    echo json_encode(['error' => 'El PIN docente debe tener exactamente 4 dígitos numéricos']);
                    exit;
                }
                $currentState['config']['teachers'][$id]['pin'] = $cleanPin;
                $currentState['config']['teachers'][$id]['pinUpdatedAt'] = $now;
                $currentState['config']['updatedAt'] = $now;
            } else {
                if (!isValidCompanyId($id)) {
                    rollbackQuietly($pdo);
                    http_response_code(400);
                    echo json_encode(['error' => 'INVALID_COMPANY_ID']);
                    exit;
                }
                if (empty($currentState['companies'][$id])) {
                    $currentState['companies'][$id] = [
                        'id' => $id,
                        'name' => strtoupper($id),
                        'authVault' => ['code' => '', 'roles' => []],
                        'roles' => [],
                        'updatedAt' => $now,
                        'authUpdatedAt' => $now
                    ];
                }
                $co = &$currentState['companies'][$id];
                if (!isset($co['authVault']) || !is_array($co['authVault'])) {
                    $co['authVault'] = ['code' => '', 'roles' => []];
                }

                if (!empty($body['newCode']) || (!empty($body['newPin']) && empty($role) && empty($body['roles']))) {
                    $cleanCode = strtoupper(trim(!empty($body['newCode']) ? (string)$body['newCode'] : (string)$newPin));
                    if (strlen($cleanCode) < 3) {
                        rollbackQuietly($pdo);
                        http_response_code(400);
                        echo json_encode(['error' => 'El código de empresa debe tener al menos 3 caracteres']);
                        exit;
                    }
                    $co['authVault']['code'] = encodeSecret($cleanCode);
                    unset($co['accessCode']);
                }

                if (!empty($body['roles']) && is_array($body['roles'])) {
                    foreach ($body['roles'] as $r => $pin) {
                        $cleanPin = trim((string)$pin);
                        if (preg_match('/^\d{4}$/', $cleanPin)) {
                            $co['authVault']['roles'][$r] = encodeSecret($cleanPin);
                            $co['roles'][$r] = 'PROTECTED';
                            if ($r === 'AUXILIAR' && isset($co['auxRoleRequest']) && is_array($co['auxRoleRequest'])) {
                                $co['auxRoleRequest']['pin'] = $cleanPin;
                                $co['auxRoleRequest']['status'] = 'APROBADO';
                            }
                        }
                    }
                } elseif ($role) {
                    $cleanPin = trim($newPin);
                    if ($role === 'AUXILIAR' && $cleanPin === '') {
                        unset($co['authVault']['roles']['AUXILIAR'], $co['roles']['AUXILIAR']);
                    } else {
                        if (!preg_match('/^\d{4}$/', $cleanPin)) {
                            rollbackQuietly($pdo);
                            http_response_code(400);
                            echo json_encode(['error' => 'El PIN departamental debe tener exactamente 4 dígitos numéricos']);
                            exit;
                        }
                        $co['authVault']['roles'][$role] = encodeSecret($cleanPin);
                        $co['roles'][$role] = 'PROTECTED';
                    }
                    if ($role === 'AUXILIAR') {
                        if (isset($body['auxRoleDept'])) {
                            $d = strtoupper(trim((string)$body['auxRoleDept']));
                            $co['auxRoleDept'] = $d !== '' ? $d : null;
                        }
                        if (isset($body['auxRoleRequest']) && is_array($body['auxRoleRequest'])) {
                            $co['auxRoleRequest'] = $body['auxRoleRequest'];
                            $co['auxRoleRequest']['updatedAt'] = (int)($co['auxRoleRequest']['updatedAt'] ?? $now);
                        } elseif (isset($co['auxRoleRequest']) && is_array($co['auxRoleRequest'])) {
                            $co['auxRoleRequest']['pin'] = $cleanPin;
                            $co['auxRoleRequest']['status'] = $cleanPin === '' ? 'INACTIVO' : 'APROBADO';
                            $co['auxRoleRequest']['updatedAt'] = $now;
                        }
                    }
                }

                $co['updatedAt'] = $now;
                if (empty($body['skipAuthStamp']) || $role !== 'AUXILIAR') {
                    $co['authUpdatedAt'] = $now;
                }
            }

            $currentState['version'] = ((int)($currentState['version'] ?? 0)) + 1;
            $currentState['lastUpdated'] = $now;

            $saveStmt = $pdo->prepare("UPDATE state SET data = :data, updated_at = CURRENT_TIMESTAMP WHERE id = 'current'");
            $saveStmt->execute([':data' => json_encode($currentState, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES)]);
            syncStateMeta($pdo, $currentState);

            if ($type === 'company' && isset($currentState['companies'][$id])) {
                $upCo = $currentState['companies'][$id];
                $coAuthStamp = (int)($upCo['authUpdatedAt'] ?? $now);
                $upCoStmt = $pdo->prepare("
                    UPDATE company_state 
                    SET version = MAX(COALESCE(version, 0) + 1, :ver),
                        updated_at = :upsql,
                        data = json_set(
                            data,
                            '$.authVault', json(:vlt),
                            '$.auxRoleDept', :ard,
                            '$.auxRoleRequest', json(:arr),
                            '$.authUpdatedAt', :au,
                            '$.updatedAt', :up
                        )
                    WHERE company_id = :cid
                ");
                $upCoStmt->execute([
                    ':ver' => (int)$currentState['version'],
                    ':upsql' => $now,
                    ':vlt' => json_encode($upCo['authVault'] ?? [], JSON_UNESCAPED_UNICODE),
                    ':ard' => $upCo['auxRoleDept'] ?? null,
                    ':arr' => json_encode($upCo['auxRoleRequest'] ?? ['status' => 'INACTIVO', 'dept' => '', 'pin' => '', 'updatedAt' => $now], JSON_UNESCAPED_UNICODE),
                    ':au' => $coAuthStamp,
                    ':up' => $now,
                    ':cid' => $id
                ]);
            }
            commitTx($pdo);

            $savedCu = (int)($currentState['config']['updatedAt'] ?? 0);
            $etag = 'W/"v-' . $currentState['version'] . '-' . $savedCu . '-coord"';
            header('ETag: ' . $etag);
            $credResp = ['success' => true, 'newVersion' => $currentState['version'], 'etag' => $etag];
            if ($type === 'teacher' && $id === ($auth['role'] ?? '')) {
                $credResp['token'] = issueSignedSessionToken($pdo, ['typ' => 'T', 'role' => $id, 'stamp' => $now]);
                $credResp['pinStamp'] = $now;
            }
            echo json_encode($credResp);
            exit;
        }

        rollbackQuietly($pdo);
        http_response_code(405);
        echo json_encode(['error' => 'Method Not Allowed']);
        exit;
    }

    // -------------------------------------------------------------------------
    // E. ENDPOINT: /api/admin/reset
    // -------------------------------------------------------------------------
    if ($endpoint === 'admin/reset') {
        if ($method === 'POST') {
            $auth = verifySession($pdo);
            if (empty($auth['isCoordinator'])) {
                http_response_code(403);
                echo json_encode(['error' => 'UNAUTHORIZED_RESET', 'message' => 'Privilegios de Coordinación requeridos']);
                exit;
            }

            $resetBody = json_decode($rawInput, true) ?? [];
            $providedCode = trim((string)($resetBody['code'] ?? ''));
            $validResetCode = ($providedCode !== '' && (
                hash_equals(MARS_TEACHER_MASTER_CODE, $providedCode) ||
                hash_equals('MASTER_MARS_2026', $providedCode)
            ));
            if (!$validResetCode) {
                http_response_code(403);
                echo json_encode(['error' => 'INVALID_MASTER_CODE', 'message' => 'Clave maestra de Coordinación incorrecta o ausente.'], JSON_UNESCAPED_UNICODE);
                exit;
            }

            beginImmediateTx($pdo);
            $stmt = $pdo->query("SELECT data FROM state WHERE id = 'current'");
            $row = $stmt->fetch();
            $currentState = $row ? json_decode($row['data'], true) : [];
            if (!is_array($currentState)) {
                $currentState = [];
            }
            ensureTestCompaniesInState($currentState);

            $now = (int)round(microtime(true) * 1000);
            $newEpoch = ((int)($currentState['resetEpoch'] ?? 0)) + 1;
            $newVersion = ((int)($currentState['version'] ?? 0)) + 1;

            // Limpieza completa de todas las empresas a estado virgen (18 entregables pendientes, 2400 €v)
            foreach ($currentState['companies'] ?? [] as $cid => &$co) {
                $co['balance'] = 2400;
                $co['logo'] = null;
                $co['slogan'] = '';
                $co['mission'] = '';
                $co['valueProposition'] = '';
                $co['pendingSlogan'] = null;
                $co['pendingMission'] = null;
                $co['brandStatus'] = null;
                $co['nameChangeStatus'] = null;
                $co['pendingName'] = null;
                $co['nameChangeReason'] = null;
                $co['nameChangeRequest'] = null;
                $co['auxRoleDept'] = null;
                $co['auxRoleRequest'] = [
                    'status' => 'INACTIVO',
                    'dept' => '',
                    'pin' => '',
                    'updatedAt' => $now
                ];
                if (isset($co['authVault']['roles']['AUXILIAR']) && $cid !== 'sandbox_master' && $cid !== 'sandbox_student') {
                    unset($co['authVault']['roles']['AUXILIAR'], $co['roles']['AUXILIAR']);
                }
                $co['deliverables'] = new \stdClass();
                $co['grades'] = new \stdClass();
                $co['contracts'] = new \stdClass();
                $co['phaseBalances'] = new \stdClass();
                $co['pressReleases'] = new \stdClass();
                $co['launchLicense'] = null;
                $co['sponsorAwarded'] = null;
                $co['sponsorData'] = null;
                $co['executiveResolutions'] = [];
                $co['meetingMinutes'] = [];
                $co['specialItemRequests'] = [];
                $co['coordinatorReports'] = [];
                $co['orders'] = [];
                $co['cart'] = [];
                $co['ledger'] = [];
                $co['deletedLedgerTxIds'] = [];
                $co['realCosts'] = [];
                $co['flightTests'] = [];
                $co['votingMotions'] = [];
                $co['aiPrompts'] = [];
                $co['marketingCampaigns'] = [];
                $co['inactivityReports'] = [];
                $co['notifications'] = [];
                $co['sanctions'] = [];
                $co['revokedSanctionIds'] = [];
                $co['crisisAlerts'] = [];
                $co['bom'] = [];
                $co['deletedFlightTestIds'] = [];
                $co['loginStats'] = ['totalLogins' => 0, 'roles' => new \stdClass()];
                $co['brandApproval'] = [
                    'status' => 'APROBADO',
                    'pendingLogo' => null,
                    'pendingSlogan' => '',
                    'feedback' => '',
                    'updatedAt' => 0
                ];
                $co['updatedAt'] = $now;
            }
            unset($co);

            $currentState['catalog'] = getOfficialCatalogDefinition();
            $currentState['b2bMarket'] = [];
            $currentState['b2bContracts'] = [];
            $currentState['securityIncidents'] = [];
            $currentState['suggestionsToAlex'] = [];
            $currentState['pendingCustom'] = [];
            $currentState['news'] = [];
            $currentState['officialNews'] = [];
            $currentState['printEditions'] = [];
            $currentState['printAdLibrary'] = [];
            $currentState['deletedPrintAdIds'] = [];
            $currentState['deletedPrintEditionIds'] = [];
            $currentState['pressReleases'] = [];
            $currentState['deletedNewsIds'] = [];
            $currentState['deletedOfficialNewsIds'] = [];
            $currentState['deletedSuggestionIds'] = [];
            $currentState['deletedCompanyIds'] = [];
            $currentState['deletedCatalogIds'] = [];
            $currentState['deletedPendingCustomIds'] = [];
            $currentState['dismissedNotificationIds'] = [];
            $currentState['recordHistory'] = [];
            $currentState['telemetry'] = ['totalLogins' => 0, 'sessions' => []];
            $currentState['finalContest'] = [
                'finalists' => new \stdClass(),
                'launches' => new \stdClass(),
                'podium' => ['first' => null, 'second' => null, 'third' => null],
                'roleAwards' => ['CEO' => null, 'TECNICO' => null, 'FINANZAS' => null, 'MARKETING' => null, 'OPERACIONES' => null],
                'published' => false,
                'publishedAt' => null,
                'updatedAt' => $now
            ];
            if (!isset($currentState['config']) || !is_array($currentState['config'])) {
                $currentState['config'] = [];
            }
            $currentState['config']['nextOrderId'] = 1001;
            $currentState['config']['orbita'] = ['currentEditionNumber' => 0];
            $currentState['config']['updatedAt'] = $now;
            $currentState['resetEpoch'] = $newEpoch;
            $currentState['version'] = $newVersion;
            $currentState['lastUpdated'] = $now;

            $saveStmt = $pdo->prepare("UPDATE state SET data = :data, updated_at = CURRENT_TIMESTAMP WHERE id = 'current'");
            $saveStmt->execute([':data' => json_encode($currentState, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES)]);
            syncStateMeta($pdo, $currentState);

            $pdo->exec("DELETE FROM company_state");
            $pdo->exec("DELETE FROM news_views");
            try {
                $pdo->exec("DELETE FROM orbita_reads");
                $pdo->exec("DELETE FROM bitacora_ia_urls");
                $pdo->exec("DELETE FROM vip_access_log");
            } catch (\Throwable $e) {}
            commitTx($pdo);

            echo json_encode([
                'success' => true,
                'resetEpoch' => $newEpoch,
                'version' => $newVersion,
                'message' => 'Reset transaccional SQLite completado'
            ]);
            exit;
        }

        http_response_code(405);
        echo json_encode(['error' => 'Method Not Allowed']);
        exit;
    }

    // -------------------------------------------------------------------------
    // C2. ENDPOINT: /api/telemetry/vip (Accesos del lector invitado VIP-0000)
    // -------------------------------------------------------------------------
    if ($endpoint === 'telemetry/vip' && $method === 'GET') {
        $vAuth = verifySession($pdo);
        if (empty($vAuth['isCoordinator'])) {
            http_response_code(403);
            echo json_encode(['error' => 'COORDINATOR_ONLY']);
            exit;
        }
        $pdo->exec("
            CREATE TABLE IF NOT EXISTS vip_access_log (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                accessed_at INTEGER NOT NULL
            )
        ");
        $nowSec = time();
        $tz = new \DateTimeZone('Europe/Madrid');
        $todayDt = new \DateTimeImmutable('today', $tz);
        $todayStart = $todayDt->getTimestamp();
        $weekStart = $nowSec - (7 * 86400);

        $totalLogins = (int)$pdo->query("SELECT COUNT(*) FROM vip_access_log")->fetchColumn();
        $stmtToday = $pdo->prepare("SELECT COUNT(*) FROM vip_access_log WHERE accessed_at >= :t");
        $stmtToday->execute([':t' => $todayStart]);
        $todayLogins = (int)$stmtToday->fetchColumn();

        $stmtWeek = $pdo->prepare("SELECT COUNT(*) FROM vip_access_log WHERE accessed_at >= :w");
        $stmtWeek->execute([':w' => $weekStart]);
        $last7DaysLogins = (int)$stmtWeek->fetchColumn();

        $lastLoginAt = (int)$pdo->query("SELECT COALESCE(MAX(accessed_at), 0) FROM vip_access_log")->fetchColumn();

        $stmtRecent = $pdo->query("SELECT accessed_at FROM vip_access_log ORDER BY accessed_at DESC, id DESC LIMIT 30");
        $recentRows = $stmtRecent ? $stmtRecent->fetchAll(\PDO::FETCH_COLUMN) : [];
        $recentAccesses = array_map('intval', $recentRows ?: []);

        $cutoff14 = $todayDt->modify('-13 days')->getTimestamp();
        $stmt14 = $pdo->prepare("SELECT accessed_at FROM vip_access_log WHERE accessed_at >= :c ORDER BY accessed_at DESC");
        $stmt14->execute([':c' => $cutoff14]);
        $dayCounts = [];
        foreach (($stmt14->fetchAll(\PDO::FETCH_COLUMN) ?: []) as $tsVal) {
            $dKey = (new \DateTimeImmutable('@' . (int)$tsVal))->setTimezone($tz)->format('Y-m-d');
            $dayCounts[$dKey] = ($dayCounts[$dKey] ?? 0) + 1;
        }
        $dailySummary = [];
        foreach ($dayCounts as $day => $cnt) {
            $dailySummary[] = ['date' => $day, 'count' => $cnt];
        }

        header('Cache-Control: no-store, no-cache, must-revalidate, max-age=0');
        echo json_encode([
            'totalLogins' => $totalLogins,
            'todayLogins' => $todayLogins,
            'last7DaysLogins' => $last7DaysLogins,
            'lastLoginAt' => $lastLoginAt,
            'dailySummary' => $dailySummary,
            'recentAccesses' => $recentAccesses
        ], JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
        exit;
    }

    // -------------------------------------------------------------------------
    // D. ENDPOINTS DE PERIÓDICO ORBITAL REPORT (SNAPI v4 + EXTRACTOR + TRADUCTOR + PROXY IMG)
    // -------------------------------------------------------------------------
    if ($endpoint === 'news/image' || $endpoint === 'news/wire' || $endpoint === 'news/article' || $endpoint === 'news/translate' || $endpoint === 'news/view' || $endpoint === 'news/top') {
        $isAllowedNewsHttpUrl = function (string $url): bool {
            $parts = @parse_url($url);
            if (!$parts || empty($parts['scheme']) || empty($parts['host'])) return false;
            $scheme = strtolower($parts['scheme']);
            if ($scheme !== 'http' && $scheme !== 'https') return false;
            $host = strtolower($parts['host']);
            if ($host === 'localhost' || $host === '127.0.0.1' || $host === '::1') return false;
            $ip = @gethostbyname($host);
            if ($ip && filter_var($ip, FILTER_VALIDATE_IP)) {
                if (!filter_var($ip, FILTER_VALIDATE_IP, FILTER_FLAG_NO_PRIV_RANGE | FILTER_FLAG_NO_RES_RANGE)) {
                    return false;
                }
            }
            return true;
        };

        $httpGetServer = function (string $url, int $timeout = 10, bool $isImage = false) use ($isAllowedNewsHttpUrl): array {
            if (function_exists('curl_init')) {
                $curUrl = $url;
                for ($hop = 0; $hop < 3; $hop++) {
                    $ch = curl_init($curUrl);
                    curl_setopt_array($ch, [
                        CURLOPT_RETURNTRANSFER => true,
                        CURLOPT_HEADER => true,
                        CURLOPT_FOLLOWLOCATION => false,
                        CURLOPT_TIMEOUT => $timeout,
                        CURLOPT_CONNECTTIMEOUT => 5,
                        CURLOPT_SSL_VERIFYPEER => true,
                        CURLOPT_USERAGENT => 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36',
                        CURLOPT_HTTPHEADER => $isImage
                            ? ['Accept: image/avif,image/webp,image/apng,image/*,*/*;q=0.8']
                            : ['Accept: text/html,application/xhtml+xml,application/json;q=0.9,*/*;q=0.8', 'Accept-Language: en-US,en;q=0.9,es;q=0.8']
                    ]);
                    $raw = curl_exec($ch);
                    $code = (int)curl_getinfo($ch, CURLINFO_HTTP_CODE);
                    $hdrSize = (int)curl_getinfo($ch, CURLINFO_HEADER_SIZE);
                    $ctype = (string)curl_getinfo($ch, CURLINFO_CONTENT_TYPE);
                    curl_close($ch);
                    if (!is_string($raw)) break;
                    $hdrs = substr($raw, 0, $hdrSize);
                    $body = substr($raw, $hdrSize);
                    if (in_array($code, [301, 302, 303, 307, 308], true) && preg_match('/^Location:\s*(.+)$/im', $hdrs, $lm)) {
                        $loc = trim($lm[1]);
                        if (strpos($loc, '//') === 0) {
                            $p = @parse_url($curUrl);
                            $loc = ($p['scheme'] ?? 'https') . ':' . $loc;
                        } elseif (strpos($loc, '/') === 0) {
                            $p = @parse_url($curUrl);
                            $loc = ($p['scheme'] ?? 'https') . '://' . ($p['host'] ?? '') . $loc;
                        }
                        if (!$isAllowedNewsHttpUrl($loc)) break;
                        $curUrl = $loc;
                        continue;
                    }
                    if ($code >= 200 && $code < 300) {
                        return ['ok' => true, 'body' => $body, 'code' => $code, 'contentType' => $ctype];
                    }
                    break;
                }
            }
            $ctx = stream_context_create([
                'http' => [
                    'method' => 'GET',
                    'timeout' => $timeout,
                    'follow_location' => 0,
                    'header' => "User-Agent: Mozilla/5.0 (Windows NT 10.0; Win64; x64) Chrome/126.0.0.0 Safari/537.36\r\n"
                ]
            ]);
            $body = @file_get_contents($url, false, $ctx);
            if (is_string($body) && $body !== '') {
                return ['ok' => true, 'body' => $body, 'code' => 200, 'contentType' => ''];
            }
            return ['ok' => false, 'body' => '', 'code' => 0, 'contentType' => ''];
        };

        $translateServer = function (string $text, string $from = 'en', string $to = 'es') use ($httpGetServer): string {
            $clean = trim($text);
            if ($clean === '' || $from === $to) return $clean;
            $chunks = preg_split('/\n{2,}/', $clean) ?: [$clean];
            $outParts = [];
            foreach ($chunks as $chunk) {
                $chunk = trim($chunk);
                if ($chunk === '') continue;
                $tr = '';
                $gUrl = 'https://translate.googleapis.com/translate_a/single?client=gtx&sl=' . rawurlencode($from) . '&tl=' . rawurlencode($to) . '&dt=t&q=' . rawurlencode(mb_substr($chunk, 0, 1800, 'UTF-8'));
                $res = $httpGetServer($gUrl, 8, false);
                if ($res['ok'] && $res['body'] !== '') {
                    $json = json_decode($res['body'], true);
                    if (is_array($json) && isset($json[0]) && is_array($json[0])) {
                        $buf = '';
                        foreach ($json[0] as $seg) {
                            if (is_array($seg) && isset($seg[0])) $buf .= (string)$seg[0];
                        }
                        $tr = trim($buf);
                    }
                }
                if ($tr === '') {
                    $mmUrl = 'https://api.mymemory.translated.net/get?q=' . rawurlencode(mb_substr($chunk, 0, 480, 'UTF-8')) . '&langpair=' . rawurlencode($from . '|' . $to);
                    $res2 = $httpGetServer($mmUrl, 8, false);
                    if ($res2['ok'] && $res2['body'] !== '') {
                        $j2 = json_decode($res2['body'], true);
                        $cand = trim((string)($j2['responseData']['translatedText'] ?? ''));
                        if ($cand !== '' && stripos($cand, 'MYMEMORY WARNING') === false) {
                            $tr = $cand;
                        }
                    }
                }
                $outParts[] = ($tr !== '') ? $tr : $chunk;
            }
            return implode("\n\n", $outParts);
        };

        if ($endpoint === 'news/translate' && $method === 'POST') {
            $tAuth = verifySession($pdo);
            if (empty($tAuth['authorized'])) {
                http_response_code(403);
                echo json_encode(['error' => 'FORBIDDEN']);
                exit;
            }
            $tBody = json_decode($rawInput, true);
            $txt = trim((string)($tBody['text'] ?? ''));
            $from = trim((string)($tBody['from'] ?? 'es'));
            $to = trim((string)($tBody['to'] ?? 'en'));
            $translated = ($txt !== '') ? $translateServer($txt, $from, $to) : '';
            echo json_encode(['translatedText' => $translated], JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
            exit;
        }

        if ($endpoint === 'news/image') {
            $imgUrl = trim((string)($_GET['url'] ?? ''));
            if ($imgUrl !== '' && $isAllowedNewsHttpUrl($imgUrl)) {
                $cacheDir = dirname(__DIR__) . '/data/media/news_cache';
                $cacheHash = sha1($imgUrl);
                $extMimeMap = [
                    'jpg' => 'image/jpeg',
                    'png' => 'image/png',
                    'webp' => 'image/webp',
                    'gif' => 'image/gif'
                ];
                foreach ($extMimeMap as $cExt => $cMime) {
                    $cachedFile = $cacheDir . '/' . $cacheHash . '.' . $cExt;
                    if (is_file($cachedFile) && (time() - (int)@filemtime($cachedFile)) < 86400) {
                        header('Content-Type: ' . $cMime);
                        header('Cache-Control: public, max-age=86400');
                        readfile($cachedFile);
                        exit;
                    }
                }
                $res = $httpGetServer($imgUrl, 9, true);
                if ($res['ok'] && strlen($res['body']) > 256 && strlen($res['body']) <= 4 * 1024 * 1024) {
                    $ctype = strtolower(trim(explode(';', $res['contentType'])[0] ?? ''));
                    if (strpos($ctype, 'image/') !== 0) {
                        $finfo = class_exists('finfo') ? new \finfo(FILEINFO_MIME_TYPE) : null;
                        $detected = $finfo ? (string)$finfo->buffer($res['body']) : '';
                        if (strpos($detected, 'image/') === 0) $ctype = $detected;
                    }
                    if (strpos($ctype, 'image/') === 0 && $ctype !== 'image/svg+xml') {
                        $saveExt = $ctype === 'image/png' ? 'png' : ($ctype === 'image/webp' ? 'webp' : ($ctype === 'image/gif' ? 'gif' : 'jpg'));
                        if (!is_dir($cacheDir)) {
                            @mkdir($cacheDir, 0755, true);
                        }
                        if (is_dir($cacheDir)) {
                            $tmpFile = $cacheDir . '/' . $cacheHash . '.' . $saveExt . '.tmp_' . uniqid('', true);
                            if (@file_put_contents($tmpFile, $res['body']) !== false) {
                                @rename($tmpFile, $cacheDir . '/' . $cacheHash . '.' . $saveExt);
                            }
                        }
                        header('Content-Type: ' . $ctype);
                        header('Cache-Control: public, max-age=86400');
                        echo $res['body'];
                        exit;
                    }
                }
            }
            header('Content-Type: image/svg+xml; charset=utf-8');
            header('Cache-Control: public, max-age=3600');
            echo '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1280 720"><defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#111827"/><stop offset="100%" stop-color="#1e293b"/></linearGradient></defs><rect width="1280" height="720" fill="url(#g)"/><g stroke="#cbd5e1" stroke-opacity="0.15"><path d="M0 180H1280M0 360H1280M0 540H1280M320 0V720M640 0V720M960 0V720"/></g><polygon points="640,120 685,250 685,460 595,460 595,250" fill="#f8fafc" fill-opacity="0.9"/><polygon points="595,380 540,490 595,460" fill="#991b1b"/><polygon points="685,380 740,490 685,460" fill="#991b1b"/><text x="640" y="575" text-anchor="middle" fill="#e2e8f0" font-family="Georgia, serif" font-size="34" font-weight="bold" letter-spacing="4">Órbita. // ARCHIVO FOTOGRÁFICO</text></svg>';
            exit;
        }

        if ($endpoint === 'news/view' && $method === 'POST') {
            $vAuth = verifySession($pdo);
            if (empty($vAuth['authorized']) && empty($vAuth['isVip']) && empty($vAuth['isStudent']) && empty($vAuth['isTeacher'])) {
                http_response_code(401);
                echo json_encode(['error' => 'SESSION_REQUIRED']);
                exit;
            }
            $vBody = json_decode($rawInput, true);
            $articleId = trim((string)($vBody['articleId'] ?? ($vBody['article_id'] ?? '')));
            if (!preg_match('/^[A-Za-z0-9_.-]{3,80}$/', $articleId)) {
                http_response_code(400);
                echo json_encode(['error' => 'INVALID_ARTICLE_ID']);
                exit;
            }
            $nowSec = time();
            $isVipViewer = !empty($vAuth['isVip']) || strtoupper((string)($vAuth['role'] ?? '')) === 'VIP_READER';
            $vipInc = $isVipViewer ? 1 : 0;
            $stmtV = $pdo->prepare("
                INSERT INTO news_views (article_id, views, vip_views, updated_at)
                VALUES (:id, 1, :vip, :u)
                ON CONFLICT(article_id) DO UPDATE SET views = views + 1, vip_views = COALESCE(vip_views, 0) + :vip, updated_at = :u
            ");
            $stmtV->execute([':id' => $articleId, ':vip' => $vipInc, ':u' => $nowSec]);
            if (!empty($vAuth['isStudent']) && !empty($vAuth['coId'])) {
                try {
                    $stmtRead = $pdo->prepare("
                        INSERT OR IGNORE INTO orbita_reads (article_id, company_id, role, read_at)
                        VALUES (:aid, :cid, :role, :ts)
                    ");
                    $stmtRead->execute([
                        ':aid' => $articleId,
                        ':cid' => (string)$vAuth['coId'],
                        ':role' => (string)($vAuth['role'] ?? 'ESTUDIANTE'),
                        ':ts' => $nowSec
                    ]);
                } catch (\Throwable $e) {}
            }
            $stmtGet = $pdo->prepare("SELECT views, COALESCE(vip_views, 0) AS vip_views FROM news_views WHERE article_id = :id");
            $stmtGet->execute([':id' => $articleId]);
            $vRow = $stmtGet->fetch();
            echo json_encode([
                'ok' => true,
                'articleId' => $articleId,
                'views' => (int)($vRow['views'] ?? 1),
                'vipViews' => (int)($vRow['vip_views'] ?? $vipInc)
            ], JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
            exit;
        }

        if ($endpoint === 'news/top' && $method === 'GET') {
            $limit = max(1, min(200, (int)($_GET['limit'] ?? 20)));
            $stmtTop = $pdo->prepare("SELECT article_id, views, COALESCE(vip_views, 0) AS vip_views, updated_at FROM news_views WHERE views > 0 ORDER BY views DESC, updated_at DESC LIMIT :lim");
            $stmtTop->bindValue(':lim', $limit, \PDO::PARAM_INT);
            $stmtTop->execute();
            $topRows = $stmtTop->fetchAll();
            $topItems = [];
            foreach ($topRows as $trRow) {
                $topItems[] = [
                    'articleId' => (string)$trRow['article_id'],
                    'views' => (int)$trRow['views'],
                    'vipViews' => (int)($trRow['vip_views'] ?? 0),
                    'updatedAt' => (int)($trRow['updated_at'] ?? 0)
                ];
            }
            header('Cache-Control: no-store, no-cache, must-revalidate, max-age=0');
            echo json_encode(['items' => $topItems], JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
            exit;
        }

        if ($endpoint === 'news/wire') {
            $sectionMap = [
                'nasa' => 'nasa',
                'lanzamientos' => 'launch',
                'tecnologia' => 'technology',
                'industria' => 'industry',
                'juguetes' => 'lego'
            ];
            $rawSection = strtolower(trim((string)($_GET['section'] ?? '')));
            $secKey = isset($sectionMap[$rawSection]) ? $rawSection : '';
            $q = $secKey !== '' ? $sectionMap[$secKey] : trim((string)($_GET['q'] ?? 'rocket'));
            if ($q === '') $q = 'rocket';
            $forceReq = ((string)($_GET['force'] ?? '0') === '1');
            $nowSec = time();

            if ($forceReq) {
                $wAuth = verifySession($pdo);
                if (empty($wAuth['isCoordinator'])) {
                    http_response_code(403);
                    echo json_encode(['error' => 'COORDINATOR_ONLY_REFRESH']);
                    exit;
                }
                $cdKey = 'wire_cd_' . md5(($secKey !== '' ? $secKey : strtolower($q)));
                $stmtCd = $pdo->prepare("SELECT updated_at FROM news_cache WHERE cache_key = :k");
                $stmtCd->execute([':k' => $cdKey]);
                $cdRow = $stmtCd->fetch();
                if ($cdRow && ($nowSec - (int)$cdRow['updated_at']) < 60) {
                    $retryAfter = 60 - ($nowSec - (int)$cdRow['updated_at']);
                    http_response_code(429);
                    echo json_encode(['error' => 'COOLDOWN', 'retryAfterSec' => max(1, $retryAfter)]);
                    exit;
                }
                $pdo->prepare("INSERT OR REPLACE INTO news_cache (cache_key, payload, updated_at) VALUES (:k, '1', :u)")
                    ->execute([':k' => $cdKey, ':u' => $nowSec]);
            }

            $cacheKey = 'wire_' . md5(($secKey !== '' ? $secKey . ':' : '') . strtolower($q));
            $stmtC = $pdo->prepare("SELECT payload, updated_at FROM news_cache WHERE cache_key = :k");
            $stmtC->execute([':k' => $cacheKey]);
            $cRow = $stmtC->fetch();
            $cachedPayload = ($cRow && !empty($cRow['payload'])) ? json_decode((string)$cRow['payload'], true) : null;
            $hasStale = (is_array($cachedPayload) && !empty($cachedPayload['results']));

            if (!$forceReq && $hasStale && ($nowSec - (int)$cRow['updated_at']) < 1800) {
                $cachedPayload['source'] = 'cache';
                $cachedPayload['section'] = $secKey !== '' ? $secKey : 'general';
                echo json_encode($cachedPayload, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
                exit;
            }

            // Bloqueo anti-avalancha (single-flight 20s) si no es recarga forzada de Coordinación
            $lockKey = 'wire_lock_' . md5(($secKey !== '' ? $secKey : strtolower($q)));
            if (!$forceReq && $hasStale) {
                $stmtL = $pdo->prepare("SELECT updated_at FROM news_cache WHERE cache_key = :k");
                $stmtL->execute([':k' => $lockKey]);
                $lRow = $stmtL->fetch();
                if ($lRow && ($nowSec - (int)$lRow['updated_at']) < 20) {
                    $cachedPayload['source'] = 'stale_fallback';
                    $cachedPayload['section'] = $secKey !== '' ? $secKey : 'general';
                    echo json_encode($cachedPayload, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
                    exit;
                }
            }
            $pdo->prepare("INSERT OR REPLACE INTO news_cache (cache_key, payload, updated_at) VALUES (:k, '1', :u)")
                ->execute([':k' => $lockKey, ':u' => $nowSec]);

            $translateBatchServer = function (array $texts) use ($httpGetServer, $translateServer): array {
                $count = count($texts);
                if ($count === 0) return [];
                $out = array_fill(0, $count, '');
                $sep = "\n[[S]]\n";
                $chunks = [];
                $curIdx = [];
                $curLen = 0;
                foreach ($texts as $idx => $txt) {
                    $clean = trim(str_replace('[[S]]', ' ', (string)$txt));
                    $len = mb_strlen($clean, 'UTF-8');
                    if (!empty($curIdx) && ($curLen + $len + 8) > 1350) {
                        $chunks[] = $curIdx;
                        $curIdx = [];
                        $curLen = 0;
                    }
                    $curIdx[] = [$idx, $clean];
                    $curLen += $len + 8;
                }
                if (!empty($curIdx)) $chunks[] = $curIdx;

                foreach ($chunks as $chunk) {
                    $joined = implode($sep, array_map(function ($pair) { return $pair[1]; }, $chunk));
                    if (trim($joined) === '') continue;
                    $gUrl = 'https://translate.googleapis.com/translate_a/single?client=gtx&sl=en&tl=es&dt=t&q=' . rawurlencode(mb_substr($joined, 0, 1750, 'UTF-8'));
                    $res = $httpGetServer($gUrl, 7, false);
                    $translatedWhole = '';
                    if ($res['ok'] && $res['body'] !== '') {
                        $json = json_decode($res['body'], true);
                        if (is_array($json) && isset($json[0]) && is_array($json[0])) {
                            foreach ($json[0] as $seg) {
                                if (is_array($seg) && isset($seg[0])) $translatedWhole .= (string)$seg[0];
                            }
                        }
                    }
                    $parts = preg_split('/\s*\[\[\s*S\s*\]\]\s*/u', trim($translatedWhole));
                    if (is_array($parts) && count($parts) === count($chunk)) {
                        foreach ($chunk as $pos => $pair) {
                            $cand = trim((string)$parts[$pos]);
                            $out[$pair[0]] = ($cand !== '') ? $cand : $pair[1];
                        }
                    } else {
                        // Respaldo seguro por ítem o inglés si el separador cambió
                        foreach ($chunk as $pair) {
                            $fallbackTr = (count($chunk) <= 4) ? $translateServer($pair[1], 'en', 'es') : $pair[1];
                            $out[$pair[0]] = ($fallbackTr !== '') ? $fallbackTr : $pair[1];
                        }
                    }
                }
                return $out;
            };

            $queries = [$q];
            if ($secKey === 'lanzamientos') {
                $queries = ['launch', 'rocket'];
            } elseif ($secKey === 'juguetes') {
                $queries = ['lego', 'toy', 'model'];
            }
            $rawResults = [];
            foreach ($queries as $tryQ) {
                $snapiUrl = 'https://api.spaceflightnewsapi.net/v4/articles/?limit=6&search=' . rawurlencode($tryQ);
                $res = $httpGetServer($snapiUrl, 8, false);
                if ($res['ok'] && $res['body'] !== '') {
                    $decoded = json_decode($res['body'], true);
                    $cand = is_array($decoded['results'] ?? null) ? $decoded['results'] : [];
                    if (!empty($cand)) {
                        $rawResults = $cand;
                        break;
                    }
                }
            }
            $items = [];
            if (!empty($rawResults)) {
                $titlesToTr = [];
                $summariesToTr = [];
                $filtered = [];
                foreach ($rawResults as $art) {
                    if (!is_array($art) || empty($art['title'])) continue;
                    $tEn = trim((string)$art['title']);
                    $sEn = trim((string)($art['summary'] ?? ''));
                    $filtered[] = $art;
                    $titlesToTr[] = $tEn;
                    $summariesToTr[] = mb_substr($sEn, 0, 500, 'UTF-8');
                }
                $titlesEs = $translateBatchServer($titlesToTr);
                $summariesEs = $translateBatchServer($summariesToTr);
                foreach ($filtered as $idx => $art) {
                    $tEn = trim((string)$art['title']);
                    $sEn = trim((string)($art['summary'] ?? ''));
                    $rawImg = (string)($art['image_url'] ?? '');
                    $proxyImg = ($rawImg !== '' && $isAllowedNewsHttpUrl($rawImg))
                        ? ('/api/news/image?url=' . rawurlencode($rawImg))
                        : '';
                    $items[] = [
                        'id' => (string)($art['id'] ?? md5($tEn)),
                        'title' => $tEn,
                        'titleEs' => (string)($titlesEs[$idx] ?? $tEn),
                        'summary' => $sEn,
                        'summaryEs' => (string)($summariesEs[$idx] ?? $sEn),
                        'news_site' => (string)($art['news_site'] ?? 'Aerospace Wire'),
                        'published_at' => (string)($art['published_at'] ?? ''),
                        'url' => (string)($art['url'] ?? ''),
                        'image_url' => $rawImg,
                        'proxy_image_url' => $proxyImg
                    ];
                }
            }
            if (empty($items) && $hasStale) {
                $cachedPayload['source'] = 'stale_fallback';
                $cachedPayload['section'] = $secKey !== '' ? $secKey : 'general';
                echo json_encode($cachedPayload, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
                exit;
            }
            $outPayload = [
                'results' => $items,
                'cachedAt' => $nowSec,
                'source' => 'live',
                'section' => $secKey !== '' ? $secKey : 'general'
            ];
            if (!empty($items)) {
                $pdo->prepare("INSERT OR REPLACE INTO news_cache (cache_key, payload, updated_at) VALUES (:k, :p, :u)")
                    ->execute([':k' => $cacheKey, ':p' => json_encode($outPayload, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES), ':u' => $nowSec]);
            }
            echo json_encode($outPayload, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
            exit;
        }

        if ($endpoint === 'news/article') {
            $aAuth = verifySession($pdo);
            if (empty($aAuth['authorized']) && empty($aAuth['isStudent']) && empty($aAuth['isVip']) && empty($aAuth['isTeacher'])) {
                http_response_code(401);
                echo json_encode(['error' => 'SESSION_REQUIRED']);
                exit;
            }
            $artUrl = trim((string)($_GET['url'] ?? ''));
            $fallbackTitle = trim((string)($_GET['title'] ?? ''));
            $fallbackSummary = trim((string)($_GET['summary'] ?? ''));
            $siteName = trim((string)($_GET['site'] ?? 'Aerospace Press'));
            $fallbackImg = trim((string)($_GET['img'] ?? ''));

            if ($artUrl === '' || !$isAllowedNewsHttpUrl($artUrl)) {
                http_response_code(400);
                echo json_encode(['error' => 'INVALID_ARTICLE_URL']);
                exit;
            }

            $cacheKey = 'art_' . md5($artUrl);
            $stmtC = $pdo->prepare("SELECT payload, updated_at FROM news_cache WHERE cache_key = :k");
            $stmtC->execute([':k' => $cacheKey]);
            $cRow = $stmtC->fetch();
            $nowSec = time();
            if ($cRow && ($nowSec - (int)$cRow['updated_at']) < 86400) {
                $cached = json_decode((string)$cRow['payload'], true);
                if (is_array($cached) && !empty($cached['bodyEn'])) {
                    echo json_encode($cached, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
                    exit;
                }
            }

            $res = $httpGetServer($artUrl, 12, false);
            $paragraphs = [];
            $extractedTitle = $fallbackTitle;
            $extractedImg = $fallbackImg;

            if ($res['ok'] && $res['body'] !== '' && class_exists('DOMDocument')) {
                $html = $res['body'];
                $dom = new \DOMDocument();
                $prevErr = libxml_use_internal_errors(true);
                @$dom->loadHTML('<?xml encoding="utf-8" ?>' . $html, LIBXML_NOWARNING | LIBXML_NOERROR);
                libxml_clear_errors();
                libxml_use_internal_errors($prevErr);

                $xpath = new \DOMXPath($dom);
                foreach ($xpath->query('//script|//style|//noscript|//nav|//header|//footer|//aside|//form') as $node) {
                    if ($node->parentNode) $node->parentNode->removeChild($node);
                }

                $ogImg = $xpath->query('//meta[@property="og:image"]/@content|//meta[@name="twitter:image"]/@content');
                if ($ogImg && $ogImg->length > 0) {
                    $candImg = trim((string)$ogImg->item(0)->nodeValue);
                    if ($candImg !== '' && $isAllowedNewsHttpUrl($candImg)) $extractedImg = $candImg;
                }
                if ($extractedTitle === '') {
                    $ogT = $xpath->query('//meta[@property="og:title"]/@content|//h1');
                    if ($ogT && $ogT->length > 0) $extractedTitle = trim((string)$ogT->item(0)->textContent);
                }

                $pNodes = $xpath->query('//article//p');
                if (!$pNodes || $pNodes->length < 3) {
                    $pNodes = $xpath->query('//main//p|//div[contains(@class,"content") or contains(@class,"article") or contains(@class,"post")]//p|//p');
                }
                $seenP = [];
                if ($pNodes) {
                    foreach ($pNodes as $pNode) {
                        $txt = preg_replace('/\s+/', ' ', trim((string)$pNode->textContent));
                        if ($txt === '' || mb_strlen($txt, 'UTF-8') < 48) continue;
                        if (preg_match('/^(subscribe|sign up|cookie|privacy|advertisement|read more|all rights reserved|follow us)/i', $txt)) continue;
                        $sig = md5($txt);
                        if (isset($seenP[$sig])) continue;
                        $seenP[$sig] = true;
                        $paragraphs[] = $txt;
                        if (count($paragraphs) >= 10) break;
                    }
                }
            }

            if (count($paragraphs) < 2 && $fallbackSummary !== '') {
                $paragraphs = array_values(array_filter(array_merge([$fallbackSummary], $paragraphs)));
            }
            if (empty($paragraphs)) {
                $paragraphs = [$extractedTitle ?: 'Aerospace launch update reported by ' . $siteName . '.'];
            }

            $bodyEn = implode("\n\n", $paragraphs);
            $titleEn = $extractedTitle ?: 'Aerospace Dispatch';
            $titleEs = $translateServer($titleEn, 'en', 'es');
            $bodyEs = $translateServer($bodyEn, 'en', 'es');
            $summaryEs = $fallbackSummary !== '' ? $translateServer($fallbackSummary, 'en', 'es') : '';

            $proxyImg = ($extractedImg !== '' && $isAllowedNewsHttpUrl($extractedImg))
                ? ('/api/news/image?url=' . rawurlencode($extractedImg))
                : '/api/news/image';
            $savedMediaUrl = ($extractedImg !== '') ? saveRemoteImageUrlToMedia($extractedImg) : null;

            $articlePayload = [
                'url' => $artUrl,
                'sourceName' => $siteName,
                'titleEn' => $titleEn,
                'titleEs' => $titleEs,
                'subtitleEn' => $fallbackSummary,
                'subtitleEs' => $summaryEs,
                'bodyEn' => $bodyEn,
                'bodyEs' => $bodyEs,
                'imageUrl' => $savedMediaUrl ?: $proxyImg,
                'savedImageUrl' => $savedMediaUrl,
                'rawImageUrl' => $extractedImg,
                'extractedParagraphs' => count($paragraphs)
            ];

            $pdo->prepare("INSERT OR REPLACE INTO news_cache (cache_key, payload, updated_at) VALUES (:k, :p, :u)")
                ->execute([':k' => $cacheKey, ':p' => json_encode($articlePayload, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES), ':u' => $nowSec]);

            echo json_encode($articlePayload, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
            exit;
        }
    }

    // 404 para cualquier endpoint de API no reconocido
    http_response_code(404);
    echo json_encode([
        'error' => 'ENDPOINT_NOT_FOUND',
        'endpoint' => $endpoint,
        'message' => 'Endpoint API no reconocido en MARS-KET OS'
    ], JSON_UNESCAPED_UNICODE);

} catch (Throwable $e) {
    if (isset($pdo) && $pdo instanceof PDO) {
        rollbackQuietly($pdo);
    }
    http_response_code(500);
    echo json_encode([
        'error' => 'INTERNAL_SERVER_ERROR',
        'message' => $e->getMessage()
    ], JSON_UNESCAPED_UNICODE);
}
