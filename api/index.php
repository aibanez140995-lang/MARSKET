<?php
// api/index.php
// Front-Controller Atómico de MARS-KET OS para Hosting CDMON (Apache + PHP 8.x + SQLite3)
// Versión: v2.1.57

declare(strict_types=1);
date_default_timezone_set('Europe/Madrid');

require_once __DIR__ . '/db.php';
require_once __DIR__ . '/gamification.php';
require_once __DIR__ . '/contracts.php';

// 1. Configuración de Cabeceras Globales y CORS
header('Content-Type: application/json; charset=utf-8');
$reqOrigin = trim((string)($_SERVER['HTTP_ORIGIN'] ?? ''));
$reqHost = strtolower(trim((string)($_SERVER['HTTP_HOST'] ?? '')));
$allowCorsOrigin = '';
if ($reqOrigin !== '') {
    $parsedOrig = parse_url($reqOrigin);
    $origHost = strtolower((string)($parsedOrig['host'] ?? ''));
    $origPort = isset($parsedOrig['port']) ? ':' . $parsedOrig['port'] : '';
    $origHostPort = $origHost . $origPort;
    $envAllowedOrigins = array_filter(array_map('trim', explode(',', (string)(getenv('MARSKET_ALLOWED_ORIGINS') ?: ''))));
    if ($origHost !== '' && (
        ($reqHost !== '' && ($origHost === $reqHost || $origHostPort === $reqHost))
        || in_array($origHost, ['localhost', '127.0.0.1', '::1'], true)
        || in_array($reqOrigin, $envAllowedOrigins, true)
    )) {
        $allowCorsOrigin = $reqOrigin;
    }
}
if ($allowCorsOrigin !== '') {
    header('Access-Control-Allow-Origin: ' . $allowCorsOrigin);
    header('Vary: Origin');
}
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

function isValidEntityIdServer(string $id): bool {
    return $id !== '' && preg_match('/^[A-Za-z0-9_.-]{1,80}$/', $id) === 1;
}

function decodeJsonArray($raw): array {
    if (!is_string($raw) || $raw === '') return [];
    $decoded = json_decode($raw, true);
    return is_array($decoded) ? $decoded : [];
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

function parseMadridDeadlineMsServer($val): int {
    if (!is_string($val)) return parseMsTimestamp($val);
    $trim = trim($val);
    if ($trim === '') return 0;
    $tz = new \DateTimeZone('Europe/Madrid');
    if (preg_match('/^\d{4}-\d{2}-\d{2}$/', $trim)) {
        $dt = \DateTimeImmutable::createFromFormat('Y-m-d H:i:s', $trim . ' 23:59:59', $tz);
        return $dt ? (($dt->getTimestamp() * 1000) + 999) : 0;
    }
    if (preg_match('/^\d{4}-\d{2}-\d{2}[T ]\d{2}:\d{2}$/', $trim)) {
        $norm = str_replace('T', ' ', $trim) . ':59';
        $dt = \DateTimeImmutable::createFromFormat('Y-m-d H:i:s', $norm, $tz);
        return $dt ? (($dt->getTimestamp() * 1000) + 999) : 0;
    }
    return parseMsTimestamp($trim);
}

function isoFromMsServer(int $ms): string {
    $safeMs = max(0, $ms);
    $sec = intdiv($safeMs, 1000);
    $rem = $safeMs % 1000;
    return gmdate('Y-m-d\TH:i:s', $sec) . '.' . sprintf('%03d', $rem) . 'Z';
}

function isoMsNow(int $minAfterMs = 0): string {
    $ms = max((int)round(microtime(true) * 1000), $minAfterMs);
    return isoFromMsServer($ms);
}

/**
 * Calcula el retraso efectivo en ms (Europe/Madrid) donde sábado + domingo (48 h reales)
 * computan como 24 h efectivas (peso 0.5x en fin de semana, 1.0x de lunes a viernes).
 */
function computeEffectiveDelayMsServer(int $startMs, int $endMs): int {
    if ($endMs <= $startMs) return 0;
    $tz = new \DateTimeZone('Europe/Madrid');
    $effectiveMs = 0.0;
    $cursor = $startMs;
    $guard = 0;
    while ($cursor < $endMs && $guard < 4000) {
        $guard++;
        $sec = intdiv($cursor, 1000);
        $dt = (new \DateTimeImmutable('@' . $sec))->setTimezone($tz);
        $dow = (int)$dt->format('N'); // 1=Lun .. 5=Vie, 6=Sáb, 7=Dom
        $nextMidnight = $dt->modify('tomorrow')->setTime(0, 0, 0);
        $nextMs = $nextMidnight->getTimestamp() * 1000;
        if ($nextMs <= $cursor) $nextMs = $cursor + 3600000;
        $chunkEnd = min($endMs, $nextMs);
        $weight = ($dow >= 6) ? 0.5 : 1.0;
        $effectiveMs += ($chunkEnd - $cursor) * $weight;
        $cursor = $chunkEnd;
    }
    return (int)round($effectiveMs);
}

/**
 * Retrocede N horas efectivas (Europe/Madrid, fin de semana = 0.5x) desde un deadline dado.
 */
function subtractEffectiveHoursMsServer(int $deadlineMs, float $hours): int {
    if ($deadlineMs <= 0 || $hours <= 0) return $deadlineMs;
    $tz = new \DateTimeZone('Europe/Madrid');
    $remaining = $hours * 3600000.0;
    $cursor = $deadlineMs;
    $guard = 0;
    while ($remaining > 0 && $guard < 4000) {
        $guard++;
        $sec = intdiv($cursor - 1, 1000);
        $dt = (new \DateTimeImmutable('@' . max(0, $sec)))->setTimezone($tz);
        $dow = (int)$dt->format('N');
        $dayStartMs = $dt->setTime(0, 0, 0)->getTimestamp() * 1000;
        if ($dayStartMs >= $cursor) $dayStartMs = $cursor - 3600000;
        $chunkSpan = (float)($cursor - $dayStartMs);
        $weight = ($dow >= 6) ? 0.5 : 1.0;
        $chunkEff = $chunkSpan * $weight;
        if ($chunkEff >= $remaining) {
            return (int)round($cursor - ($remaining / $weight));
        }
        $remaining -= $chunkEff;
        $cursor = $dayStartMs;
    }
    return $cursor;
}

function formatEffectiveDelayLabelServer(int $delayMs): string {
    if ($delayMs <= 0) return '0 h';
    $totalHours = max(1, (int)ceil($delayMs / 3600000));
    if ($totalHours < 24) return $totalHours . ' h';
    $days = intdiv($totalHours, 24);
    $remH = $totalHours % 24;
    return $remH > 0 ? ($days . ' d ' . $remH . ' h') : ($days . ' d');
}

function formatMadridShortDateServer(int $ms): string {
    if ($ms <= 0) return '';
    try {
        $tz = new \DateTimeZone('Europe/Madrid');
        $dt = (new \DateTimeImmutable('@' . intdiv($ms, 1000)))->setTimezone($tz);
        return $dt->format('d/m/Y H:i');
    } catch (\Throwable $e) {
        return '';
    }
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
        $fA = (string)($ra['firstLogin'] ?? '');
        $fB = (string)($rv['firstLogin'] ?? '');
        $fAMs = parseMsTimestamp($fA);
        $fBMs = parseMsTimestamp($fB);
        $firstLogin = ($fAMs > 0 && ($fBMs <= 0 || $fAMs <= $fBMs)) ? $fA : $fB;
        $byPhA = is_array($ra['firstLoginByPhase'] ?? null) ? $ra['firstLoginByPhase'] : [];
        $byPhB = is_array($rv['firstLoginByPhase'] ?? null) ? $rv['firstLoginByPhase'] : [];
        $mergedByPh = $byPhA;
        foreach ($byPhB as $pK => $pVal) {
            $pMsA = parseMsTimestamp($mergedByPh[$pK] ?? 0);
            $pMsB = parseMsTimestamp($pVal);
            if ($pMsB > 0 && ($pMsA <= 0 || $pMsB < $pMsA)) {
                $mergedByPh[$pK] = $pVal;
            }
        }
        $mergedRoles[$rk] = ['count' => max($cA, $cB), 'lastLogin' => $lastLogin];
        if ($firstLogin !== '') $mergedRoles[$rk]['firstLogin'] = $firstLogin;
        if (!empty($mergedByPh)) $mergedRoles[$rk]['firstLoginByPhase'] = $mergedByPh;
    }
    $out['roles'] = $mergedRoles;
    return $out;
}

function isValidTeacherRole(string $role): bool {
    return preg_match('/^(COORD_[A-Z0-9_]{1,32}|FYQ|ECO|LYE|LEN|MAT|ING)$/', $role) === 1;
}

function beginImmediateTx(PDO $pdo): void {
    if ($pdo->inTransaction()) return;
    $delays = [80000, 150000, 250000];
    for ($attempt = 0; $attempt <= count($delays); $attempt++) {
        try {
            $pdo->exec('BEGIN IMMEDIATE');
            return;
        } catch (\PDOException $e) {
            $msg = strtolower($e->getMessage());
            $isLocked = (strpos($msg, 'locked') !== false || strpos($msg, 'busy') !== false);
            if ($isLocked && $attempt < count($delays)) {
                usleep($delays[$attempt]);
                continue;
            }
            throw $e;
        }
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

function normalizeCompanyDictsForJson(&$co, array $skipKeys = []): void {
    if (!is_array($co)) return;
    $skipMap = !empty($skipKeys) ? array_flip($skipKeys) : [];
    foreach (['deliverables', 'grades', 'contracts', 'phaseBalances', 'pressReleases', 'roles', 'contractWindowOverrides', 'achievements', 'dividendHistory'] as $dictKey) {
        if (isset($skipMap[$dictKey]) && !array_key_exists($dictKey, $co)) {
            continue;
        }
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
    $invPattern = '/[\x00-\x20\x7F\x{00AD}\x{200B}-\x{200F}\x{2028}-\x{202F}\x{2060}-\x{206F}\x{FEFF}]+/u';
    foreach ($node as $k => &$v) {
        if (is_array($v)) {
            stripDangerousUrlsRecursive($v);
        } elseif (is_string($v) && is_string($k) && preg_match('/((url|href|link|logo|image|src)\d*|nanoBananaImage)$/i', $k)) {
            $cleaned = preg_replace($invPattern, '', $v);
            if (!is_string($cleaned) || $cleaned === '') {
                $v = '';
                continue;
            }
            if (preg_match('/^(javascript|vbscript|data:text\/html|data:image\/svg|file|blob):/i', $cleaned)) {
                $v = '';
                continue;
            }
            $isAllowedScheme = preg_match('#^(https?://|/api/media/|\.?/assets/|/?logo\.[a-z0-9]+|data:image/(png|jpe?g|webp|gif);base64,)#i', $cleaned) === 1;
            $v = $isAllowedScheme ? $cleaned : '';
        }
    }
    unset($v);
}

// [Motor de Gamificacion extraido a api/gamification.php]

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

function isPublicIpAddressServer(string $ip): bool {
    $ip = trim($ip);
    if ($ip === '') return false;
    if (stripos($ip, '::ffff:') === 0) {
        $mapped = substr($ip, 7);
        if (filter_var($mapped, FILTER_VALIDATE_IP, FILTER_FLAG_IPV4) === false) {
            return false;
        }
        return filter_var($mapped, FILTER_VALIDATE_IP, FILTER_FLAG_IPV4 | FILTER_FLAG_NO_PRIV_RANGE | FILTER_FLAG_NO_RES_RANGE) !== false;
    }
    if (filter_var($ip, FILTER_VALIDATE_IP, FILTER_FLAG_NO_PRIV_RANGE | FILTER_FLAG_NO_RES_RANGE) === false) {
        return false;
    }
    $lower = strtolower($ip);
    if ($lower === '::1' || $lower === '::' || strpos($lower, 'fe80:') === 0 || strpos($lower, 'fc') === 0 || strpos($lower, 'fd') === 0) {
        return false;
    }
    return true;
}

function resolveSafePublicHttpTargetServer(string $url): ?array {
    $url = trim($url);
    if ($url === '' || strlen($url) > 1000) return null;
    if (preg_match('/[\x00-\x1F\x7F\x{00AD}\x{200B}-\x{200F}\x{2028}-\x{202F}\x{2060}-\x{206F}\x{FEFF}]/u', $url)) {
        return null;
    }
    $parts = @parse_url($url);
    if (!$parts || empty($parts['scheme']) || empty($parts['host'])) return null;
    if (isset($parts['user']) || isset($parts['pass'])) return null;
    $scheme = strtolower((string)$parts['scheme']);
    if ($scheme !== 'http' && $scheme !== 'https') return null;
    $port = isset($parts['port']) ? (int)$parts['port'] : ($scheme === 'https' ? 443 : 80);
    if ($port !== 80 && $port !== 443) return null;

    $rawHost = strtolower(trim((string)$parts['host']));
    $hadBrackets = strlen($rawHost) >= 2 && $rawHost[0] === '[' && substr($rawHost, -1) === ']';
    $cleanHost = trim($rawHost, '[]');
    if ($cleanHost === '' || strpos($cleanHost, '%') !== false) return null;
    if ($cleanHost === 'localhost' || $cleanHost === '127.0.0.1' || $cleanHost === '::1' || $cleanHost === '0.0.0.0') {
        return null;
    }
    if (preg_match('/\.(localhost|local|internal)$/i', $cleanHost)) {
        return null;
    }

    if ($hadBrackets || filter_var($cleanHost, FILTER_VALIDATE_IP) !== false) {
        if (!isPublicIpAddressServer($cleanHost)) return null;
        return ['host' => $cleanHost, 'port' => $port, 'ip' => $cleanHost, 'isLiteralIp' => true];
    }

    $resolvedIps = [];
    if (function_exists('dns_get_record')) {
        $recs = @dns_get_record($cleanHost, DNS_A + DNS_AAAA);
        if (is_array($recs)) {
            foreach ($recs as $rec) {
                $candIp = (string)($rec['ip'] ?? $rec['ipv6'] ?? '');
                if ($candIp !== '') $resolvedIps[] = $candIp;
            }
        }
    }
    if (empty($resolvedIps) && function_exists('gethostbynamel')) {
        $v4List = @gethostbynamel($cleanHost);
        if (is_array($v4List)) {
            foreach ($v4List as $candIp) {
                if (is_string($candIp) && $candIp !== '') $resolvedIps[] = $candIp;
            }
        }
    }
    if (empty($resolvedIps)) return null;
    foreach ($resolvedIps as $rIp) {
        if (!isPublicIpAddressServer($rIp)) return null;
    }
    return ['host' => $cleanHost, 'port' => $port, 'ip' => $resolvedIps[0], 'isLiteralIp' => false];
}

function isAllowedRemoteMediaUrl(string $url): bool {
    return resolveSafePublicHttpTargetServer($url) !== null;
}

function saveRemoteImageUrlToMedia(string $imgUrl): ?string {
    $imgUrl = trim($imgUrl);
    if ($imgUrl === '' || !isAllowedRemoteMediaUrl($imgUrl)) return null;
    if (!function_exists('curl_init')) return null;
    $body = '';
    $ctype = '';
    $curUrl = $imgUrl;
    for ($hop = 0; $hop < 3; $hop++) {
        $target = resolveSafePublicHttpTargetServer($curUrl);
        if ($target === null) break;
        $ch = curl_init($curUrl);
        $curlOpts = [
            CURLOPT_RETURNTRANSFER => true,
            CURLOPT_HEADER => true,
            CURLOPT_FOLLOWLOCATION => false,
            CURLOPT_TIMEOUT => 9,
            CURLOPT_CONNECTTIMEOUT => 5,
            CURLOPT_USERAGENT => 'MARS-KET-Orbita/2.0 (Educational Classroom Press)',
            CURLOPT_SSL_VERIFYPEER => true,
            CURLOPT_PROTOCOLS => CURLPROTO_HTTP | CURLPROTO_HTTPS,
            CURLOPT_REDIR_PROTOCOLS => CURLPROTO_HTTP | CURLPROTO_HTTPS
        ];
        if (empty($target['isLiteralIp'])) {
            $curlOpts[CURLOPT_RESOLVE] = ["{$target['host']}:{$target['port']}:{$target['ip']}"];
        }
        curl_setopt_array($ch, $curlOpts);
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

function hashRateLimitKey(PDO $pdo, string $key): string {
    $secret = function_exists('getServerSigningSecret') ? getServerSigningSecret($pdo) : MARS_VAULT_KEY;
    return hash_hmac('sha256', $key, date('Y-m-d') . '|' . $secret);
}

function checkLoginRateLimit(PDO $pdo, string $key, int $maxAttempts = 8): bool {
    try {
        $now = time();
        $pdo->exec("CREATE TABLE IF NOT EXISTS login_attempts (k TEXT PRIMARY KEY, fails INTEGER NOT NULL DEFAULT 0, reset_at INTEGER NOT NULL)");
        $pdo->prepare("DELETE FROM login_attempts WHERE reset_at < :cutoff")->execute([':cutoff' => $now - 86400]);
        $hashedKey = hashRateLimitKey($pdo, $key);
        $stmt = $pdo->prepare("SELECT fails, reset_at FROM login_attempts WHERE k = :k");
        $stmt->execute([':k' => $hashedKey]);
        $r = $stmt->fetch();
        if ($r && (int)$r['reset_at'] > $now && (int)$r['fails'] >= $maxAttempts) {
            return false;
        }
    } catch (\Exception $e) {}
    return true;
}

function recordLoginAttempt(PDO $pdo, string $key, bool $success): void {
    try {
        $now = time();
        $pdo->exec("CREATE TABLE IF NOT EXISTS login_attempts (k TEXT PRIMARY KEY, fails INTEGER NOT NULL DEFAULT 0, reset_at INTEGER NOT NULL)");
        $pdo->prepare("DELETE FROM login_attempts WHERE reset_at < :cutoff")->execute([':cutoff' => $now - 86400]);
        $hashedKey = hashRateLimitKey($pdo, $key);
        if ($success) {
            $pdo->prepare("DELETE FROM login_attempts WHERE k = :k")->execute([':k' => $hashedKey]);
            return;
        }
        $stmt = $pdo->prepare("SELECT fails, reset_at FROM login_attempts WHERE k = :k");
        $stmt->execute([':k' => $hashedKey]);
        $r = $stmt->fetch();
        $fails = ($r && (int)$r['reset_at'] > $now) ? ((int)$r['fails'] + 1) : 1;
        $resetAt = ($r && (int)$r['reset_at'] > $now) ? (int)$r['reset_at'] : ($now + 300);
        $pdo->prepare("INSERT OR REPLACE INTO login_attempts (k, fails, reset_at) VALUES (:k, :f, :r)")->execute([':k' => $hashedKey, ':f' => $fails, ':r' => $resetAt]);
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
                $stT->closeCursor();
                if ($srvPinStamp > 0 && $tokenStamp < $srvPinStamp) {
                    return ['authorized' => false, 'isCoordinator' => false, 'role' => null, 'isAdmin' => false];
                }
            } catch (\Throwable $e) {
                return ['authorized' => false, 'isCoordinator' => false, 'role' => null, 'isAdmin' => false];
            }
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
                $stS = $pdo->prepare("SELECT json_type(data, '$.\"companies\".\"' || :cid || '\"') AS co_type, json_extract(data, '$.\"companies\".\"' || :cid || '\".authUpdatedAt') AS ast, json_extract(data, '$.\"companies\".\"' || :cid || '\".authVault.roles.AUXILIAR') AS aux_v, json_extract(data, '$.\"companies\".\"' || :cid || '\".roles.AUXILIAR') AS aux_r, json_extract(data, '$.deletedCompanyIds') AS del_ids FROM state WHERE id = 'current'");
                $stS->execute([':cid' => $coId]);
                $rowS = $stS->fetch();
                $stS->closeCursor();
                if (!$rowS || empty($rowS['co_type'])) {
                    return ['authorized' => false, 'isCoordinator' => false, 'role' => null, 'isAdmin' => false];
                }
                if (!empty($rowS['del_ids'])) {
                    $delList = json_decode((string)$rowS['del_ids'], true);
                    if (is_array($delList) && in_array($coId, array_map('strval', $delList), true)) {
                        return ['authorized' => false, 'isCoordinator' => false, 'role' => null, 'isAdmin' => false];
                    }
                }
                $srvAuthStamp = (int)($rowS['ast'] ?? 0);
                if ($srvAuthStamp > 0 && $tokenStamp < $srvAuthStamp) {
                    return ['authorized' => false, 'isCoordinator' => false, 'role' => null, 'isAdmin' => false];
                }
                if ($role === 'AUXILIAR' && !isBuiltinSandboxCid($coId)) {
                    $hasAuxPin = !empty($rowS['aux_v']) || (!empty($rowS['aux_r']) && strtoupper(trim((string)$rowS['aux_r'])) !== 'PROTECTED');
                    if (!$hasAuxPin) {
                        return ['authorized' => false, 'isCoordinator' => false, 'role' => null, 'isAdmin' => false];
                    }
                }
            } catch (\Throwable $e) {
                return ['authorized' => false, 'isCoordinator' => false, 'role' => null, 'isAdmin' => false];
            }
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

function syncCompanyLenDeliverablesServer(array &$co, string $cid = ''): void {
    $co['deliverables'] = is_array($co['deliverables'] ?? null) ? $co['deliverables'] : [];
    $co['pressReleases'] = is_array($co['pressReleases'] ?? null) ? $co['pressReleases'] : [];
    $lenPrMap = ['I' => 'lenPressRelease', 'II' => 'lenAd', 'III' => 'lenReportage', 'IV' => 'lenNews'];
    foreach ($lenPrMap as $ph => $dKey) {
        $deliv = (isset($co['deliverables'][$dKey]) && is_array($co['deliverables'][$dKey])) ? $co['deliverables'][$dKey] : null;
        $pr = (isset($co['pressReleases'][$ph]) && is_array($co['pressReleases'][$ph])) ? $co['pressReleases'][$ph] : null;
        $delivUrl = $deliv ? trim((string)($deliv['driveUrl'] ?? $deliv['url'] ?? '')) : '';
        $prUrl = $pr ? trim((string)($pr['driveUrl'] ?? $pr['docUrl'] ?? '')) : '';
        $delivMs = $deliv ? parseMsTimestamp($deliv['updatedAt'] ?? 0) : 0;
        $prMs = $pr ? max(parseMsTimestamp($pr['updatedAt'] ?? 0), parseMsTimestamp($pr['publishedAt'] ?? 0), parseMsTimestamp($pr['returnedAt'] ?? 0)) : 0;

        if ($deliv && ($delivUrl !== '' || !empty($deliv['returnByTeacher'])) && (!$pr || $prUrl === '' || $delivMs >= $prMs)) {
            $effPrUrl = $delivUrl !== '' ? $delivUrl : $prUrl;
            if (!empty($deliv['returnByTeacher'])) {
                $co['pressReleases'][$ph] = array_merge($pr ?? [], [
                    'id' => $pr['id'] ?? ('PR-' . ($cid !== '' ? $cid : 'CO') . '-' . $ph),
                    'phase' => $ph,
                    'status' => 'RETURNED',
                    'driveUrl' => $effPrUrl,
                    'returnReason' => $deliv['returnReason'] ?? ($pr['returnReason'] ?? 'Subsanación requerida por el docente.'),
                    'returnReasonId' => $deliv['returnReasonId'] ?? ($pr['returnReasonId'] ?? null),
                    'returnDriveUrl' => $deliv['returnDriveUrl'] ?? ($pr['returnDriveUrl'] ?? null),
                    'returnedByTeacher' => $deliv['returnByTeacherRole'] ?? ($pr['returnedByTeacher'] ?? 'LEN'),
                    'resubmittedAfterTeacherReturn' => false,
                    'updatedAt' => $delivMs > 0 ? $delivMs : (int)round(microtime(true) * 1000)
                ]);
            } elseif (($deliv['status'] ?? '') === 'DELIVERED_TO_TEACHER' && $effPrUrl !== '') {
                $keepPublished = ($pr && ($pr['status'] ?? '') === 'PUBLISHED' && $prUrl === $effPrUrl);
                $tsUse = $delivMs > 0 ? $delivMs : (int)round(microtime(true) * 1000);
                $co['pressReleases'][$ph] = array_merge($pr ?? [], [
                    'id' => $pr['id'] ?? ('PR-' . ($cid !== '' ? $cid : 'CO') . '-' . $ph),
                    'phase' => $ph,
                    'status' => $keepPublished ? 'PUBLISHED' : 'PENDING_REVIEW',
                    'title' => $pr['title'] ?? ('Nota de Prensa Oficial Fase ' . $ph . ' — ' . ($co['name'] ?? $cid)),
                    'driveUrl' => $effPrUrl,
                    'returnReason' => '',
                    'returnDriveUrl' => '',
                    'resubmittedAfterTeacherReturn' => !empty($deliv['resubmittedAfterTeacherReturn']),
                    'resubmittedAt' => !empty($deliv['resubmittedAt']) ? parseMsTimestamp($deliv['resubmittedAt']) : parseMsTimestamp($pr['resubmittedAt'] ?? 0),
                    'publishedAt' => (parseMsTimestamp($pr['publishedAt'] ?? 0) ?: $tsUse),
                    'publishedDate' => $pr['publishedDate'] ?? date('d/m/Y', (int)floor($tsUse / 1000)),
                    'updatedAt' => $tsUse
                ]);
            }
        } elseif ($pr && $prUrl !== '' && (!$deliv || $delivUrl === '' || $prMs > $delivMs)) {
            $isRet = in_array((string)($pr['status'] ?? ''), ['RETURNED', 'RETURNED_BY_TEACHER'], true);
            if ($deliv && !empty($deliv['returnByTeacher']) && !$isRet && $prMs <= $delivMs) {
                continue;
            }
            $tsUse = $prMs > 0 ? $prMs : (int)round(microtime(true) * 1000);
            $prFirstMs = parseMsTimestamp($pr['publishedAt'] ?? 0) ?: $tsUse;
            $delivFirstMs = $deliv ? parseMsTimestamp($deliv['firstDeliveredAt'] ?? 0) : 0;
            $effFirstAt = ($delivFirstMs > 0 && $delivFirstMs <= $prFirstMs)
                ? (is_string($deliv['firstDeliveredAt']) ? $deliv['firstDeliveredAt'] : isoFromMsServer($delivFirstMs))
                : isoFromMsServer($prFirstMs);
            $mergedD = array_merge($deliv ?? [], [
                'driveUrl' => $prUrl,
                'url' => $prUrl,
                'status' => $isRet ? 'CEO_REVISION' : 'DELIVERED_TO_TEACHER',
                'returnByTeacher' => $isRet,
                'returnReason' => $isRet ? ($pr['returnReason'] ?? null) : null,
                'returnReasonId' => $isRet ? ($pr['returnReasonId'] ?? null) : null,
                'returnDriveUrl' => $isRet ? ($pr['returnDriveUrl'] ?? null) : null,
                'returnByTeacherRole' => $isRet ? ($pr['returnedByTeacher'] ?? $pr['returnByTeacherRole'] ?? 'LEN') : null,
                'resubmittedAfterTeacherReturn' => !$isRet && !empty($pr['resubmittedAfterTeacherReturn']),
                'firstDeliveredAt' => $effFirstAt,
                'updatedAt' => isoFromMsServer($tsUse)
            ]);
            if (!$isRet && !empty($pr['resubmittedAt'])) {
                $resubMs = parseMsTimestamp($pr['resubmittedAt']);
                if ($resubMs > 0) {
                    $mergedD['resubmittedAt'] = isoFromMsServer($resubMs);
                }
            }
            $co['deliverables'][$dKey] = $mergedD;
        }
    }
}

function getDeliverableOwnerMapServer(): array {
    return [
        // Física y Química
        'preliminaryReport' => ['subject' => 'FYQ', 'phase' => 'I', 'role' => 'TECNICO', 'defaultOpenDate' => '2026-11-02T00:00', 'defaultDate' => '2026-12-15T23:59', 'label' => 'Preliminar FYQ'],
        'hoja_taller_fyq' => ['subject' => 'FYQ', 'phase' => 'III', 'role' => 'OPERACIONES_IA', 'defaultOpenDate' => '2027-02-15T00:00', 'defaultDate' => '2027-03-31T23:59', 'label' => 'Hoja de Taller (FYQ)'],
        'technicalReport' => ['subject' => 'FYQ', 'phase' => 'IV', 'role' => 'TECNICO', 'defaultOpenDate' => '2027-03-31T00:00', 'defaultDate' => '2027-04-10T23:59', 'label' => 'Técnico Final FYQ'],
        'flightDiary_f2' => ['subject' => 'FYQ', 'phase' => 'II', 'role' => 'TECNICO', 'defaultOpenDate' => '2026-12-15T00:00', 'defaultDate' => '2027-02-15T23:59', 'label' => 'Diario Vuelo F2 (FYQ)'],
        'flightDiary_f3' => ['subject' => 'FYQ', 'phase' => 'III', 'role' => 'OPERACIONES_IA', 'defaultOpenDate' => '2027-02-15T00:00', 'defaultDate' => '2027-03-31T23:59', 'label' => 'Diario Vuelo F3 (FYQ)'],
        // Liderazgo y Emprendimiento
        'brandIdentity_dec' => ['subject' => 'LYE', 'phase' => 'I', 'role' => 'MARKETING', 'defaultOpenDate' => '2026-11-02T00:00', 'defaultDate' => '2026-12-15T23:59', 'label' => 'Marca Dic (LYE)'],
        'decisionDiary_dec' => ['subject' => 'LYE', 'phase' => 'I', 'role' => 'OPERACIONES_IA', 'defaultOpenDate' => '2026-11-02T00:00', 'defaultDate' => '2026-12-15T23:59', 'label' => 'Diario/Bitácora Dic (LYE)'],
        'brandIdentity_apr' => ['subject' => 'LYE', 'phase' => 'III', 'role' => 'MARKETING', 'defaultOpenDate' => '2027-02-15T00:00', 'defaultDate' => '2027-03-31T23:59', 'label' => 'Marca Act (LYE)'],
        'businessModelDoc' => ['subject' => 'LYE', 'phase' => 'III', 'role' => 'MARKETING', 'defaultOpenDate' => '2027-02-15T00:00', 'defaultDate' => '2027-03-31T23:59', 'label' => 'Business Model (Doc)'],
        'businessModelCanvas' => ['subject' => 'LYE', 'phase' => 'IV', 'role' => 'MARKETING', 'defaultOpenDate' => '2027-03-31T00:00', 'defaultDate' => '2027-04-23T23:59', 'label' => 'Canvas (LYE)'],
        'decisionDiary_apr' => ['subject' => 'LYE', 'phase' => 'IV', 'role' => 'OPERACIONES_IA', 'defaultOpenDate' => '2027-03-31T00:00', 'defaultDate' => '2027-04-23T23:59', 'label' => 'Diario/Bitácora Abr (LYE)'],
        // Lengua Castellana
        'investorDossier' => ['subject' => 'LEN', 'phase' => 'IV', 'role' => 'MARKETING', 'defaultOpenDate' => '2027-03-31T00:00', 'defaultDate' => '2027-04-23T23:59', 'label' => 'Dossier Inversores (LEN)'],
        'lenPressRelease' => ['subject' => 'LEN', 'phase' => 'I', 'role' => 'CEO', 'defaultOpenDate' => '2026-12-01T00:00', 'defaultDate' => '2026-12-22T23:59', 'label' => 'Nota de prensa'],
        'lenAd' => ['subject' => 'LEN', 'phase' => 'II', 'role' => 'MARKETING', 'defaultOpenDate' => '2026-12-22T00:00', 'defaultDate' => '2027-02-15T23:59', 'label' => 'Anuncio publicitario'],
        'lenReportage' => ['subject' => 'LEN', 'phase' => 'III', 'role' => 'CEO', 'defaultOpenDate' => '2027-02-15T00:00', 'defaultDate' => '2027-03-31T23:59', 'label' => 'Reportaje'],
        'lenNews' => ['subject' => 'LEN', 'phase' => 'IV', 'role' => 'CEO', 'defaultOpenDate' => '2027-04-23T00:00', 'defaultDate' => '2027-04-30T23:59', 'label' => 'Noticia'],
        // Matemáticas
        'goniometerEvidence' => ['subject' => 'MAT', 'phase' => 'II', 'role' => 'OPERACIONES_IA', 'defaultOpenDate' => '2026-12-15T00:00', 'defaultDate' => '2027-02-15T23:59', 'label' => 'Goniómetro (MAT)'],
        'mathReportDist' => ['subject' => 'MAT', 'phase' => 'II', 'role' => 'OPERACIONES_IA', 'defaultOpenDate' => '2026-12-15T00:00', 'defaultDate' => '2027-02-15T23:59', 'label' => 'Dist. Conocida (MAT)'],
        'mathReportTwoPoints' => ['subject' => 'MAT', 'phase' => 'II', 'role' => 'OPERACIONES_IA', 'defaultOpenDate' => '2026-12-15T00:00', 'defaultDate' => '2027-02-15T23:59', 'label' => 'Dos Mediciones (MAT)'],
        'mathReportFinal' => ['subject' => 'MAT', 'phase' => 'II', 'role' => 'CEO', 'defaultOpenDate' => '2026-12-15T00:00', 'defaultDate' => '2027-02-15T23:59', 'label' => 'Comparativo Final (MAT)'],
        // Economía
        'budgetInitial' => ['subject' => 'ECO', 'phase' => 'I', 'role' => 'FINANZAS', 'defaultOpenDate' => '2026-11-02T00:00', 'defaultDate' => '2026-11-20T23:59', 'label' => 'Presupuesto inicial'],
        'budgetPostProto' => ['subject' => 'ECO', 'phase' => 'II', 'role' => 'FINANZAS', 'defaultOpenDate' => '2026-12-15T00:00', 'defaultDate' => '2027-01-09T23:59', 'label' => 'Presupuesto post-prototipo'],
        'balanceSheet' => ['subject' => 'ECO', 'phase' => 'III', 'role' => 'FINANZAS', 'defaultOpenDate' => '2027-02-15T00:00', 'defaultDate' => '2027-03-31T23:59', 'label' => 'Ingresos-gastos reales'],
        'incomeStatement' => ['subject' => 'ECO', 'phase' => 'IV', 'role' => 'FINANZAS', 'defaultOpenDate' => '2027-03-31T00:00', 'defaultDate' => '2027-04-23T23:59', 'label' => 'Estudio Variaciones'],
    ];
}

function syncBrandApprovalFromDeliverableServer(array &$co, string $cid, string $rawKey, string $driveUrl, string $targetBrandStatus, int $nowMs): void {
    if ($rawKey !== 'brandIdentity_dec' && $rawKey !== 'brandIdentity_apr') {
        return;
    }
    $cleanUrl = trim($driveUrl);
    if ($cleanUrl === '') {
        return;
    }
    $existingBrand = is_array($co['brandApproval'] ?? null) ? $co['brandApproval'] : [];
    $existingStatus = strtoupper(trim((string)($existingBrand['status'] ?? '')));
    // No degradar a PENDIENTE_CEO si ya fue avalado hacia Coordinación por otra vía más reciente
    if ($targetBrandStatus === 'PENDIENTE_CEO' && $existingStatus === 'PENDIENTE' && (string)($existingBrand['sourceDeliverable'] ?? '') !== $rawKey) {
        return;
    }
    $prevBrandTs = max((int)($co['brandUpdatedAt'] ?? 0), (int)($existingBrand['updatedAt'] ?? 0));
    $brandTs = max($nowMs, $prevBrandTs + 1);
    $coCodeBrand = (string)($co['code'] ?? $cid);
    $expIdBrand = trim((string)($existingBrand['expId'] ?? ''));
    if ($expIdBrand === '') {
        $expIdBrand = 'PROP-SLOGAN-' . $coCodeBrand . '-001';
    }
    $co['brandApproval'] = [
        'expId' => $expIdBrand,
        'status' => $targetBrandStatus,
        'concept' => 'Identidad Corporativa (Escudo y Eslogan)',
        'changeType' => 'AMBOS',
        'sourceDeliverable' => $rawKey,
        'pendingLogo' => $existingBrand['pendingLogo'] ?? ($co['logo'] ?? null),
        'pendingSlogan' => '',
        'driveUrl' => $cleanUrl,
        'date' => $brandTs,
        'updatedAt' => $brandTs,
        'withdrawnByMkt' => false,
        'feedback' => '',
        'returnDriveUrl' => ''
    ];
    $co['brandUpdatedAt'] = $brandTs;
}

function autoEscalateCompanyDeliverablesServer(array &$co, array $config, int $nowMs, string $coId = ''): array {
    if (empty($co['deliverables']) || !is_array($co['deliverables'])) {
        return [];
    }
    $ownerMap = getDeliverableOwnerMapServer();
    $escalatedKeys = [];
    foreach ($ownerMap as $docKey => $ownerDef) {
        $doc = $co['deliverables'][$docKey] ?? null;
        if (!is_array($doc)) continue;
        if (strtoupper(trim((string)($doc['status'] ?? ''))) !== 'SUBMITTED_TO_CEO') continue;
        $driveUrl = trim((string)($doc['driveUrl'] ?? ($doc['url'] ?? '')));
        if ($driveUrl === '' || !isValidDriveUrlServer($driveUrl)) continue;
        if (!isDeliverableUnlockedServer($docKey, $co, $config, $nowMs)) continue;

        $schedDl = $config['deliverableSchedule'][$docKey]['deadline'] ?? ($config['deadlines'][$docKey] ?? ($ownerDef['defaultDate'] ?? ''));
        $dlMs = parseMadridDeadlineMsServer($schedDl);
        if ($dlMs <= 0) continue;
        if (($dlMs - $nowMs) >= 86400000) continue;
        $submittedToCeoMs = parseMsTimestamp($doc['submittedToCeoAt'] ?? ($doc['updatedAt'] ?? 0));
        if ($submittedToCeoMs > 0) {
            $graceUntilMs = min($submittedToCeoMs + 10800000, $dlMs);
            if ($nowMs < $graceUntilMs) continue;
        }

        $prevMs = parseMsTimestamp($doc['updatedAt'] ?? 0);
        $effMs = max($nowMs, $prevMs + 1);
        $monoIso = isoFromMsServer($effMs);
        $cameFromTeacher = !empty($doc['returnByTeacher']) || !empty($doc['wasTeacherReturned']);

        $doc['status'] = 'DELIVERED_TO_TEACHER';
        $doc['autoEscalatedByDeadline'] = true;
        $doc['autoEscalatedAt'] = $monoIso;
        $doc['updatedAt'] = $monoIso;
        if (empty($doc['firstDeliveredAt'])) {
            $doc['firstDeliveredAt'] = $monoIso;
        }
        if ($cameFromTeacher) {
            $doc['resubmittedAfterTeacherReturn'] = true;
            $doc['resubmittedAt'] = $monoIso;
        }
        unset($doc['returnReasonId'], $doc['returnReason'], $doc['returnDriveUrl'], $doc['returnByTeacher'], $doc['returnByTeacherRole'], $doc['wasTeacherReturned']);
        $co['deliverables'][$docKey] = $doc;
        if ($docKey === 'brandIdentity_dec' || $docKey === 'brandIdentity_apr') {
            $curBSt = strtoupper(trim((string)($co['brandApproval']['status'] ?? '')));
            if ($curBSt === '' || $curBSt === 'PENDIENTE_CEO' || $curBSt === 'DEVUELTO_CEO') {
                syncBrandApprovalFromDeliverableServer($co, $coId !== '' ? $coId : (string)($co['id'] ?? ''), $docKey, $driveUrl, 'PENDIENTE', $effMs);
            }
        }
        $escalatedKeys[] = $docKey;

        // Notificaciones deduplicadas al CEO y al departamento propietario
        if (!isset($co['notifications']) || !is_array($co['notifications'])) {
            $co['notifications'] = [];
        }
        $label = (string)($ownerDef['label'] ?? $docKey);
        $ownerRole = strtoupper(trim((string)($ownerDef['role'] ?? '')));
        $targetRoles = ['CEO'];
        if ($ownerRole !== '' && $ownerRole !== 'CEO') {
            $targetRoles[] = $ownerRole;
        }
        foreach ($targetRoles as $tRole) {
            $notifId = 'AUTO-ESC-' . ($coId !== '' ? $coId : 'CO') . '-' . $docKey . '-' . $tRole;
            $alreadyExists = false;
            foreach ($co['notifications'] as $exN) {
                if (is_array($exN) && (string)($exN['id'] ?? '') === $notifId) {
                    $alreadyExists = true;
                    break;
                }
            }
            if (!$alreadyExists) {
                $msg = $tRole === 'CEO'
                    ? "⚡ Auto-escalado por plazo (< 24 h, tras margen CEO): «{$label}» se ha elevado automáticamente al profesorado al tener enlace Drive válido."
                    : "⚡ Auto-escalado por plazo (< 24 h, tras margen CEO): tu entregable «{$label}» se ha elevado automáticamente al profesorado.";
                array_unshift($co['notifications'], [
                    'id' => $notifId,
                    'role' => $tRole,
                    'type' => 'warning',
                    'message' => $msg,
                    'timestamp' => $effMs,
                    'updatedAt' => $effMs,
                    'read' => false
                ]);
            }
        }
        if (count($co['notifications']) > 150) {
            $co['notifications'] = array_slice($co['notifications'], 0, 150);
        }
    }
    if (!empty($escalatedKeys)) {
        syncCompanyLenDeliverablesServer($co, $coId !== '' ? $coId : (string)($co['id'] ?? ''));
    }
    return $escalatedKeys;
}

function maybeAutoEscalateDeliverablesServer(PDO $pdo, array &$decoded, ?int $nowMs = null): bool {
    if (empty($decoded['companies']) || !is_array($decoded['companies'])) {
        return false;
    }
    $nowCheck = $nowMs ?? (int)round(microtime(true) * 1000);
    $cfgCheck = is_array($decoded['config'] ?? null) ? $decoded['config'] : [];
    $ownerMap = getDeliverableOwnerMapServer();
    $hasCandidate = false;
    foreach ($decoded['companies'] as $coCheck) {
        if (!is_array($coCheck) || empty($coCheck['deliverables']) || !is_array($coCheck['deliverables'])) continue;
        foreach ($ownerMap as $dk => $def) {
            $d = $coCheck['deliverables'][$dk] ?? null;
            if (!is_array($d)) continue;
            if (strtoupper(trim((string)($d['status'] ?? ''))) !== 'SUBMITTED_TO_CEO') continue;
            $u = trim((string)($d['driveUrl'] ?? ($d['url'] ?? '')));
            if ($u === '' || !isValidDriveUrlServer($u)) continue;
            if (!isDeliverableUnlockedServer($dk, $coCheck, $cfgCheck, $nowCheck)) continue;
            $dlMs = parseMadridDeadlineMsServer($cfgCheck['deliverableSchedule'][$dk]['deadline'] ?? ($cfgCheck['deadlines'][$dk] ?? ($def['defaultDate'] ?? '')));
            if ($dlMs > 0 && ($dlMs - $nowCheck) < 86400000) {
                $subCeoMs = parseMsTimestamp($d['submittedToCeoAt'] ?? ($d['updatedAt'] ?? 0));
                if ($subCeoMs > 0) {
                    $graceMs = min($subCeoMs + 10800000, $dlMs);
                    if ($nowCheck < $graceMs) continue;
                }
                $hasCandidate = true;
                break 2;
            }
        }
    }
    if (!$hasCandidate) {
        return false;
    }

    $lockPath = rtrim(sys_get_temp_dir(), '/\\') . DIRECTORY_SEPARATOR . 'marsket_autoescalate.lock';
    $fp = @fopen($lockPath, 'c');
    if (!$fp) return false;
    if (!@flock($fp, LOCK_EX | LOCK_NB)) {
        @fclose($fp);
        return false;
    }

    try {
        beginImmediateTx($pdo);
        $stmt = $pdo->query("SELECT data FROM state WHERE id = 'current'");
        $row = $stmt ? $stmt->fetch() : null;
        if ($stmt) $stmt->closeCursor();
        $freshState = ($row && !empty($row['data'])) ? json_decode($row['data'], true) : null;
        if (!is_array($freshState) || empty($freshState['companies']) || !is_array($freshState['companies'])) {
            rollbackQuietly($pdo);
            return false;
        }
        $freshCfg = is_array($freshState['config'] ?? null) ? $freshState['config'] : [];
        $nowSave = $nowMs ?? (int)round(microtime(true) * 1000);
        $changedCoIds = [];

        $csStmt = $pdo->prepare("SELECT data, version FROM company_state WHERE company_id = :cid");
        $csUpd = $pdo->prepare("INSERT OR REPLACE INTO company_state (company_id, data, version, updated_at) VALUES (:cid, :data, :ver, CURRENT_TIMESTAMP)");

        foreach ($freshState['companies'] as $cid => $sCo) {
            if (!is_array($sCo)) continue;
            $csStmt->execute([':cid' => (string)$cid]);
            $csRow = $csStmt->fetch();
            $csStmt->closeCursor();
            $csData = ($csRow && !empty($csRow['data'])) ? json_decode($csRow['data'], true) : null;
            $coMerged = is_array($csData) ? reconcileCompanyFromStateToCompanyState($sCo, $csData) : $sCo;

            $escList = autoEscalateCompanyDeliverablesServer($coMerged, $freshCfg, $nowSave, (string)$cid);
            if (!empty($escList)) {
                $changedCoIds[] = (string)$cid;
                $freshState['companies'][$cid] = $coMerged;
                $newCsVer = (int)($csRow['version'] ?? 0) + 1;
                $csUpd->execute([
                    ':cid' => (string)$cid,
                    ':data' => json_encode($coMerged, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES),
                    ':ver' => $newCsVer
                ]);
            }
        }

        if (empty($changedCoIds)) {
            rollbackQuietly($pdo);
            return false;
        }

        $medalsModeAuto = strtolower(trim((string)($freshCfg['featureFlags']['medals'] ?? 'off')));
        $extraModifiedCids = [];
        foreach ($changedCoIds as $cIdChanged) {
            if (empty($freshState['companies'][$cIdChanged]) || !is_array($freshState['companies'][$cIdChanged])) continue;
            if (function_exists('autoSettleEligibleContractsServer')) {
                $calcBalAuto = function (array $comp): float {
                    return recalculateCompanyBalanceServer($comp);
                };
                autoSettleEligibleContractsServer($freshState['companies'][$cIdChanged], $cIdChanged, $freshState, $freshCfg, $nowSave, $calcBalAuto);
            }
            $shouldEvalAuto = ($medalsModeAuto === 'all') || ($medalsModeAuto === 'test' && isTestCompanyArr($freshState['companies'][$cIdChanged], $cIdChanged));
            if ($shouldEvalAuto && function_exists('evaluateAchievementsServer')) {
                $evalAutoRes = evaluateAchievementsServer($pdo, $freshState, $cIdChanged, 'SUBMIT_DELIVERABLE', [
                    'isStudentActor' => false,
                    'trigValidated' => false
                ]);
                foreach (($evalAutoRes['modifiedCompanyIds'] ?? []) as $mCidAuto) {
                    $mCidStr = (string)$mCidAuto;
                    if ($mCidStr !== '' && !in_array($mCidStr, $changedCoIds, true)) {
                        $extraModifiedCids[$mCidStr] = true;
                    }
                }
            }
        }
        $allDirtyCids = array_values(array_unique(array_merge($changedCoIds, array_keys($extraModifiedCids))));
        foreach ($allDirtyCids as $cIdDirty) {
            if (isset($freshState['companies'][$cIdDirty]) && is_array($freshState['companies'][$cIdDirty])) {
                $csStmt->execute([':cid' => $cIdDirty]);
                $csRowAfter = $csStmt->fetch();
                $csStmt->closeCursor();
                $csUpd->execute([
                    ':cid' => $cIdDirty,
                    ':data' => json_encode($freshState['companies'][$cIdDirty], JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES),
                    ':ver' => (int)($csRowAfter['version'] ?? 0) + 1
                ]);
            }
        }

        $freshState['sharedUpdatedAt'] = $nowSave;
        $freshState['lastUpdated'] = $nowSave;
        $freshState['version'] = ((int)($freshState['version'] ?? 0)) + 1;

        $updStmt = $pdo->prepare("UPDATE state SET data = :data, updated_at = CURRENT_TIMESTAMP WHERE id = 'current'");
        $updStmt->execute([':data' => json_encode($freshState, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES)]);
        if ($updStmt->rowCount() === 0) {
            $pdo->prepare("INSERT OR REPLACE INTO state (id, data, updated_at) VALUES ('current', :data, CURRENT_TIMESTAMP)")
                ->execute([':data' => json_encode($freshState, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES)]);
        }
        syncStateMeta($pdo, $freshState);
        commitTx($pdo);

        foreach ($allDirtyCids as $cIdDirtyOut) {
            if (isset($freshState['companies'][$cIdDirtyOut])) {
                $decoded['companies'][$cIdDirtyOut] = $freshState['companies'][$cIdDirtyOut];
            }
        }
        $decoded['sharedUpdatedAt'] = $freshState['sharedUpdatedAt'];
        $decoded['lastUpdated'] = $freshState['lastUpdated'];
        $decoded['version'] = $freshState['version'];
        return true;
    } catch (\Throwable $e) {
        rollbackQuietly($pdo);
        return false;
    } finally {
        @flock($fp, LOCK_UN);
        @fclose($fp);
    }
}

function parseMadridDateMsServer(string $isoStr): int {
    $trimmed = trim($isoStr);
    if ($trimmed === '') return 0;
    try {
        $tz = new \DateTimeZone('Europe/Madrid');
        $dt = new \DateTimeImmutable($trimmed, $tz);
        return ((int)$dt->getTimestamp()) * 1000;
    } catch (\Throwable $e) {
        return 0;
    }
}

function rebuildBitacoraIaUrlsTableServer(PDO $pdo, array $stateData): void {
    try {
        $pdo->exec("DELETE FROM bitacora_ia_urls");
    } catch (\Throwable $e) {
        return;
    }
    $companies = (isset($stateData['companies']) && is_array($stateData['companies'])) ? $stateData['companies'] : [];
    if (empty($companies)) return;
    $ins = $pdo->prepare("INSERT OR IGNORE INTO bitacora_ia_urls (company_id, normalized_url, prompt_id, created_at) VALUES (:cid, :u, :pid, :ts)");
    $fallbackTs = (int)round(microtime(true) * 1000);
    foreach ($companies as $cid => $co) {
        if (!is_array($co) || empty($co['aiPrompts']) || !is_array($co['aiPrompts'])) continue;
        foreach ($co['aiPrompts'] as $p) {
            if (!is_array($p)) continue;
            $st = strtoupper(trim((string)($p['status'] ?? 'APROBADO')));
            if (in_array($st, ['RECHAZADO', 'ARCHIVADO_SUBSANADO'], true)) continue;
            $rawUrl = (string)($p['bitacoraUrl'] ?? '');
            $norm = function_exists('normalizeDriveUrlServer') ? normalizeDriveUrlServer($rawUrl) : trim($rawUrl);
            if ($norm === '') continue;
            $ts = (int)($p['timestamp'] ?? $p['updatedAt'] ?? $fallbackTs);
            $pid = (string)($p['id'] ?? ('AI-' . $ts));
            $ins->execute([
                ':cid' => (string)$cid,
                ':u' => $norm,
                ':pid' => $pid,
                ':ts' => $ts > 0 ? $ts : $fallbackTs
            ]);
        }
    }
}

function mergeOrbitaCollectionLWWServer(array $existing, array $incoming, array $tombstoneSet): array {
    $existingById = [];
    foreach ($existing as $item) {
        if (!is_array($item) || empty($item['id'])) continue;
        $id = (string)$item['id'];
        if (isset($tombstoneSet[$id])) continue;
        $existingById[$id] = $item;
    }

    $newFront = [];
    foreach ($incoming as $inc) {
        if (!is_array($inc) || empty($inc['id'])) continue;
        $id = (string)$inc['id'];
        if (isset($tombstoneSet[$id])) continue;

        $incTs = max(
            parseMsTimestamp($inc['updatedAt'] ?? 0),
            parseMsTimestamp($inc['publishedAt'] ?? 0),
            parseMsTimestamp($inc['createdAt'] ?? 0)
        );

        if (isset($existingById[$id])) {
            $prev = $existingById[$id];
            $prevTs = max(
                parseMsTimestamp($prev['updatedAt'] ?? 0),
                parseMsTimestamp($prev['publishedAt'] ?? 0),
                parseMsTimestamp($prev['createdAt'] ?? 0)
            );
            if ($incTs >= $prevTs) {
                $existingById[$id] = $inc;
            }
        } elseif (isset($newFront[$id])) {
            $prevNew = $newFront[$id];
            $prevNewTs = max(
                parseMsTimestamp($prevNew['updatedAt'] ?? 0),
                parseMsTimestamp($prevNew['publishedAt'] ?? 0),
                parseMsTimestamp($prevNew['createdAt'] ?? 0)
            );
            if ($incTs >= $prevNewTs) {
                $newFront[$id] = $inc;
            }
        } else {
            $newFront[$id] = $inc;
        }
    }

    return array_values(array_merge(array_values($newFront), array_values($existingById)));
}

function isDeliverableUnlockedServer(string $docKey, array $co, array $config, int $nowMs): bool {
    if (!empty($co['unlockAllContracts'])) return true;
    $simPhase = strtoupper(trim((string)($co['simulatedPhase'] ?? '')));
    if (!empty($co['isTestCompany']) && in_array($simPhase, ['I', 'II', 'III', 'IV', 'V'], true)) {
        $ownerMapSim = getDeliverableOwnerMapServer();
        $defSim = $ownerMapSim[$docKey] ?? null;
        if (!$defSim) return false;
        $docPhaseSim = strtoupper(trim((string)($config['deliverableSchedule'][$docKey]['phase'] ?? $defSim['phase'] ?? 'I')));
        return getPhaseOrderServer($docPhaseSim) <= getPhaseOrderServer($simPhase);
    }
    $existing = $co['deliverables'][$docKey] ?? null;
    if (is_string($existing) && trim($existing) !== '') {
        if ($docKey !== 'hoja_taller_fyq') return true;
    }
    if (is_array($existing) && trim((string)($existing['driveUrl'] ?? $existing['url'] ?? '')) !== '') {
        $exStatus = (string)($existing['status'] ?? '');
        if ($docKey !== 'hoja_taller_fyq' || in_array($exStatus, ['SUBMITTED_TO_CEO', 'DELIVERED_TO_TEACHER'], true)) {
            return true;
        }
    }
    $ownerMap = getDeliverableOwnerMapServer();
    $def = $ownerMap[$docKey] ?? null;
    if (!$def) return false;
    $explicitOpenDate = trim((string)($config['deliverableSchedule'][$docKey]['openDate'] ?? ''));
    if ($explicitOpenDate !== '') {
        $openMs = parseMadridDateMsServer($explicitOpenDate);
        if ($openMs <= 0) return true;
        return $nowMs >= $openMs;
    }
    $manualPhase = strtoupper(trim((string)($config['currentPhase'] ?? '')));
    if (in_array($manualPhase, ['I', 'II', 'III', 'IV', 'V'], true)) {
        $docPhase = strtoupper(trim((string)($config['deliverableSchedule'][$docKey]['phase'] ?? $def['phase'] ?? 'I')));
        return getPhaseOrderServer($docPhase) <= getPhaseOrderServer($manualPhase);
    }
    $openDate = trim((string)($def['defaultOpenDate'] ?? ''));
    if ($openDate === '') return true;
    $openMs = parseMadridDateMsServer($openDate);
    if ($openMs <= 0) return true;
    return $nowMs >= $openMs;
}

function getContractsCatalogServer(): array {
    return [
        'F1-C01' => ['id' => 'F1-C01', 'phase' => 'I', 'company' => 'Siemens Energy', 'title' => 'Iniciativa Aero-Eco Sostenible', 'requirements' => 'Diseñar un prototipo con coste de catálogo menor o igual a 280 €v.', 'reward' => 150, 'penalty' => 50, 'verification' => 'Validación de Hoja de Registro y Presupuesto por FyQ y Economía.', 'dept' => 'TECNICO'],
        'F1-C02' => ['id' => 'F1-C02', 'phase' => 'I', 'company' => 'PLD Space', 'title' => 'Fondo Semilla NewSpace DeepTech', 'requirements' => 'Obtener el nivel Oro (+500 €v) o Plata (+400 €v) en el micro-pitch de patrocinio en lengua inglesa.', 'reward' => 200, 'penalty' => 75, 'verification' => 'Rúbrica oficial de expresión oral en Inglés y LyE.', 'dept' => 'CEO'],
        'F1-C03' => ['id' => 'F1-C03', 'phase' => 'I', 'company' => 'Airbus Defence and Space', 'title' => 'Licitación Industrial Speed-to-Market', 'requirements' => 'Registrar la Identidad Corporativa inicial completa (Logo, Misión, Visión, Valores) al menos 48 horas antes de la fecha límite oficial (antes del 13/12/2026).', 'reward' => 120, 'penalty' => 40, 'verification' => 'Marca temporal de registro de Marketing en la app MARS-KET.', 'dept' => 'MARKETING'],
        'F1-C04' => ['id' => 'F1-C04', 'phase' => 'I', 'company' => 'Microsoft Azure AI', 'title' => 'Certificación de Transparencia Algorítmica', 'requirements' => 'Registrar un mínimo de 4 consultas a IA completas en la Bitácora de Diciembre, con prompt, output y método explícito de contrastación teórica y empírica.', 'reward' => 100, 'penalty' => 50, 'verification' => 'Auditoría docente de la Bitácora Central de IA (Operaciones).', 'dept' => 'OPERACIONES'],
        'F1-C05' => ['id' => 'F1-C05', 'phase' => 'I', 'company' => 'Deimos Space', 'title' => 'Reto de Precisión Presupuestaria Previa', 'requirements' => 'Desviación inferior al 5% entre el presupuesto inicial del 20/11/2026 y los costes reales computados en el prototipo del 15/12/2026.', 'reward' => 140, 'penalty' => 60, 'verification' => 'Comparativa de hojas de cálculo de costes en Economía.', 'dept' => 'FINANZAS'],
        'F1-C06' => ['id' => 'F1-C06', 'phase' => 'I', 'company' => 'Financial Times', 'title' => 'Difusión Global: Top 3 Notas de Prensa F1', 'requirements' => 'La nota de prensa emitida por el CEO al cierre de la Fase 1 es seleccionada por el jurado entre las 3 mejores del curso y publicada en la edición internacional.', 'reward' => 180, 'penalty' => 60, 'verification' => 'Selección del comité docente y publicación en el tablón oficial de MARS-KET.', 'dept' => 'CEO'],
        'F2-C01' => ['id' => 'F2-C01', 'phase' => 'II', 'company' => 'Hispasat', 'title' => 'Misión Telecom Apogeo 8 Metros', 'requirements' => 'Alcanzar o superar los 8 metros de altura real en al menos un lanzamiento registrado en vídeo continuo y medido con goniómetro.', 'reward' => 250, 'penalty' => 100, 'verification' => 'Altura calculada en informe de Matemáticas respaldada por metraje audiovisual.', 'dept' => 'TECNICO'],
        'F2-C02' => ['id' => 'F2-C02', 'phase' => 'II', 'company' => 'GMV Aerospace', 'title' => 'Triangulación Geodésica y Telemetría', 'requirements' => 'Registrar un mínimo de 3 lanzamientos de prueba completos, tabulando los ángulos medidos desde dos estaciones terrestres independientes con distancia conocida.', 'reward' => 200, 'penalty' => 80, 'verification' => 'Datos brutos y cálculos trigonométricos en informe técnico de Matemáticas.', 'dept' => 'TECNICO'],
        'F2-C03' => ['id' => 'F2-C03', 'phase' => 'II', 'company' => 'DJI Technologies', 'title' => 'Registro Audiovisual y Análisis Fotogramétrico', 'requirements' => 'Adjuntar al informe técnico grabaciones completas en plano continuo (despegue, apogeo y aterrizaje) de al menos 2 vuelos, con análisis segundo a segundo.', 'reward' => 160, 'penalty' => 70, 'verification' => 'Validación de enlaces de vídeo y marcas de tiempo por docente de FyQ.', 'dept' => 'OPERACIONES'],
        'F2-C04' => ['id' => 'F2-C04', 'phase' => 'II', 'company' => 'SAP Enterprise', 'title' => 'Rebalanceo Presupuestario Post-Prototipo', 'requirements' => 'Entregar a tiempo el Presupuesto post-prototipo (09/01/2027) reflejando de forma exacta la inyección del patrocinio obtenido y compras sin descuadres.', 'reward' => 100, 'penalty' => 20, 'verification' => 'Auditoría de la entrega de Economía por el profesorado.', 'dept' => 'FINANZAS'],
        'F2-C05' => ['id' => 'F2-C05', 'phase' => 'II', 'company' => 'Dassault Systèmes', 'title' => 'Modelado Cinemático de Vuelo', 'requirements' => 'Incluir en el informe comparativo final el cálculo analítico de velocidad media de ascenso y aceleración inicial a partir del análisis del metraje de vídeo.', 'reward' => 170, 'penalty' => 60, 'verification' => 'Parámetros complementarios evaluados en informe de Matemáticas y FyQ.', 'dept' => 'TECNICO'],
        'F2-C06' => ['id' => 'F2-C06', 'phase' => 'II', 'company' => 'MIT Technology Review', 'title' => 'Campaña Científica: Top 3 Anuncios Publicitarios F2', 'requirements' => 'El anuncio publicitario de la Fase 2 (análisis de pruebas de vuelo y avances técnicos) es elegido entre los 3 mejores de la promoción para portada internacional.', 'reward' => 200, 'penalty' => 70, 'verification' => 'Rúbrica de comunicación y selección en el Top 3 por el profesorado.', 'dept' => 'MARKETING'],
        'F3-C01' => ['id' => 'F3-C01', 'phase' => 'III', 'company' => 'Aernnova Aerospace', 'title' => 'Certificación Aeronáutica Taller Cero Defectos', 'requirements' => 'Completar la Hoja de Taller conjunta justificando tolerancias mecánicas, centro de gravedad y seguridad estructural sin devoluciones del docente.', 'reward' => 80, 'penalty' => 20, 'verification' => 'Calificación mayor o igual a 8/10 en el entregable de Taller para FyQ.', 'dept' => 'TECNICO'],
        'F3-C02' => ['id' => 'F3-C02', 'phase' => 'III', 'company' => 'BBVA Spark', 'title' => 'Línea de Liquidez y Solvencia Corporativa', 'requirements' => 'Presentar Ingresos-gastos reales al 31/03/2027 con Fondo de Maniobra positivo y tesorería disponible superior a 650 €v libres en caja.', 'reward' => 150, 'penalty' => 45, 'verification' => 'Cuadre contable y ratios auditados por el profesor de Economía.', 'dept' => 'FINANZAS'],
        'F3-C03' => ['id' => 'F3-C03', 'phase' => 'III', 'company' => 'Wallapop PRO', 'title' => 'Licitación de Logística y Economía Circular', 'requirements' => 'Ingresar un mínimo de 90 €v vendiendo componentes o excedentes de stock a otras empresas de la clase mediante transferencias de la app.', 'reward' => 150, 'penalty' => 50, 'verification' => 'Registro oficial de transferencias B2B auditadas en Aduana.', 'dept' => 'TECNICO'],
        'F3-C04' => ['id' => 'F3-C04', 'phase' => 'III', 'company' => 'Wayra Telefónica', 'title' => 'Programa de Escalamiento Corporativo', 'requirements' => 'Entregar el Business Model Doc integrando un modelo de negocio con escalabilidad y un organigrama ejecutivo donde cada miembro haya cumplido sus misiones.', 'reward' => 180, 'penalty' => 60, 'verification' => 'Evaluación docente de la memoria de emprendimiento en LyE.', 'dept' => 'MARKETING'],
        'F3-C05' => ['id' => 'F3-C05', 'phase' => 'III', 'company' => 'Meta / Google Marketing', 'title' => 'Campaña de Alto Impacto Auditada', 'requirements' => 'Contratar el Pack \'Prensa Tradicional\' (300 €v) o \'Despegue Híbrido\' (375 €v) y justificar en un documento de Drive la ejecución del 100% de las acciones antes del 31/03/2027.', 'reward' => 90, 'penalty' => 30, 'verification' => 'Aprobación de la Ficha Técnica de Campaña por el docente de LyE / Coordinación.', 'dept' => 'MARKETING'],
        'F3-C06' => ['id' => 'F3-C06', 'phase' => 'III', 'company' => 'The Wall Street Journal', 'title' => 'Reportaje Corporativo: Top 3 Reportajes F3', 'requirements' => 'El reportaje de la Fase 3 (economía circular y preparación comercial) es elegido entre los 3 mejores para la sección global de mercados.', 'reward' => 220, 'penalty' => 80, 'verification' => 'Selección del jurado docente evaluador de comunicación (LEN/ING).', 'dept' => 'CEO'],
        'F4-C01' => ['id' => 'F4-C01', 'phase' => 'IV', 'company' => 'BASF Chemical', 'title' => 'Optimización Estequiométrica Avanzada', 'requirements' => 'Obtener una calificación superior a 8,5 en el informe técnico final de FyQ, justificando la relación molar y rendimiento de propelentes.', 'reward' => 300, 'penalty' => 120, 'verification' => 'Nota asignada por el profesor de Física y Química en el entregable.', 'dept' => 'TECNICO'],
        'F4-C02' => ['id' => 'F4-C02', 'phase' => 'IV', 'company' => 'KPMG / PwC', 'title' => 'Auditoría y Cierre Fiscal Pulcro', 'requirements' => 'Obtener una calificación superior a 8,5 en el Estudio de Variaciones Previsión vs Realidad presentado al profesor de Economía, con cero descuadres.', 'reward' => 250, 'penalty' => 100, 'verification' => 'Auditoría contable y calificación oficial en Economía.', 'dept' => 'FINANZAS'],
        'F4-C03' => ['id' => 'F4-C03', 'phase' => 'IV', 'company' => 'Kibo Ventures', 'title' => 'Inversión Serie A para Startups Tecnológicas', 'requirements' => 'Obtener al menos un 85% de la puntuación máxima en el Dossier de Inversores evaluado por Lengua Castellana y Literatura (mínimo 8,5/10).', 'reward' => 280, 'penalty' => 110, 'verification' => 'Acta de evaluación de Lengua del documento final.', 'dept' => 'MARKETING'],
        'F4-C04' => ['id' => 'F4-C04', 'phase' => 'IV', 'company' => 'Amazon Web Services (AWS)', 'title' => 'Despliegue de Business Model Canvas Cuantitativo', 'requirements' => 'Presentar el Canvas de Modelo de Negocio el 23/04/2027 con métricas clave cuantitativas y calificación igual o superior a 8,5/10.', 'reward' => 220, 'penalty' => 80, 'verification' => 'Rúbrica de modelo de negocio evaluada por LyE/Economía.', 'dept' => 'MARKETING'],
        'F4-C05' => ['id' => 'F4-C05', 'phase' => 'IV', 'company' => 'Apple Enterprise', 'title' => 'Campaña Publicitaria de Calidad Máxima', 'requirements' => 'Alcanzar una media superior a 8,5 en todas las campañas de Marketing y contenido audiovisual entregado.', 'reward' => 240, 'penalty' => 80, 'verification' => 'Puntuación de Marketing auditada por el Coordinador.', 'dept' => 'MARKETING'],
        'F4-C06' => ['id' => 'F4-C06', 'phase' => 'IV', 'company' => 'The New York Times (Science & Tech)', 'title' => 'Exclusiva Aeroespacial: Top 3 Noticias F4', 'requirements' => 'La noticia final de la Fase 4 es clasificada entre las 3 mejores de la promoción por el jurado del Pitch y publicada en primera plana.', 'reward' => 250, 'penalty' => 90, 'verification' => 'Votación del jurado del Concurso Final.', 'dept' => 'CEO'],
    ];
}

function getDefaultContractWindowsServer(): array {
    return [
        'I' => ['selectionStart' => '2026-11-21T00:00', 'selectionEnd' => '2026-11-27T23:59'],
        'II' => ['selectionStart' => '2026-12-15T00:00', 'selectionEnd' => '2026-12-21T23:59'],
        'III' => ['selectionStart' => '2027-02-15T00:00', 'selectionEnd' => '2027-02-19T23:59'],
        'IV' => ['selectionStart' => '2027-03-31T00:00', 'selectionEnd' => '2027-04-06T23:59'],
    ];
}

function isBudgetInitialDeliveredServer(array $co): bool {
    if (!empty($co['unlockAllContracts'])) return true;
    $p = $co['deliverables']['budgetInitial'] ?? null;
    if (!$p) return false;
    if (is_string($p)) return trim($p) !== '';
    if (is_array($p)) {
        $st = (string)($p['status'] ?? '');
        if (in_array($st, ['ACCEPTED', 'REVIEWED', 'APPROVED', 'APROBADO'], true)) return true;
        if ($st === 'DELIVERED_TO_TEACHER' && trim((string)($p['driveUrl'] ?? '')) !== '') return true;
    }
    return false;
}

function checkContractSignWindowServer(string $phase, array $co, array $config, int $nowMs): array {
    if (!empty($co['unlockAllContracts'])) {
        return ['ok' => true];
    }
    $simPhase = strtoupper(trim((string)($co['simulatedPhase'] ?? '')));
    if (!empty($co['isTestCompany']) && in_array($simPhase, ['I', 'II', 'III', 'IV', 'V'], true)) {
        if ($phase === $simPhase) {
            return ['ok' => true];
        }
        return ['ok' => false, 'code' => 'WINDOW_CLOSED', 'message' => "Empresa TEST configurada en Fase {$simPhase}."];
    }
    $defaults = getDefaultContractWindowsServer();
    $base = $defaults[$phase] ?? null;
    $custom = (isset($config['contractWindows'][$phase]) && is_array($config['contractWindows'][$phase]))
        ? $config['contractWindows'][$phase]
        : null;
    if (!$base && !$custom) {
        return ['ok' => false, 'code' => 'WINDOW_CLOSED', 'message' => "Ventana de contratos de Fase {$phase} no disponible."];
    }
    $startStr = trim((string)($custom['openDate'] ?? ($base['selectionStart'] ?? '')));
    $endStr = trim((string)($custom['closeDate'] ?? ($base['selectionEnd'] ?? '')));
    $startMs = parseMadridDateMsServer($startStr);
    $endMs = parseMadridDateMsServer($endStr);
    $isWithinDates = ($startMs > 0 && $endMs > 0 && $nowMs >= $startMs && $nowMs <= $endMs);

    $ov = (isset($co['contractWindowOverrides'][$phase]) && is_array($co['contractWindowOverrides'][$phase]))
        ? $co['contractWindowOverrides'][$phase]
        : null;
    $ovUntil = $ov ? parseMsTimestamp($ov['until'] ?? 0) : 0;
    $hasActiveOverride = ($ov && $ovUntil > $nowMs);
    if (!$isWithinDates && !$hasActiveOverride) {
        return ['ok' => false, 'code' => 'WINDOW_CLOSED', 'message' => "La ventana de suscripción para la Fase {$phase} está cerrada."];
    }
    $bypassBudget = ($isWithinDates && !empty($custom['bypassBudget'])) || ($hasActiveOverride && !empty($ov['bypassBudget']));
    if ($phase === 'I' && !isBudgetInitialDeliveredServer($co) && !$bypassBudget) {
        return ['ok' => false, 'code' => 'BUDGET_INITIAL_REQUIRED', 'message' => 'Para suscribir un contrato de Fase I debes haber entregado primero el Presupuesto inicial (DOC_4).'];
    }
    return ['ok' => true];
}

function computeCommittedB2CServer(array $co, ?string $excludeOrderId = null): float {
    $committed = 0.0;
    foreach (($co['orders'] ?? []) as $cOrd) {
        if (!is_array($cOrd)) continue;
        if ($excludeOrderId !== null && (string)($cOrd['id'] ?? '') === $excludeOrderId) continue;
        if (($cOrd['type'] ?? '') !== 'B2C_ORDER') continue;
        if (!in_array((string)($cOrd['status'] ?? ''), ['APROBADO_FINANZAS', 'PARCIAL_EJECUTADO'], true)) continue;
        foreach (($cOrd['items'] ?? []) as $cIt) {
            if (!is_array($cIt) || !empty($cIt['executed'])) continue;
            $committed += ((float)($cIt['price'] ?? 0)) * max(1, (int)($cIt['qty'] ?? 1));
        }
    }
    return round($committed, 2);
}

function recalculateCompanyBalanceServer(array $co): float {
    $init = (isset($co['initialBalance']) && is_numeric($co['initialBalance'])) ? (float)$co['initialBalance'] : 2400.0;
    $delSet = array_flip(array_map('strval', is_array($co['deletedLedgerTxIds'] ?? null) ? $co['deletedLedgerTxIds'] : []));
    $seen = [];
    $deltaSum = 0.0;
    foreach ((is_array($co['ledger'] ?? null) ? $co['ledger'] : []) as $tx) {
        if (!is_array($tx)) continue;
        $id = (string)($tx['id'] ?? $tx['tx_id'] ?? '');
        if ($id !== '') {
            if (isset($delSet[$id]) || isset($seen[$id])) continue;
            $seen[$id] = true;
        }
        $deltaSum += (float)($tx['delta'] ?? 0);
    }
    return round($init + $deltaSum, 2);
}

function mergeCompanyArraysLWWServer(array $srvArr, array $incArr, array $tsKeys = ['updatedAt', 'resolvedAt', 'timestamp', 'createdAt'], bool $preferIncOnTie = true): array {
    $getTs = function ($it) use ($tsKeys): int {
        if (!is_array($it)) return 0;
        $best = 0;
        foreach ($tsKeys as $tk) {
            if (isset($it[$tk])) {
                $v = parseMsTimestamp($it[$tk]);
                if ($v > $best) $best = $v;
            }
        }
        return $best;
    };
    $map = [];
    $newFromInc = [];
    $noId = [];
    foreach ($srvArr as $sIt) {
        if (!is_array($sIt)) continue;
        $id = (string)($sIt['id'] ?? $sIt['tx_id'] ?? '');
        if ($id === '') {
            $noId[] = $sIt;
            continue;
        }
        if (!isset($map[$id]) || $getTs($sIt) >= $getTs($map[$id])) {
            $map[$id] = $sIt;
        }
    }
    foreach ($incArr as $iIt) {
        if (!is_array($iIt)) continue;
        $id = (string)($iIt['id'] ?? $iIt['tx_id'] ?? '');
        if ($id === '') {
            continue;
        }
        if (!isset($map[$id])) {
            $newFromInc[$id] = $iIt;
            continue;
        }
        $sItem = $map[$id];
        $sTs = $getTs($sItem);
        $iTs = $getTs($iIt);
        $winner = ($preferIncOnTie ? ($iTs >= $sTs) : ($iTs > $sTs)) ? $iIt : $sItem;
        if (array_key_exists('read', $sItem) || array_key_exists('read', $iIt)) {
            $winner['read'] = !empty($sItem['read']) || !empty($iIt['read']);
        }
        if (is_array($sItem['readBy'] ?? null) || is_array($iIt['readBy'] ?? null)) {
            $winner['readBy'] = array_values(array_unique(array_map('strval', array_merge(
                is_array($sItem['readBy'] ?? null) ? $sItem['readBy'] : [],
                is_array($iIt['readBy'] ?? null) ? $iIt['readBy'] : []
            ))));
        }
        $map[$id] = $winner;
    }
    return array_values(array_merge(array_values($newFromInc), array_values($map), $noId));
}

function mergeMedalsSeenByRoleServer(array $a, array $b): array {
    $out = [];
    foreach ([$a, $b] as $src) {
        foreach ($src as $roleKey => $codesMap) {
            $rk = strtoupper(trim((string)$roleKey));
            if ($rk === '' || !is_array($codesMap)) continue;
            if (!isset($out[$rk])) $out[$rk] = [];
            foreach ($codesMap as $mCode => $cnt) {
                $mc = strtoupper(trim((string)$mCode));
                if (!preg_match('/^[A-Z0-9]+_\d+$/', $mc)) continue;
                $cVal = max(1, (int)$cnt);
                if (!isset($out[$rk][$mc]) || $cVal > $out[$rk][$mc]) {
                    $out[$rk][$mc] = $cVal;
                }
            }
        }
    }
    return $out;
}

function reconcileCompanyFromStateToCompanyState(
    array $sCo,
    array $co,
    array $globalDismissedNotifIds = [],
    array $recordHistory = [],
    string $cid = '',
    bool $isCoordActor = false,
    array $stateCtx = []
): array {
    // Si la empresa fue reseteada más recientemente en state, partir del snapshot limpio
    if ((int)($sCo['resetAt'] ?? 0) > (int)($co['resetAt'] ?? 0)) {
        return $sCo;
    }

    // 1. Unión de tombstones de empresa
    $mergedDelTx = array_values(array_unique(array_map('strval', array_merge(
        is_array($sCo['deletedLedgerTxIds'] ?? null) ? $sCo['deletedLedgerTxIds'] : [],
        is_array($co['deletedLedgerTxIds'] ?? null) ? $co['deletedLedgerTxIds'] : []
    ))));
    if (!empty($mergedDelTx)) {
        $co['deletedLedgerTxIds'] = $mergedDelTx;
    }

    $mergedRevSanc = array_values(array_unique(array_map('strval', array_merge(
        is_array($sCo['revokedSanctionIds'] ?? null) ? $sCo['revokedSanctionIds'] : [],
        is_array($co['revokedSanctionIds'] ?? null) ? $co['revokedSanctionIds'] : []
    ))));
    if (!empty($mergedRevSanc)) {
        $co['revokedSanctionIds'] = $mergedRevSanc;
    }

    $verifiedFtIds = [];
    foreach (array_merge(
        is_array($sCo['flightTests'] ?? null) ? $sCo['flightTests'] : [],
        is_array($co['flightTests'] ?? null) ? $co['flightTests'] : []
    ) as $vFt) {
        if (is_array($vFt) && !empty($vFt['id']) && !empty($vFt['verified'])) {
            $verifiedFtIds[(string)$vFt['id']] = true;
        }
    }
    $mergedDelFt = array_values(array_filter(array_unique(array_map('strval', array_merge(
        is_array($sCo['deletedFlightTestIds'] ?? null) ? $sCo['deletedFlightTestIds'] : [],
        is_array($co['deletedFlightTestIds'] ?? null) ? $co['deletedFlightTestIds'] : []
    ))), function (string $fid) use ($verifiedFtIds): bool {
        return $fid !== '' && !isset($verifiedFtIds[$fid]);
    }));
    if (!empty($mergedDelFt)) {
        $co['deletedFlightTestIds'] = $mergedDelFt;
    }

    // 2. Ledger + initialBalance + recálculo exacto de saldo
    if (isset($sCo['initialBalance']) && is_numeric($sCo['initialBalance'])) {
        if (!isset($co['initialBalance']) || !is_numeric($co['initialBalance']) || (int)($sCo['authUpdatedAt'] ?? 0) >= (int)($co['authUpdatedAt'] ?? 0)) {
            $co['initialBalance'] = (float)$sCo['initialBalance'];
        }
    }
    $sLedger = is_array($sCo['ledger'] ?? null) ? $sCo['ledger'] : [];
    $cLedger = is_array($co['ledger'] ?? null) ? $co['ledger'] : [];
    if (!empty($sLedger) || !empty($cLedger)) {
        $mergedLedger = mergeCompanyArraysLWWServer($sLedger, $cLedger, ['timestamp', 'updatedAt'], false);
        if (!empty($mergedDelTx)) {
            $delTxSet = array_flip($mergedDelTx);
            $mergedLedger = array_values(array_filter($mergedLedger, function ($tx) use ($delTxSet): bool {
                $tid = (string)($tx['id'] ?? $tx['tx_id'] ?? '');
                return $tid === '' || !isset($delTxSet[$tid]);
            }));
        }
        $co['ledger'] = $mergedLedger;
        $co['balance'] = recalculateCompanyBalanceServer($co);
    } elseif (isset($sCo['initialBalance']) && is_numeric($sCo['initialBalance'])) {
        $co['balance'] = recalculateCompanyBalanceServer($co);
    }

    // 3. Sanciones y alertas de crisis
    $sSanctions = is_array($sCo['sanctions'] ?? null) ? $sCo['sanctions'] : [];
    $cSanctions = is_array($co['sanctions'] ?? null) ? $co['sanctions'] : [];
    if (!empty($sSanctions) || !empty($cSanctions)) {
        $mergedSanc = mergeCompanyArraysLWWServer($sSanctions, $cSanctions, ['updatedAt', 'resolvedAt', 'timestamp'], false);
        $revSancSet = array_flip($mergedRevSanc);
        foreach ($mergedSanc as &$sRef) {
            if (is_array($sRef) && !empty($sRef['id']) && isset($revSancSet[(string)$sRef['id']])) {
                $sRef['revoked'] = true;
            }
        }
        unset($sRef);
        $co['sanctions'] = $mergedSanc;
    }
    $sCrisis = is_array($sCo['crisisAlerts'] ?? null) ? $sCo['crisisAlerts'] : [];
    $cCrisis = is_array($co['crisisAlerts'] ?? null) ? $co['crisisAlerts'] : [];
    if (!empty($sCrisis) || !empty($cCrisis)) {
        $mergedCrisis = mergeCompanyArraysLWWServer($sCrisis, $cCrisis, ['updatedAt', 'timestamp'], false);
        if (!empty($mergedRevSanc)) {
            $revSancSet = array_flip($mergedRevSanc);
            $mergedCrisis = array_values(array_filter($mergedCrisis, function ($ca) use ($revSancSet): bool {
                return is_array($ca) && !isset($revSancSet[(string)($ca['id'] ?? '')]);
            }));
        }
        $co['crisisAlerts'] = $mergedCrisis;
    }

    // 4. Notificaciones filtradas contra dismissedNotificationIds
    $sNotifs = is_array($sCo['notifications'] ?? null) ? $sCo['notifications'] : [];
    $cNotifs = is_array($co['notifications'] ?? null) ? $co['notifications'] : [];
    if (!empty($sNotifs) || !empty($cNotifs)) {
        $mergedNotifs = mergeCompanyArraysLWWServer($sNotifs, $cNotifs, ['timestamp', 'updatedAt'], true);
        if (!empty($globalDismissedNotifIds)) {
            $dismSet = array_flip(array_map('strval', $globalDismissedNotifIds));
            $mergedNotifs = array_values(array_filter($mergedNotifs, function ($nt) use ($dismSet): bool {
                return is_array($nt) && !isset($dismSet[(string)($nt['id'] ?? '')]);
            }));
        }
        $co['notifications'] = array_slice($mergedNotifs, 0, 150);
    }

    // 5. Vuelos (incorpora nuevos de $sCo, preserva verificados y filtra deletedFlightTestIds)
    $sFts = is_array($sCo['flightTests'] ?? null) ? $sCo['flightTests'] : [];
    $cFts = is_array($co['flightTests'] ?? null) ? $co['flightTests'] : [];
    if (!empty($sFts) || !empty($cFts)) {
        $mergedFts = mergeCompanyArraysLWWServer($sFts, $cFts, ['updatedAt', 'verifiedAt', 'timestamp'], false);
        $sFtVerMap = [];
        foreach ($sFts as $sFtV) {
            if (is_array($sFtV) && !empty($sFtV['id']) && !empty($sFtV['verified'])) {
                $sFtVerMap[(string)$sFtV['id']] = $sFtV;
            }
        }
        $delFtSet = array_flip($mergedDelFt);
        $finalFts = [];
        foreach ($mergedFts as $ftItem) {
            if (!is_array($ftItem)) continue;
            $fid = (string)($ftItem['id'] ?? '');
            if ($fid !== '' && isset($delFtSet[$fid])) continue;
            if ($fid !== '' && isset($sFtVerMap[$fid]) && empty($ftItem['verified'])) {
                foreach (['verified', 'verifiedAt', 'verifiedBy', 'heightVerifiedMm', 'trigValidated', 'costVerifiedEurV', 'bomCostAtVerifyEurV'] as $vK) {
                    if (array_key_exists($vK, $sFtVerMap[$fid])) $ftItem[$vK] = $sFtVerMap[$fid][$vK];
                }
            }
            $finalFts[] = $ftItem;
        }
        $co['flightTests'] = $finalFts;
    }

    // 6. Credenciales, roles (AUXILIAR), clase, unlockAllContracts y contractWindowOverrides
    $sAuthTs = (int)($sCo['authUpdatedAt'] ?? 0);
    $cAuthTs = (int)($co['authUpdatedAt'] ?? 0);
    if ($sAuthTs >= $cAuthTs || (empty($co['authVault']['code']) && !empty($sCo['authVault']['code']))) {
        if (!empty($sCo['authVault']['code']) || !empty($sCo['authVault']['roles'])) {
            $co['authVault'] = $sCo['authVault'];
        }
        if (!empty($sCo['accessCode'])) $co['accessCode'] = $sCo['accessCode'];
        if (array_key_exists('authUpdatedAt', $sCo)) $co['authUpdatedAt'] = $sCo['authUpdatedAt'];
        if (array_key_exists('roles', $sCo)) $co['roles'] = $sCo['roles'];
        if (array_key_exists('auxRoleDept', $sCo)) $co['auxRoleDept'] = $sCo['auxRoleDept'];
        else unset($co['auxRoleDept']);
        if (array_key_exists('auxRoleRequest', $sCo)) $co['auxRoleRequest'] = $sCo['auxRoleRequest'];
    }
    if (array_key_exists('classGroup', $sCo)) $co['classGroup'] = $sCo['classGroup'];
    if (array_key_exists('isTestCompany', $sCo)) $co['isTestCompany'] = $sCo['isTestCompany'];
    if (!$isCoordActor) {
        if (array_key_exists('unlockAllContracts', $sCo)) $co['unlockAllContracts'] = $sCo['unlockAllContracts'];
        else unset($co['unlockAllContracts']);
    } elseif (!empty($sCo['unlockAllContracts']) && !isset($co['unlockAllContracts'])) {
        $co['unlockAllContracts'] = $sCo['unlockAllContracts'];
    }
    if (isset($sCo['contractWindowOverrides']) && is_array($sCo['contractWindowOverrides'])) {
        $cCwo = is_array($co['contractWindowOverrides'] ?? null) ? $co['contractWindowOverrides'] : [];
        foreach (['I', 'II', 'III', 'IV'] as $phKey) {
            $sOv = is_array($sCo['contractWindowOverrides'][$phKey] ?? null) ? $sCo['contractWindowOverrides'][$phKey] : null;
            $cOv = is_array($cCwo[$phKey] ?? null) ? $cCwo[$phKey] : null;
            if ($sOv && (!$cOv || max((int)($sOv['updatedAt'] ?? 0), (int)($sOv['reopenedAt'] ?? 0)) >= max((int)($cOv['updatedAt'] ?? 0), (int)($cOv['reopenedAt'] ?? 0)))) {
                $cCwo[$phKey] = $sOv;
            }
        }
        $co['contractWindowOverrides'] = $cCwo;
    }

    // 7. Calificaciones por asignatura
    if (!empty($sCo['grades']) && is_array($sCo['grades'])) {
        $co['grades'] = is_array($co['grades'] ?? null) ? $co['grades'] : [];
        foreach ($sCo['grades'] as $gSubj => $gVal) {
            if (!is_array($gVal)) continue;
            $lG = is_array($co['grades'][$gSubj] ?? null) ? $co['grades'][$gSubj] : null;
            $sGTime = (int)($gVal['updatedAt'] ?? 0);
            $lGTime = $lG ? (int)($lG['updatedAt'] ?? 0) : 0;
            if (!$lG || $sGTime >= $lGTime) {
                $co['grades'][$gSubj] = $gVal;
            }
        }
    }

    // 8. Patrocinio (respeta retirada cuando sponsorUpdatedAt más reciente tiene null)
    $sSpTs = (int)($sCo['sponsorUpdatedAt'] ?? ($sCo['sponsorData']['updatedAt'] ?? 0));
    $lSpTs = (int)($co['sponsorUpdatedAt'] ?? ($co['sponsorData']['updatedAt'] ?? 0));
    if (($sSpTs > 0 && $sSpTs >= $lSpTs) || (!empty($sCo['sponsorAwarded']) && $lSpTs === 0)) {
        $co['sponsorAwarded'] = $sCo['sponsorAwarded'] ?? null;
        if (array_key_exists('sponsorData', $sCo)) $co['sponsorData'] = $sCo['sponsorData'];
        if ($sSpTs > 0) $co['sponsorUpdatedAt'] = $sSpTs;
    }

    // 9. Licencia AESA, Contratos, Dividendos
    if (!empty($sCo['launchLicense']) && is_array($sCo['launchLicense'])) {
        $cLic = is_array($co['launchLicense'] ?? null) ? $co['launchLicense'] : null;
        $sLicTime = max((int)($sCo['launchLicense']['updatedAt'] ?? 0), (int)($sCo['launchLicense']['approvedAt'] ?? 0), (int)($sCo['launchLicense']['rejectedAt'] ?? 0), (int)($sCo['launchLicense']['appliedAt'] ?? 0));
        $cLicTime = $cLic ? max((int)($cLic['updatedAt'] ?? 0), (int)($cLic['approvedAt'] ?? 0), (int)($cLic['rejectedAt'] ?? 0), (int)($cLic['appliedAt'] ?? 0)) : 0;
        if (!$cLic || $sLicTime >= $cLicTime) {
            $co['launchLicense'] = $sCo['launchLicense'];
        }
    }
    if (!empty($sCo['contracts']) && is_array($sCo['contracts'])) {
        $co['contracts'] = is_array($co['contracts'] ?? null) ? $co['contracts'] : [];
        foreach ($sCo['contracts'] as $ph => $sC) {
            if (!is_array($sC)) continue;
            $lC = is_array($co['contracts'][$ph] ?? null) ? $co['contracts'][$ph] : null;
            $sCTime = max((int)($sC['updatedAt'] ?? 0), (int)($sC['settledAt'] ?? 0), (int)($sC['signedAt'] ?? 0));
            $lCTime = $lC ? max((int)($lC['updatedAt'] ?? 0), (int)($lC['settledAt'] ?? 0), (int)($lC['signedAt'] ?? 0)) : 0;
            if (!$lC || (!empty($sC['settledAt']) && empty($lC['settledAt'])) || $sCTime >= $lCTime) {
                $co['contracts'][$ph] = $sC;
            }
        }
    }
    if (!empty($sCo['dividendHistory']['phase2']['distributedAt'])) {
        $co['dividendHistory'] = is_array($co['dividendHistory'] ?? null) ? $co['dividendHistory'] : [];
        $co['dividendHistory']['phase2'] = $sCo['dividendHistory']['phase2'];
    }

    // 10. Medallas (respetando robos recientes de medallas exclusivas robables: EXC_02, EXC_06, EXC_07)
    if (is_array($sCo['achievements'] ?? null)) {
        $co['achievements'] = is_array($co['achievements'] ?? null) ? $co['achievements'] : [];
        foreach ($sCo['achievements'] as $acKey => $acData) {
            if (!isset($co['achievements'][$acKey])) {
                $co['achievements'][$acKey] = $acData;
            } elseif (is_array($acData) && is_array($co['achievements'][$acKey])) {
                $sCnt = (int)($acData['count'] ?? 1);
                $iCnt = (int)($co['achievements'][$acKey]['count'] ?? 1);
                if ($sCnt > $iCnt) $co['achievements'][$acKey] = $acData;
            }
        }
        $stealableCodes = ['EXC_02', 'EXC_06', 'EXC_07'];
        if (!empty($recordHistory) && $cid !== '') {
            $coUpdRef = (int)($co['updatedAt'] ?? 0);
            foreach ($stealableCodes as $excCode) {
                if (isset($co['achievements'][$excCode]) && !isset($sCo['achievements'][$excCode])) {
                    foreach ($recordHistory as $rhRow) {
                        if (is_array($rhRow)
                            && (string)($rhRow['code'] ?? '') === $excCode
                            && ($rhRow['fromCoId'] ?? '') === $cid
                            && (int)($rhRow['timestamp'] ?? 0) >= $coUpdRef
                        ) {
                            unset($co['achievements'][$excCode]);
                            break;
                        }
                    }
                }
            }
        }
        $co['medalsCount'] = !empty($stateCtx)
            ? countActiveAchievementsForCompanyServer($stateCtx, $co, $cid)
            : count($co['achievements']);
    }
    if (array_key_exists('duelWins', $sCo)) {
        $co['duelWins'] = max(0, (int)($sCo['duelWins'] ?? 0));
    }
    $sSeenByRole = is_array($sCo['medalsSeenByRole'] ?? null) ? $sCo['medalsSeenByRole'] : [];
    $lSeenByRole = is_array($co['medalsSeenByRole'] ?? null) ? $co['medalsSeenByRole'] : [];
    if (!empty($sSeenByRole) || !empty($lSeenByRole)) {
        $co['medalsSeenByRole'] = mergeMedalsSeenByRoleServer($sSeenByRole, $lSeenByRole);
    }

    // 11. Entregables (todas las claves + LWW + unión history) y Notas de prensa DOC_15
    if (!empty($sCo['deliverables']) && is_array($sCo['deliverables'])) {
        $co['deliverables'] = is_array($co['deliverables'] ?? null) ? $co['deliverables'] : [];
        foreach ($sCo['deliverables'] as $dKey => $sDel) {
            if (!is_array($sDel)) continue;
            $lDel = is_array($co['deliverables'][$dKey] ?? null) ? $co['deliverables'][$dKey] : null;
            if (!$lDel) {
                $co['deliverables'][$dKey] = $sDel;
                continue;
            }
            $sDT = parseMsTimestamp($sDel['updatedAt'] ?? 0);
            $lDT = parseMsTimestamp($lDel['updatedAt'] ?? 0);
            $mergedHist = [];
            $seenH = [];
            foreach (array_merge(is_array($lDel['history'] ?? null) ? $lDel['history'] : [], is_array($sDel['history'] ?? null) ? $sDel['history'] : []) as $hIt) {
                if (!is_array($hIt)) continue;
                $hSig = json_encode($hIt, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
                if ($hSig !== false && !isset($seenH[$hSig])) {
                    $seenH[$hSig] = true;
                    $mergedHist[] = $hIt;
                }
            }
            $winnerDel = ($sDT > $lDT || (!empty($sDel['returnByTeacher']) && $sDT >= $lDT) || (!empty($sDel['autoEscalatedByDeadline']) && ($sDel['status'] ?? '') === 'DELIVERED_TO_TEACHER' && empty($lDel['returnByTeacher']) && !in_array(strtoupper(trim((string)($lDel['status'] ?? ''))), ['DELIVERED_TO_TEACHER', 'REVIEWED', 'ACCEPTED', 'GRADED', 'APPROVED'], true))) ? $sDel : $lDel;
            if (!empty($mergedHist)) $winnerDel['history'] = $mergedHist;
            $winnerDel['returnCount'] = max((int)($sDel['returnCount'] ?? 0), (int)($lDel['returnCount'] ?? 0));
            $sFd = parseMsTimestamp($sDel['firstDeliveredAt'] ?? 0);
            $lFd = parseMsTimestamp($lDel['firstDeliveredAt'] ?? 0);
            if ($sFd > 0 && ($lFd <= 0 || $sFd < $lFd)) {
                $winnerDel['firstDeliveredAt'] = $sDel['firstDeliveredAt'];
            } elseif ($lFd > 0 && ($sFd <= 0 || $lFd < $sFd)) {
                $winnerDel['firstDeliveredAt'] = $lDel['firstDeliveredAt'];
            }
            $co['deliverables'][$dKey] = $winnerDel;
        }
    }
    if (!empty($sCo['pressReleases']) && is_array($sCo['pressReleases'])) {
        $co['pressReleases'] = is_array($co['pressReleases'] ?? null) ? $co['pressReleases'] : [];
        $getPrTs = function ($p): int {
            return is_array($p) ? max(parseMsTimestamp($p['updatedAt'] ?? 0), parseMsTimestamp($p['returnedAt'] ?? 0), parseMsTimestamp($p['publishedAt'] ?? 0), parseMsTimestamp($p['ceoValidatedAt'] ?? 0)) : 0;
        };
        foreach ($sCo['pressReleases'] as $ph => $sPr) {
            if (!is_array($sPr)) continue;
            $lPr = is_array($co['pressReleases'][$ph] ?? null) ? $co['pressReleases'][$ph] : null;
            if (!$lPr || $getPrTs($sPr) > $getPrTs($lPr) || (($sPr['status'] ?? '') === 'RETURNED' && $getPrTs($sPr) >= $getPrTs($lPr))) {
                $co['pressReleases'][$ph] = $sPr;
            }
        }
    }

    // 12. Identidad, Marca, HR, DOC_13, IA, Marketing y Operativa
    $sNameTs = (int)($sCo['nameUpdatedAt'] ?? 0);
    $lNameTs = (int)($co['nameUpdatedAt'] ?? 0);
    if ($sNameTs > $lNameTs) {
        if (!empty($sCo['name'])) $co['name'] = $sCo['name'];
        if (isset($sCo['previousNames'])) $co['previousNames'] = $sCo['previousNames'];
        $co['nameUpdatedAt'] = $sNameTs;
    }
    if (isset($sCo['nameChangeRequest']) && is_array($sCo['nameChangeRequest'])) {
        $getNcrTs = function ($r): int {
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
        if (array_key_exists('slogan', $sCo)) $co['slogan'] = $sCo['slogan'];
        $co['brandUpdatedAt'] = $sBrandTs;
    }
    $sLogoTs = (int)($sCo['logoUpdatedAt'] ?? 0);
    $lLogoTs = (int)($co['logoUpdatedAt'] ?? 0);
    if ($sLogoTs > $lLogoTs) {
        if (array_key_exists('logo', $sCo)) $co['logo'] = $sCo['logo'];
        $co['logoUpdatedAt'] = $sLogoTs;
    } elseif ($sLogoTs === 0 && $lLogoTs === 0 && $sBrandTs > $lBrandTs) {
        if (array_key_exists('logo', $sCo)) $co['logo'] = $sCo['logo'];
    }

    if (!empty($sCo['inactivityReports']) && is_array($sCo['inactivityReports'])) {
        $co['inactivityReports'] = mergeCompanyArraysLWWServer(
            $sCo['inactivityReports'],
            is_array($co['inactivityReports'] ?? null) ? $co['inactivityReports'] : [],
            ['resolvedAt', 'updatedAt', 'warnedAt', 'timestamp'],
            false
        );
    }
    if (!empty($sCo['specialItemRequests']) && is_array($sCo['specialItemRequests'])) {
        $co['specialItemRequests'] = mergeCompanyArraysLWWServer(
            $sCo['specialItemRequests'],
            is_array($co['specialItemRequests'] ?? null) ? $co['specialItemRequests'] : [],
            ['resolvedAt', 'updatedAt', 'resubmittedAt', 'rejectedAt', 'approvedAt', 'createdAt'],
            false
        );
    }
    if (!empty($sCo['aiPrompts']) && is_array($sCo['aiPrompts'])) {
        $mergedAi = mergeCompanyArraysLWWServer(
            $sCo['aiPrompts'],
            is_array($co['aiPrompts'] ?? null) ? $co['aiPrompts'] : [],
            ['updatedAt', 'reviewedAt', 'createdAt'],
            false
        );
        $sAiAnul = [];
        foreach ($sCo['aiPrompts'] as $sAi) {
            if (is_array($sAi) && !empty($sAi['id']) && ($sAi['status'] ?? '') === 'ANULADO_DOCENTE') {
                $sAiAnul[(string)$sAi['id']] = $sAi;
            }
        }
        foreach ($mergedAi as &$mAi) {
            if (is_array($mAi) && !empty($mAi['id']) && isset($sAiAnul[(string)$mAi['id']])) {
                $sAiM = $sAiAnul[(string)$mAi['id']];
                if ((int)($sAiM['updatedAt'] ?? 0) >= (int)($mAi['updatedAt'] ?? 0)) {
                    $mAi = $sAiM;
                }
            }
        }
        unset($mAi);
        $co['aiPrompts'] = $mergedAi;
    }

    // Campañas de Marketing y acciones ejecutadas
    $sCamps = is_array($sCo['marketingCampaigns'] ?? null) ? $sCo['marketingCampaigns'] : [];
    $cCamps = is_array($co['marketingCampaigns'] ?? null) ? $co['marketingCampaigns'] : [];
    if (!empty($sCamps) || !empty($cCamps)) {
        $campMap = [];
        foreach ($sCamps as $sc) {
            if (is_array($sc) && !empty($sc['id'])) $campMap[(string)$sc['id']] = $sc;
        }
        foreach ($cCamps as $cc) {
            if (!is_array($cc) || empty($cc['id'])) continue;
            $mcid = (string)$cc['id'];
            if (!isset($campMap[$mcid])) {
                $campMap[$mcid] = $cc;
                continue;
            }
            $sc = $campMap[$mcid];
            $sTs = max((int)($sc['updatedAt'] ?? 0), (int)($sc['approvedAt'] ?? 0));
            $cTs = max((int)($cc['updatedAt'] ?? 0), (int)($cc['approvedAt'] ?? 0));
            $baseCamp = ($cTs > $sTs) ? $cc : $sc;
            $baseCamp['executedActions'] = mergeCompanyArraysLWWServer(
                is_array($sc['executedActions'] ?? null) ? $sc['executedActions'] : [],
                is_array($cc['executedActions'] ?? null) ? $cc['executedActions'] : [],
                ['gradedAt', 'reviewedAt', 'updatedAt', 'resubmittedAt', 'timestamp'],
                true
            );
            $campMap[$mcid] = $baseCamp;
        }
        $co['marketingCampaigns'] = array_values($campMap);
    }

    // Pedidos, Costes reales, Gobernanza y Carrito/BOM
    if (!empty($sCo['orders']) && is_array($sCo['orders'])) {
        $co['orders'] = mergeCompanyArraysLWWServer(
            $sCo['orders'],
            is_array($co['orders'] ?? null) ? $co['orders'] : [],
            ['updatedAt', 'executedAt', 'lastPartialAt', 'approvedAt', 'timestamp'],
            true
        );
    }
    if (!empty($sCo['realCosts']) && is_array($sCo['realCosts'])) {
        $co['realCosts'] = mergeCompanyArraysLWWServer(
            $sCo['realCosts'],
            is_array($co['realCosts'] ?? null) ? $co['realCosts'] : [],
            ['updatedAt', 'timestamp'],
            true
        );
    }
    foreach (['votingMotions', 'executiveResolutions', 'meetingMinutes'] as $govArrKey) {
        if (!empty($sCo[$govArrKey]) && is_array($sCo[$govArrKey])) {
            $co[$govArrKey] = mergeCompanyArraysLWWServer(
                $sCo[$govArrKey],
                is_array($co[$govArrKey] ?? null) ? $co[$govArrKey] : [],
                ['updatedAt', 'resolvedAt', 'timestamp'],
                true
            );
        }
    }
    if ((int)($sCo['bomUpdatedAt'] ?? 0) > (int)($co['bomUpdatedAt'] ?? 0) && isset($sCo['bom'])) {
        $co['bom'] = $sCo['bom'];
        $co['bomUpdatedAt'] = (int)$sCo['bomUpdatedAt'];
    }
    if ((int)($sCo['cartUpdatedAt'] ?? 0) > (int)($co['cartUpdatedAt'] ?? 0) && isset($sCo['cart'])) {
        $co['cart'] = $sCo['cart'];
        $co['cartUpdatedAt'] = (int)$sCo['cartUpdatedAt'];
    }
    if (!empty($sCo['loginStats']) && is_array($sCo['loginStats'])) {
        $co['loginStats'] = mergeLoginStatsArr($sCo['loginStats'], is_array($co['loginStats'] ?? null) ? $co['loginStats'] : []);
    }

    return $co;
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
        $achCatalog = getAchievementCatalogServer();
        foreach ($state['companies'] as $cid => &$co) {
            if (is_array($co)) {
                $co['id'] = (string)$cid;
                unset($co['authVault'], $co['roles'], $co['accessCode']);
                $medalsOnForCo = isFeatureEnabledServer('medals', $state, $co, (string)$cid);
                $co['medalsCount'] = $medalsOnForCo ? countActiveAchievementsForCompanyServer($state, $co, (string)$cid) : 0;
                if (!$includeContestDraft) {
                    unset($co['realCosts']);
                    if (isset($co['orders']) && is_array($co['orders'])) {
                        foreach ($co['orders'] as &$ordSan) {
                            if (is_array($ordSan) && isset($ordSan['items']) && is_array($ordSan['items'])) {
                                foreach ($ordSan['items'] as &$itSan) {
                                    if (is_array($itSan)) {
                                        unset($itSan['realEur']);
                                    }
                                }
                                unset($itSan);
                            }
                        }
                        unset($ordSan);
                    }
                }
                if (!$includeContestDraft && isset($co['auxRoleRequest']) && is_array($co['auxRoleRequest'])) {
                    unset($co['auxRoleRequest']['pin']);
                }
                if (!$includeTeacherPrivate) {
                    unset($co['inactivityReports']);
                    if (!$medalsOnForCo || $viewerCompanyId === null || (string)$cid !== $viewerCompanyId) {
                        unset($co['achievements'], $co['achievementsRadar']);
                    } else {
                        if (isset($co['achievements']) && is_array($co['achievements'])) {
                            foreach ($co['achievements'] as $acCode => &$acMeta) {
                                if (is_array($acMeta) && isset($achCatalog[$acCode])) {
                                    $acMeta['name'] = $achCatalog[$acCode]['name'];
                                    $acMeta['desc'] = $achCatalog[$acCode]['desc'];
                                }
                            }
                            unset($acMeta);
                        }
                        $co['achievementsRadar'] = computeRadarForCompanyServer($state, $co, (string)$cid);
                    }
                    if ($viewerCompanyId === null || (string)$cid !== $viewerCompanyId) {
                        unset($co['grades']);
                    }
                } else {
                    if ($medalsOnForCo && isset($co['achievements']) && is_array($co['achievements'])) {
                        foreach ($co['achievements'] as $acCode => &$acMeta) {
                            if (is_array($acMeta) && isset($achCatalog[$acCode])) {
                                $acMeta['name'] = $achCatalog[$acCode]['name'];
                                $acMeta['desc'] = $achCatalog[$acCode]['desc'];
                            }
                        }
                        unset($acMeta);
                    }
                    $co['achievementsRadar'] = $medalsOnForCo ? computeRadarForCompanyServer($state, $co, (string)$cid) : [];
                }
                $skipDicts = [];
                if (!$includeTeacherPrivate) {
                    if (!$medalsOnForCo || $viewerCompanyId === null || (string)$cid !== $viewerCompanyId) {
                        $skipDicts[] = 'achievements';
                    }
                    if ($viewerCompanyId === null || (string)$cid !== $viewerCompanyId) {
                        $skipDicts[] = 'grades';
                    }
                }
                normalizeCompanyDictsForJson($co, $skipDicts);
            }
        }
        unset($co);
        if (count($state['companies']) === 0) {
            $state['companies'] = new \stdClass();
        }
    }
    if (!$includeTeacherPrivate) {
        unset($state['securityIncidents']);
        if (isset($state['config']['phaseAnnouncement']) && is_array($state['config']['phaseAnnouncement'])) {
            $ann = $state['config']['phaseAnnouncement'];
            $annMode = strtolower(trim((string)($ann['mode'] ?? 'off')));
            $viewerCid = trim((string)($viewerCompanyId ?? ''));
            $viewerCo = ($viewerCid !== '' && is_array($state['companies'] ?? null) && isset($state['companies'][$viewerCid]) && is_array($state['companies'][$viewerCid]))
                ? $state['companies'][$viewerCid]
                : null;
            $isViewerTest = ($viewerCo !== null) && (
                function_exists('isTestCompanyArr')
                    ? isTestCompanyArr($viewerCo, $viewerCid)
                    : (isBuiltinSandboxCid($viewerCid) || strtoupper((string)($viewerCo['classGroup'] ?? '')) === 'TEST' || !empty($viewerCo['isTestCompany']))
            );
            if ($viewerCid === '' || $annMode === 'off' || ($annMode === 'test' && !$isViewerTest)) {
                unset($state['config']['phaseAnnouncement']);
            } elseif (isset($ann['highlights']) && is_array($ann['highlights'])) {
                $ff = is_array($state['config']['featureFlags'] ?? null) ? $state['config']['featureFlags'] : [];
                $state['config']['phaseAnnouncement']['highlights'] = array_values(array_filter($ann['highlights'], function ($h) use ($ff, $isViewerTest) {
                    if (!is_array($h)) return false;
                    $req = strtolower(trim((string)($h['requiresFeature'] ?? '')));
                    if ($req === '') return true;
                    $fMode = strtolower(trim((string)($ff[$req] ?? 'off')));
                    return ($fMode === 'all') || ($fMode === 'test' && $isViewerTest);
                }));
            }
        }
    }
    if (isset($state['finalContest']) && is_array($state['finalContest'])) {
        $state['finalContest'] = redactFinalContestForClient($state['finalContest'], $includeContestDraft);
    }
    if (isset($state['realCompanyLogos']) && is_array($state['realCompanyLogos']) && count($state['realCompanyLogos']) === 0) {
        $state['realCompanyLogos'] = new \stdClass();
    }
    if (!$includeContestDraft) {
        unset($state['printEditions'], $state['printAdLibrary'], $state['deletedPrintEditionIds'], $state['deletedPrintAdIds']);
        if (isset($state['config']['orbita'])) {
            unset($state['config']['orbita']);
        }
        if (isset($state['news']) && is_array($state['news'])) {
            $state['news'] = array_values(array_filter($state['news'], function ($it) {
                return is_array($it) && strtoupper((string)($it['status'] ?? 'PUBLISHED')) !== 'DRAFT';
            }));
        }
    }
    if (isset($state['suggestionsToAlex']) && is_array($state['suggestionsToAlex'])) {
        $state['suggestionsToAlex'] = array_values(array_map('normalizeSuggestionItemServer', array_filter($state['suggestionsToAlex'], 'is_array')));
    }
    unset($state['officialNews']);
    return $state;
}

function recalculateSubjectFinalGradeServer(array &$co, string $subject): void {
    $weightsMap = [
        'FYQ' => ['c1' => 0.10, 'c_ws' => 0.10, 'c2' => 0.30, 'c3' => 0.30, 'c4' => 0.10, 'c5' => 0.10],
        'ECO' => ['c2' => 0.25, 'c4' => 0.25, 'c3' => 0.25, 'c5' => 0.25],
        'LYE' => ['c1' => 0.10, 'c2' => 0.10, 'c3' => 0.25, 'c4' => 0.15, 'c5' => 0.10, 'c6' => 0.10, 'c7' => 0.20],
        'LEN' => ['c1' => 0.50, 'c2' => 0.40, 'c3' => 0.025, 'c4' => 0.025, 'c5' => 0.025, 'c6' => 0.025],
        'MAT' => ['c1' => 0.25, 'c2' => 0.25, 'c3' => 0.25, 'c4' => 0.25],
        'ING' => ['c1' => 0.70, 'c2' => 0.30]
    ];
    if (!isset($weightsMap[$subject]) || !isset($co['grades'][$subject]) || !is_array($co['grades'][$subject])) {
        return;
    }
    $scores = is_array($co['grades'][$subject]['scores'] ?? null) ? $co['grades'][$subject]['scores'] : [];
    $wSum = 0.0;
    $eW = 0.0;
    foreach ($weightsMap[$subject] as $critId => $weight) {
        if (!array_key_exists($critId, $scores)) continue;
        $val = $scores[$critId];
        if ($val === '' || $val === null || !is_numeric($val)) continue;
        $num = (float)$val;
        if (!is_finite($num)) continue;
        $wSum += $num * (float)$weight;
        $eW += (float)$weight;
    }
    $co['grades'][$subject]['final'] = $eW > 0.0 ? round($wSum, 2) : null;
}

function normalizeSuggestionItemServer(array $s): array {
    $id = trim((string)($s['id'] ?? ''));
    if ($id === '') {
        $seed = ((string)($s['author'] ?? '')) . '|' . ((string)($s['date'] ?? '')) . '|' . ((string)($s['text'] ?? ''));
        $s['id'] = 'SUG-LEGACY-' . substr(sha1($seed), 0, 12);
    } else {
        $s['id'] = $id;
    }
    return $s;
}

function parseSuggestionTimestampMsServer(array $s): int {
    foreach (['timestamp', 'createdAt'] as $k) {
        if (isset($s[$k]) && is_numeric($s[$k])) {
            $num = (float)$s[$k];
            if ($num > 0) {
                return ($num < 100000000000.0) ? (int)round($num * 1000) : (int)round($num);
            }
        }
    }
    $dateStr = trim((string)($s['date'] ?? ''));
    if ($dateStr === '') return 0;
    $tz = new \DateTimeZone('Europe/Madrid');
    if (preg_match('/^(\d{1,2})\/(\d{1,2})\/(\d{4})(?:[,\s]+(\d{1,2}):(\d{2})(?::(\d{2}))?)?/', $dateStr, $m)) {
        $day = (int)$m[1];
        $month = (int)$m[2];
        $year = (int)$m[3];
        $hour = isset($m[4]) ? (int)$m[4] : 0;
        $min = isset($m[5]) ? (int)$m[5] : 0;
        $sec = isset($m[6]) ? (int)$m[6] : 0;
        if (checkdate($month, $day, $year)) {
            $dtStr = sprintf('%04d-%02d-%02d %02d:%02d:%02d', $year, $month, $day, min(23, $hour), min(59, $min), min(59, $sec));
            try {
                $dt = new \DateTimeImmutable($dtStr, $tz);
                return $dt->getTimestamp() * 1000;
            } catch (\Throwable $e) {
                return 0;
            }
        }
        return 0;
    }
    if (preg_match('/^\d{4}-\d{2}-\d{2}/', $dateStr)) {
        try {
            $dt = new \DateTimeImmutable($dateStr, $tz);
            return $dt->getTimestamp() * 1000;
        } catch (\Throwable $e) {
            return 0;
        }
    }
    return 0;
}

function isValidTeacherDriveTemplateUrlServer(string $url): bool {
    $clean = trim($url);
    if ($clean === '' || strlen($clean) > 1500) return false;
    return (bool)preg_match('#^https://((drive|docs|sheets|slides)\.google\.com/|forms\.gle/)#i', $clean);
}

function pushCompanyNotificationServer(array &$co, string $role, string $message, string $type, int $now, ?array $target = null): void {
    $co['notifications'] = is_array($co['notifications'] ?? null) ? $co['notifications'] : [];
    array_unshift($co['notifications'], [
        'id' => 'NOTIF-' . $now . '-' . bin2hex(random_bytes(2)),
        'role' => $role,
        'message' => $message,
        'type' => $type,
        'date' => date('d/m/Y, H:i:s'),
        'timestamp' => $now,
        'updatedAt' => $now,
        'read' => false,
        'target' => $target
    ]);
    $co['notifications'] = array_slice($co['notifications'], 0, 150);
}

function getDeliverableSubjectMapServer(): array {
    return [
        'preliminaryReport' => 'FYQ',
        'hoja_taller_fyq' => 'FYQ',
        'technicalReport' => 'FYQ',
        'flightDiary_f2' => 'FYQ',
        'flightDiary_f3' => 'FYQ',
        'brandIdentity_dec' => 'LYE',
        'decisionDiary_dec' => 'LYE',
        'brandIdentity_apr' => 'LYE',
        'businessModelDoc' => 'LYE',
        'businessModelCanvas' => 'LYE',
        'decisionDiary_apr' => 'LYE',
        'investorDossier' => 'LEN',
        'lenPressRelease' => 'LEN',
        'lenAd' => 'LEN',
        'lenReportage' => 'LEN',
        'lenNews' => 'LEN',
        'goniometerEvidence' => 'MAT',
        'mathReportDist' => 'MAT',
        'mathReportTwoPoints' => 'MAT',
        'mathReportFinal' => 'MAT',
        'budgetInitial' => 'ECO',
        'budgetPostProto' => 'ECO',
        'balanceSheet' => 'ECO',
        'incomeStatement' => 'ECO'
    ];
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
            $co['balance'] = recalculateCompanyBalanceServer($co);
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
                $co['balance'] = recalculateCompanyBalanceServer($co);
                if (isset($co['ledger'][0]) && is_array($co['ledger'][0]) && strpos((string)($co['ledger'][0]['id'] ?? ''), 'MKT-ADJ-') === 0) {
                    $co['ledger'][0]['final'] = $co['balance'];
                }
            }
        }
    }
    unset($co);
    return $changed;
}

function getBuiltinTestCompaniesMetaServer(): array {
    return [
        'sandbox_master' => [
            'name' => 'MARS-X SANDBOX (PRUEBAS)',
            'code' => 'TEST-0000',
            'unlockAllContracts' => true,
            'simulatedPhase' => null
        ],
        'sandbox_student' => [
            'name' => 'MARS-X ALUMNO (ESTÁNDAR)',
            'code' => 'TEST-1111',
            'unlockAllContracts' => false,
            'simulatedPhase' => null
        ],
        'sandbox_phase2' => [
            'name' => 'MARS-X TEST · FASE II',
            'code' => 'TEST-2222',
            'unlockAllContracts' => false,
            'simulatedPhase' => 'II'
        ],
        'sandbox_phase3' => [
            'name' => 'MARS-X TEST · FASE III',
            'code' => 'TEST-3333',
            'unlockAllContracts' => false,
            'simulatedPhase' => 'III'
        ],
        'sandbox_phase4' => [
            'name' => 'MARS-X TEST · FASE IV',
            'code' => 'TEST-4444',
            'unlockAllContracts' => false,
            'simulatedPhase' => 'IV'
        ]
    ];
}

function buildSeededTestCompanyPayloadServer(string $cid, array $existingCo = [], int $nowMs = 0): array {
    $defs = getBuiltinTestCompaniesMetaServer();
    $meta = $defs[$cid] ?? ['name' => $cid, 'code' => 'TEST-1111', 'unlockAllContracts' => false, 'simulatedPhase' => null];
    $now = $nowMs > 0 ? $nowMs : (int)round(microtime(true) * 1000);
    $allRoles = ['CEO', 'TECNICO', 'FINANZAS', 'MARKETING', 'OPERACIONES_IA', 'AUXILIAR'];
    $simPhase = $meta['simulatedPhase'];
    $simOrd = $simPhase ? getPhaseOrderServer($simPhase) : 1;

    $coT = $existingCo;
    $coT['id'] = $cid;
    $coT['name'] = $meta['name'];
    $coT['initialBalance'] = 2400;
    $coT['balance'] = 2400;
    $coT['logo'] = null;
    $coT['slogan'] = ($cid === 'sandbox_master') ? 'BANCO MAESTRO DE PRUEBAS' : ($simOrd >= 2 ? 'Misión Orbital de Pruebas' : '');
    $coT['valueProposition'] = ($cid === 'sandbox_master') ? 'Entorno de evaluación y pruebas' : ($simOrd >= 2 ? 'Propulsión segura y eficiente para pruebas de fase.' : '');
    $coT['classGroup'] = 'TEST';
    $coT['isTestCompany'] = true;
    $coT['unlockAllContracts'] = (bool)$meta['unlockAllContracts'];
    if ($simPhase !== null) {
        $coT['simulatedPhase'] = $simPhase;
    } else {
        unset($coT['simulatedPhase']);
    }
    $coT['brandApproval'] = ['status' => 'APROBADO', 'pendingLogo' => null, 'pendingSlogan' => '', 'feedback' => '', 'driveUrl' => '', 'expId' => '', 'updatedAt' => $now];
    $coT['brandStatus'] = 'APPROVED';
    $coT['auxRoleDept'] = null;
    $coT['auxRoleRequest'] = ['status' => 'INACTIVO', 'dept' => '', 'pin' => '', 'updatedAt' => $now];
    $coT['sponsorAwarded'] = null;
    $coT['sponsorData'] = ['name' => null, 'logo' => null];
    $coT['aiPrompts'] = [];
    $coT['executiveResolutions'] = [];
    $coT['flightTests'] = [];
    $coT['votingMotions'] = [];
    $coT['cart'] = [];
    $coT['cartUpdatedAt'] = $now;
    $coT['orders'] = [];
    $coT['ledger'] = [];
    $coT['deletedLedgerTxIds'] = [];
    $coT['deletedFlightTestIds'] = [];
    $coT['revokedSanctionIds'] = [];
    $coT['realCosts'] = [];
    $coT['grades'] = [];
    $coT['marketingCampaigns'] = [];
    $coT['inactivityReports'] = [];
    $coT['notifications'] = [];
    $coT['sanctions'] = [];
    $coT['crisisAlerts'] = [];
    $coT['meetingMinutes'] = [];
    $coT['specialItemRequests'] = [];
    $coT['coordinatorReports'] = [];
    $coT['previousNames'] = [];
    $coT['bom'] = [];
    $coT['bomUpdatedAt'] = $now;
    $coT['brandUpdatedAt'] = $now;
    $coT['deliverables'] = [];
    $coT['contracts'] = [];
    $coT['contractWindowOverrides'] = [];
    $coT['dividendHistory'] = [];
    $coT['phaseBalances'] = [];
    $coT['pressReleases'] = [];
    $coT['achievements'] = [];
    $coT['medalsCount'] = 0;
    $coT['duelWins'] = 0;
    $coT['medalsSeenByRole'] = [];
    $coT['achievementsRadar'] = [];
    unset($coT['cardMetrics'], $coT['launchLicense'], $coT['nameChangeRequest'], $coT['nameChangeStatus']);
    $coT['loginStats'] = ['totalLogins' => 0, 'roles' => []];
    $coT['authUpdatedAt'] = $now;
    $coT['resetAt'] = $now;
    $coT['updatedAt'] = $now;

    if (!isset($coT['authVault']) || !is_array($coT['authVault'])) {
        $coT['authVault'] = ['code' => encodeSecret($meta['code']), 'roles' => []];
    }
    if (empty($coT['authVault']['code'])) {
        $coT['authVault']['code'] = encodeSecret($meta['code']);
    }
    if (!isset($coT['authVault']['roles']) || !is_array($coT['authVault']['roles'])) {
        $coT['authVault']['roles'] = [];
    }
    if (!isset($coT['roles']) || !is_array($coT['roles'])) {
        $coT['roles'] = [];
    }
    foreach ($allRoles as $r) {
        if (empty($coT['authVault']['roles'][$r])) {
            $coT['authVault']['roles'][$r] = encodeSecret('1234');
        }
        $coT['roles'][$r] = 'PROTECTED';
    }

    // Semillas por fase para TEST-2222 (Fase II), TEST-3333 (Fase III) y TEST-4444 (Fase IV)
    $mkDeliv = function (string $docId, string $dateStr, string $roleLabel = 'EQUIPO') use ($now): array {
        return [
            'status' => 'DELIVERED_TO_TEACHER',
            'driveUrl' => 'https://docs.google.com/document/d/' . $docId . '/edit',
            'submittedAt' => $dateStr,
            'approvedByCeoAt' => $dateStr,
            'approvedBy' => 'CEO',
            'submittedBy' => $roleLabel,
            'updatedAt' => $now
        ];
    };
    $pushSeedTx = function (string $id, string $concept, string $dept, float $delta, int $ts) use (&$coT): void {
        $coT['ledger'][] = [
            'id' => $id,
            'tx_id' => $id,
            'date' => date('d/m/Y, H:i:s', (int)floor($ts / 1000)),
            'concept' => $concept,
            'dept' => $dept,
            'delta' => round($delta, 2),
            'timestamp' => $ts,
            'final' => 0
        ];
    };

    if ($simOrd >= 2) {
        // Fase I completada: 5 entregables + 1ª compra ejecutada con BOM + contrato F1-C01 cumplido
        foreach (['preliminaryReport', 'brandIdentity_dec', 'decisionDiary_dec', 'lenPressRelease', 'budgetInitial'] as $k1) {
            $coT['deliverables'][$k1] = $mkDeliv('1MarsketSeedF1_' . $k1, '10/12/2026, 11:00:00');
        }
        $ordId1 = 'ORD-SEED-F1';
        $coT['orders'][] = [
            'id' => $ordId1,
            'status' => 'EJECUTADO',
            'type' => 'B2C',
            'totalCost' => 435.0,
            'createdAt' => $now - 86400000,
            'approvedAt' => $now - 82800000,
            'executedAt' => $now - 79200000,
            'updatedAt' => $now,
            'items' => [
                ['id' => 'F03', 'name' => 'Botella de 1,5 L', 'qty' => 1, 'price' => 165.0, 'lineTotal' => 165.0, 'executed' => true, 'realEur' => 1.20, 'realShop' => 'Mercadona'],
                ['id' => 'A03', 'name' => 'Aletas de Plástico', 'qty' => 1, 'price' => 45.0, 'lineTotal' => 45.0, 'executed' => true, 'realEur' => 0.80, 'realShop' => 'Bazar'],
                ['id' => 'O03', 'name' => 'Punta de Plástico (PET)', 'qty' => 1, 'price' => 75.0, 'lineTotal' => 75.0, 'executed' => true, 'realEur' => 0.50, 'realShop' => 'Material de casa / Reciclado'],
                ['id' => 'P01', 'name' => 'Bicarbonato de Sodio', 'qty' => 10, 'price' => 10.0, 'lineTotal' => 100.0, 'executed' => true, 'realEur' => 1.10, 'realShop' => 'Mercadona'],
                ['id' => 'P02', 'name' => 'Vinagre', 'qty' => 10, 'price' => 5.0, 'lineTotal' => 50.0, 'executed' => true, 'realEur' => 0.90, 'realShop' => 'Mercadona']
            ]
        ];
        $coT['bom'] = ['ORD-SEED-F1-0', 'ORD-SEED-F1-1', 'ORD-SEED-F1-2'];
        $pushSeedTx('TX-SEED-ORD-F1', 'Compra materiales Fase I (ORD-SEED-F1)', 'OPERACIONES_IA', -435.0, $now - 79200000);
        $coT['contracts']['I'] = [
            'contractId' => 'F1-C01', 'phase' => 'I', 'company' => 'Siemens Energy',
            'title' => 'Iniciativa Aero-Eco Sostenible', 'reward' => 150, 'penalty' => 75,
            'status' => 'CUMPLIDO', 'signedAt' => $now - 90000000, 'settledAt' => $now - 72000000, 'updatedAt' => $now
        ];
        $pushSeedTx('TX-SEED-CTR-F1', 'Contrato cumplido Fase I (F1-C01)', 'CEO', 150.0, $now - 72000000);
        $coT['grades']['FYQ']['c1'] = 8.5;
        $coT['grades']['LYE']['c1'] = 8.5;
        $coT['grades']['LYE']['c5'] = 8.0;
        $coT['grades']['LEN']['c3'] = 8.5;
        $coT['grades']['ECO']['c2'] = 8.0;
    }

    if ($simOrd >= 3) {
        // Fase II completada: 7 entregables + Licencia AESA APROBADA + 3 vuelos verificados + contrato F2-C01 cumplido
        foreach (['flightDiary_f2', 'lenAd', 'goniometerEvidence', 'mathReportDist', 'mathReportTwoPoints', 'mathReportFinal', 'budgetPostProto'] as $k2) {
            $coT['deliverables'][$k2] = $mkDeliv('1MarsketSeedF2_' . $k2, '10/02/2027, 11:00:00');
        }
        $coT['launchLicense'] = [
            'status' => 'APROBADA',
            'feePaid' => 50,
            'driveUrl' => 'https://docs.google.com/document/d/1MarsketSeedAesaDoc14/edit',
            'submittedAt' => $now - 64800000,
            'resolvedAt' => $now - 61200000,
            'updatedAt' => $now
        ];
        $pushSeedTx('TX-SEED-AESA', 'Tasa Licencia de Lanzamiento AESA (DOC_14)', 'CEO', -50.0, $now - 64800000);
        for ($i = 1; $i <= 3; $i++) {
            $hMm = 12000 + ($i * 1200);
            $coT['flightTests'][] = [
                'id' => 'FT-SEED-F2-' . $i,
                'phase' => 'II',
                'date' => '05/02/2027',
                'timestamp' => $now - (55000000 - ($i * 1000000)),
                'heightMm' => $hMm,
                'heightVerifiedMm' => $hMm,
                'costEurV' => 300.0,
                'costVerifiedEurV' => 300.0,
                'efficiency' => round($hMm / 300.0, 2),
                'naHCO3' => 15,
                'vinegar' => 150,
                'acidConc' => 6,
                'trigH1' => round(($hMm - 100) / 1000.0, 2),
                'trigH2' => round(($hMm + 100) / 1000.0, 2),
                'videoUrl' => 'https://drive.google.com/file/d/1MarsketSeedFlightF2_' . $i . '/view',
                'verified' => true,
                'verifiedAt' => $now - 50000000,
                'updatedAt' => $now
            ];
        }
        $coT['contracts']['II'] = [
            'contractId' => 'F2-C01', 'phase' => 'II', 'company' => 'Hispasat',
            'title' => 'Misión Telecom Apogeo 8 Metros', 'reward' => 150, 'penalty' => 75,
            'status' => 'CUMPLIDO', 'signedAt' => $now - 60000000, 'settledAt' => $now - 45000000, 'updatedAt' => $now
        ];
        $pushSeedTx('TX-SEED-CTR-F2', 'Contrato cumplido Fase II (F2-C01)', 'CEO', 150.0, $now - 45000000);
        $coT['grades']['FYQ']['c4'] = 8.5;
        $coT['grades']['LEN']['c4'] = 8.0;
        $coT['grades']['ECO']['c4'] = 8.5;
        $coT['grades']['MAT'] = ['c1' => 8.5, 'c2' => 8.0, 'c3' => 8.5, 'c4' => 8.5];
    }

    if ($simOrd >= 4) {
        // Fase III completada: 6 entregables + 2 vuelos F3 verificados + contrato F3-C01 cumplido
        foreach (['hoja_taller_fyq', 'flightDiary_f3', 'brandIdentity_apr', 'businessModelDoc', 'lenReportage', 'balanceSheet'] as $k3) {
            $coT['deliverables'][$k3] = $mkDeliv('1MarsketSeedF3_' . $k3, '25/03/2027, 11:00:00');
        }
        $coT['deliverables']['hoja_taller_fyq']['history'] = [
            ['by' => 'TECNICO', 'status' => 'EN_TALLER_OPERARIO', 'driveUrl' => 'https://docs.google.com/document/d/1MarsketSeedF3_hoja_taller_fyq/edit', 'at' => $now - 40000000],
            ['by' => 'OPERACIONES_IA', 'status' => 'SUBMITTED_TO_CEO', 'driveUrl' => 'https://docs.google.com/document/d/1MarsketSeedF3_hoja_taller_fyq/edit', 'at' => $now - 38000000]
        ];
        for ($j = 1; $j <= 2; $j++) {
            $hMm3 = 16800 + ($j * 1100);
            $coT['flightTests'][] = [
                'id' => 'FT-SEED-F3-' . $j,
                'phase' => 'III',
                'date' => '20/03/2027',
                'timestamp' => $now - (32000000 - ($j * 1000000)),
                'heightMm' => $hMm3,
                'heightVerifiedMm' => $hMm3,
                'costEurV' => 300.0,
                'costVerifiedEurV' => 300.0,
                'efficiency' => round($hMm3 / 300.0, 2),
                'naHCO3' => 18,
                'vinegar' => 180,
                'acidConc' => 6,
                'trigH1' => round(($hMm3 - 100) / 1000.0, 2),
                'trigH2' => round(($hMm3 + 100) / 1000.0, 2),
                'videoUrl' => 'https://drive.google.com/file/d/1MarsketSeedFlightF3_' . $j . '/view',
                'verified' => true,
                'verifiedAt' => $now - 30000000,
                'updatedAt' => $now
            ];
        }
        $coT['contracts']['III'] = [
            'contractId' => 'F3-C01', 'phase' => 'III', 'company' => 'Aernnova Aerospace',
            'title' => 'Certificación Aeronáutica Taller Cero Defectos', 'reward' => 150, 'penalty' => 75,
            'status' => 'CUMPLIDO', 'signedAt' => $now - 35000000, 'settledAt' => $now - 25000000, 'updatedAt' => $now
        ];
        $pushSeedTx('TX-SEED-CTR-F3', 'Contrato cumplido Fase III (F3-C01)', 'CEO', 150.0, $now - 25000000);
        $coT['grades']['FYQ']['c_ws'] = 8.5;
        $coT['grades']['FYQ']['c5'] = 8.5;
        $coT['grades']['LYE']['c2'] = 8.5;
        $coT['grades']['LYE']['c3'] = 8.0;
        $coT['grades']['LEN']['c5'] = 8.5;
        $coT['grades']['ECO']['c3'] = 8.5;
    }

    // Recalcular saldo exacto sobre el libro mayor (newest-first para UI, saldo final consistente)
    $running = 2400.0;
    foreach ($coT['ledger'] as &$txRow) {
        $running = round($running + (float)$txRow['delta'], 2);
        $txRow['final'] = $running;
    }
    unset($txRow);
    $coT['ledger'] = array_reverse($coT['ledger']);
    $coT['balance'] = $running;

    return $coT;
}

function finalizeEmptyMapObjectsForJsonServer(array &$co): void {
    $mapFields = ['grades', 'deliverables', 'contracts', 'contractWindowOverrides', 'dividendHistory', 'phaseBalances', 'pressReleases', 'roles', 'achievements', 'medalsSeenByRole'];
    foreach ($mapFields as $mf) {
        if (!isset($co[$mf]) || (is_array($co[$mf]) && empty($co[$mf]))) {
            $co[$mf] = new \stdClass();
        }
    }
    if (isset($co['loginStats']) && is_array($co['loginStats']) && (!isset($co['loginStats']['roles']) || (is_array($co['loginStats']['roles']) && empty($co['loginStats']['roles'])))) {
        $co['loginStats']['roles'] = new \stdClass();
    }
    if (!empty($co['votingMotions']) && is_array($co['votingMotions'])) {
        foreach ($co['votingMotions'] as &$m) {
            if (is_array($m) && (!isset($m['votes']) || (is_array($m['votes']) && empty($m['votes'])))) {
                $m['votes'] = new \stdClass();
            }
        }
        unset($m);
    }
}

function finalizeStateMapsForJsonServer(array &$stateData): void {
    if (isset($stateData['companies']) && is_array($stateData['companies'])) {
        foreach ($stateData['companies'] as &$coRef) {
            if (is_array($coRef)) {
                finalizeEmptyMapObjectsForJsonServer($coRef);
            }
        }
        unset($coRef);
    }
    if (isset($stateData['duels']['scopes']) && is_array($stateData['duels']['scopes'])) {
        foreach (['promo', 'test'] as $scKey) {
            if (!isset($stateData['duels']['scopes'][$scKey]['windows']) || !is_array($stateData['duels']['scopes'][$scKey]['windows'])) {
                continue;
            }
            foreach ($stateData['duels']['scopes'][$scKey]['windows'] as &$wRef) {
                if (!is_array($wRef)) continue;
                if (isset($wRef['results']) && is_array($wRef['results']) && empty($wRef['results'])) {
                    $wRef['results'] = new \stdClass();
                }
                if (isset($wRef['snapshots']) && is_array($wRef['snapshots']) && empty($wRef['snapshots'])) {
                    $wRef['snapshots'] = new \stdClass();
                }
            }
            unset($wRef);
        }
    }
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
    $defs = getBuiltinTestCompaniesMetaServer();
    $allRoles = ['CEO', 'TECNICO', 'FINANZAS', 'MARKETING', 'OPERACIONES_IA', 'AUXILIAR'];
    foreach ($defs as $cid => $meta) {
        if (!isset($state['companies'][$cid]) || !is_array($state['companies'][$cid])) {
            $built = buildSeededTestCompanyPayloadServer($cid, [], (int)round(microtime(true) * 1000));
            finalizeEmptyMapObjectsForJsonServer($built);
            $state['companies'][$cid] = $built;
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
        if (($meta['simulatedPhase'] ?? null) !== null && ($co['simulatedPhase'] ?? null) !== $meta['simulatedPhase']) {
            $co['simulatedPhase'] = $meta['simulatedPhase'];
            $changed = true;
        } elseif (($meta['simulatedPhase'] ?? null) === null && isset($co['simulatedPhase'])) {
            unset($co['simulatedPhase']);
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

if (!function_exists('sanitizeStructuredRubricExtrasServer')) {
    function sanitizeStructuredRubricExtrasServer(array $it, callable $safeSlice, float $wPct = 0.0): array {
        $extras = [];
        if (isset($it['section']) && is_string($it['section']) && trim($it['section']) !== '') {
            $extras['section'] = $safeSlice(trim($it['section']), 120);
        }
        $isPoints = isset($it['inputMode']) && is_string($it['inputMode']) && strtolower(trim($it['inputMode'])) === 'points';
        if ($isPoints) {
            $extras['inputMode'] = 'points';
        }
        $syncedMax = 0.0;
        if ($isPoints && $wPct > 0.0) {
            $syncedMax = round($wPct / 10.0, 2);
            $extras['maxPoints'] = $syncedMax;
        } elseif (isset($it['maxPoints']) && is_numeric($it['maxPoints'])) {
            $mpFloat = (float)$it['maxPoints'];
            if (is_finite($mpFloat)) {
                $mp = round(max(0.0, min(10.0, $mpFloat)), 2);
                if ($mp > 0.0) {
                    $syncedMax = $mp;
                    $extras['maxPoints'] = $mp;
                }
            }
        }
        if (isset($it['description']) && is_string($it['description']) && trim($it['description']) !== '') {
            $extras['description'] = $safeSlice(trim($it['description']), 500);
        }
        $capPts = $syncedMax > 0.0 ? $syncedMax : 10.0;
        if (isset($it['quickPoints']) && is_array($it['quickPoints'])) {
            $qp = [];
            foreach (array_slice($it['quickPoints'], 0, 10) as $p) {
                if (is_numeric($p)) {
                    $pf = (float)$p;
                    if (is_finite($pf)) $qp[] = round(max(0.0, min($capPts, $pf)), 2);
                }
            }
            if (!empty($qp)) $extras['quickPoints'] = $qp;
        }
        if (isset($it['customLevels']) && is_array($it['customLevels'])) {
            $cl = [];
            foreach (array_slice($it['customLevels'], 0, 6) as $lvl) {
                if (!is_array($lvl)) continue;
                $rawK = is_string($lvl['key'] ?? null) ? $lvl['key'] : '';
                $k = substr(preg_replace('/[^a-zA-Z0-9_-]/', '', $rawK), 0, 16);
                $lbl = is_string($lvl['label'] ?? null) ? $safeSlice(trim($lvl['label']), 40) : '';
                if ($k === '' || $lbl === '') continue;
                $ptsRaw = (isset($lvl['pts']) && is_numeric($lvl['pts'])) ? (float)$lvl['pts'] : 0.0;
                $ptsVal = is_finite($ptsRaw) ? round(max(0.0, min($capPts, $ptsRaw)), 2) : 0.0;
                $descStr = is_string($lvl['desc'] ?? null) ? $safeSlice(trim($lvl['desc']), 400) : '';
                $cl[] = [
                    'key' => $k,
                    'label' => $lbl,
                    'pts' => $ptsVal,
                    'desc' => $descStr,
                ];
            }
            if (!empty($cl)) $extras['customLevels'] = $cl;
        }
        return $extras;
    }
}

if (!function_exists('sanitizeStructuredRubricScaleServer')) {
    function sanitizeStructuredRubricScaleServer($rawScale, callable $safeSlice): ?array {
        if (!is_array($rawScale)) return null;
        $out = [];
        foreach (array_slice($rawScale, 0, 6) as $band) {
            if (!is_array($band)) continue;
            $lbl = is_string($band['label'] ?? null) ? $safeSlice(trim($band['label']), 40) : '';
            $txt = is_string($band['text'] ?? null) ? $safeSlice(trim($band['text']), 180) : '';
            if ($lbl === '' && $txt === '') continue;
            $minRaw = (isset($band['min']) && is_numeric($band['min'])) ? (float)$band['min'] : 0.0;
            $maxRaw = (isset($band['max']) && is_numeric($band['max'])) ? (float)$band['max'] : 10.0;
            $minVal = is_finite($minRaw) ? round(max(0.0, min(10.0, $minRaw)), 2) : 0.0;
            $maxVal = is_finite($maxRaw) ? round(max(0.0, min(10.0, $maxRaw)), 2) : 10.0;
            if ($minVal > $maxVal) {
                $tmp = $minVal;
                $minVal = $maxVal;
                $maxVal = $tmp;
            }
            $out[] = [
                'min' => $minVal,
                'max' => $maxVal,
                'label' => $lbl,
                'text' => $txt,
            ];
        }
        return !empty($out) ? $out : null;
    }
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
        $rawItems = is_array($body['items'] ?? null) ? $body['items'] : [];
        if (empty($rawItems)) {
            http_response_code(400);
            echo json_encode(['error' => 'EMPTY_ITEMS', 'message' => 'La rúbrica debe incluir al menos un criterio.'], JSON_UNESCAPED_UNICODE);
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
            $cleanItems[] = array_merge([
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
            ], sanitizeStructuredRubricExtrasServer($it, $safeSlice, $wPct));
        }
        if (abs($baseSum - 100.0) > 0.05) {
            http_response_code(400);
            echo json_encode(['error' => 'INVALID_WEIGHT_SUM', 'message' => 'Los criterios base suman ' . round($baseSum, 1) . '%. Deben sumar 100%.'], JSON_UNESCAPED_UNICODE);
            exit;
        }

        beginImmediateTx($pdo);
        $stmt = $pdo->query("SELECT data FROM state WHERE id = 'current'");
        $row = $stmt->fetch();
        $stmt->closeCursor();
        $currentState = $row ? json_decode($row['data'], true) : [];
        if (!is_array($currentState)) $currentState = [];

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
        $cleanScale = sanitizeStructuredRubricScaleServer($body['globalScale'] ?? null, $safeSlice);
        if ($cleanScale !== null) {
            $savedRubric['globalScale'] = $cleanScale;
        }
        $currentState['config']['structuredRubrics'][$rKey] = $savedRubric;
        $currentState['config']['updatedAt'] = $nowMs;
        $currentState['sharedUpdatedAt'] = $nowMs;
        $currentState['version'] = ((int)($currentState['version'] ?? 0)) + 1;
        $currentState['lastUpdated'] = $nowMs;

        $jsonString = json_encode($currentState, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
        $saveStmt = $pdo->prepare("UPDATE state SET data = :data, updated_at = CURRENT_TIMESTAMP WHERE id = 'current'");
        $saveStmt->execute([':data' => $jsonString]);
        if ($saveStmt->rowCount() === 0) {
            $pdo->prepare("INSERT OR REPLACE INTO state (id, data, updated_at) VALUES ('current', :data, CURRENT_TIMESTAMP)")
                ->execute([':data' => $jsonString]);
        }
        syncStateMeta($pdo, $currentState);
        commitTx($pdo);

        header('Cache-Control: private, no-cache');
        header('Vary: X-Marsket-Auth');
        echo json_encode([
            'success' => true,
            'ok' => true,
            'key' => $rKey,
            'rubric' => $savedRubric,
            'version' => $currentState['version'],
            'configUpdatedAt' => $nowMs,
            'sharedUpdatedAt' => $nowMs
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
        $actorRoleOrb = strtoupper(trim((string)($auth['role'] ?? '')));
        $isLenOrbDraftOnly = empty($auth['isCoordinator']) && $actorRoleOrb === 'LEN';
        if (empty($auth['authorized']) || (empty($auth['isCoordinator']) && !$isLenOrbDraftOnly)) {
            http_response_code(403);
            echo json_encode(['error' => 'FORBIDDEN', 'message' => 'Solo Coordinación o Lengua (borradores) pueden guardar en Órbita.'], JSON_UNESCAPED_UNICODE);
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
        $stmt->closeCursor();
        $currentState = $row ? json_decode($row['data'], true) : [];
        if (!is_array($currentState)) $currentState = [];

        $hasAtomicOp = isset($body['upsertNewsItem'])
            || isset($body['upsertNewsItems'])
            || isset($body['deleteNewsId'])
            || isset($body['upsertPrintEdition'])
            || isset($body['upsertPrintEditions'])
            || isset($body['deletePrintEditionId'])
            || isset($body['upsertPrintAd'])
            || isset($body['upsertPrintAds'])
            || isset($body['deletePrintAdId'])
            || isset($body['setRealCompanyLogo']);

        $expectedOrbitaUpd = (int)($body['expectedOrbitaUpdatedAt'] ?? 0);
        $serverOrbitaUpd = (int)($currentState['config']['orbita']['updatedAt'] ?? 0);
        if (!$hasAtomicOp && $expectedOrbitaUpd > 0 && $serverOrbitaUpd > $expectedOrbitaUpd) {
            rollbackQuietly($pdo);
            http_response_code(409);
            echo json_encode(['error' => 'ORBITA_CONFLICT', 'message' => 'Órbita fue actualizada desde otro dispositivo. Recarga antes de guardar.', 'orbitaUpdatedAt' => $serverOrbitaUpd], JSON_UNESCAPED_UNICODE);
            exit;
        }

        $nowMs = (int)round(microtime(true) * 1000);

        if ($isLenOrbDraftOnly) {
            // Modo borrador seguro para LEN: no borra noticias publicadas ni modifica configuración/ediciones impresas
            $existingNews = is_array($currentState['news'] ?? null) ? $currentState['news'] : [];
            $existingById = [];
            foreach ($existingNews as $en) {
                if (is_array($en) && !empty($en['id'])) {
                    $existingById[(string)$en['id']] = $en;
                }
            }
            $delNewsSet = array_flip(is_array($currentState['deletedNewsIds'] ?? null) ? $currentState['deletedNewsIds'] : []);
            $incNews = [];
            if (isset($body['upsertNewsItem']) && is_array($body['upsertNewsItem'])) {
                $incNews[] = $body['upsertNewsItem'];
            }
            if (isset($body['upsertNewsItems']) && is_array($body['upsertNewsItems'])) {
                foreach ($body['upsertNewsItems'] as $uiIt) {
                    if (is_array($uiIt)) $incNews[] = $uiIt;
                }
            }
            if (isset($body['news']) && is_array($body['news'])) {
                foreach ($body['news'] as $nIt) {
                    if (is_array($nIt)) $incNews[] = $nIt;
                }
            }
            $sanitizeOrbNewsSourceUrl = function (array &$item) use ($pdo): void {
                $rawSrc = (string)($item['sourceUrl'] ?? '');
                $cleanSrc = trim((string)preg_replace('/[\x00-\x20\x7F\x{00AD}\x{200B}-\x{200F}\x{2028}-\x{202F}\x{2060}-\x{206F}\x{FEFF}]+/u', '', $rawSrc));
                if ($cleanSrc !== '' && preg_match('#^https?://[^\s<>"\']+$#i', $cleanSrc) !== 1) {
                    rollbackQuietly($pdo);
                    http_response_code(400);
                    echo json_encode(['error' => 'INVALID_SOURCE_URL', 'message' => 'La URL de fuente original debe comenzar por https:// o http://.'], JSON_UNESCAPED_UNICODE);
                    exit;
                }
                $item['sourceUrl'] = $cleanSrc;
            };
            $addedOrUpdatedDrafts = [];
            foreach ($incNews as $it) {
                if (!is_array($it) || empty($it['id'])) continue;
                $nid = (string)$it['id'];
                if (!isValidEntityIdServer($nid)) {
                    rollbackQuietly($pdo);
                    http_response_code(400);
                    echo json_encode(['error' => 'INVALID_ARTICLE_ID', 'message' => 'Identificador de artículo no válido.'], JSON_UNESCAPED_UNICODE);
                    exit;
                }
                $sanitizeOrbNewsSourceUrl($it);
                if (isset($delNewsSet[$nid])) continue;
                $prev = $existingById[$nid] ?? null;
                if ($prev && strtoupper((string)($prev['status'] ?? 'PUBLISHED')) !== 'DRAFT') {
                    // LEN no puede alterar noticias ya publicadas o sin estado borrador explícito
                    continue;
                }
                if ($prev && strtoupper((string)($prev['authorRole'] ?? '')) !== 'LEN') {
                    // LEN no puede sobrescribir borradores creados por otros roles/coordinación
                    continue;
                }
                if (strtoupper((string)($it['status'] ?? 'DRAFT')) !== 'DRAFT') {
                    // Forzar estado DRAFT para envíos de LEN
                    $it['status'] = 'DRAFT';
                }
                $it['section'] = 'marsket';
                $it['authorRole'] = 'LEN';
                $addedOrUpdatedDrafts[$nid] = $it;
            }
            $mergedNews = [];
            foreach ($addedOrUpdatedDrafts as $nid => $draftIt) {
                if (!isset($existingById[$nid])) {
                    $mergedNews[] = $draftIt;
                }
            }
            foreach ($existingNews as $en) {
                if (!is_array($en) || empty($en['id'])) continue;
                $nid = (string)$en['id'];
                $mergedNews[] = $addedOrUpdatedDrafts[$nid] ?? $en;
            }
            $currentState['news'] = $mergedNews;
            unset($currentState['officialNews']);
        } else {
            $delNewsId = trim((string)($body['deleteNewsId'] ?? ''));
            if ($delNewsId !== '' || (isset($body['deletedNewsIds']) && is_array($body['deletedNewsIds']))) {
                $currTomb = is_array($currentState['deletedNewsIds'] ?? null) ? $currentState['deletedNewsIds'] : [];
                $incTomb = is_array($body['deletedNewsIds'] ?? null) ? $body['deletedNewsIds'] : [];
                if ($delNewsId !== '') $incTomb[] = $delNewsId;
                $mergedTomb = array_values(array_unique(array_map('strval', array_merge($currTomb, $incTomb))));
                $currentState['deletedNewsIds'] = $mergedTomb;
                $currentState['deletedOfficialNewsIds'] = $mergedTomb;
            }
            $incNews = [];
            if (isset($body['upsertNewsItem']) && is_array($body['upsertNewsItem'])) {
                $incNews[] = $body['upsertNewsItem'];
            }
            if (isset($body['upsertNewsItems']) && is_array($body['upsertNewsItems'])) {
                foreach ($body['upsertNewsItems'] as $uiIt) {
                    if (is_array($uiIt)) $incNews[] = $uiIt;
                }
            }
            if (isset($body['news']) && is_array($body['news'])) {
                foreach ($body['news'] as $nIt) {
                    if (is_array($nIt)) $incNews[] = $nIt;
                }
            }
            if (!empty($incNews) || $delNewsId !== '' || isset($body['deletedNewsIds'])) {
                foreach ($incNews as &$orbNIt) {
                    if (!is_array($orbNIt) || empty($orbNIt['id']) || !isValidEntityIdServer((string)$orbNIt['id'])) {
                        rollbackQuietly($pdo);
                        http_response_code(400);
                        echo json_encode(['error' => 'INVALID_ARTICLE_ID', 'message' => 'Identificador de artículo no válido.'], JSON_UNESCAPED_UNICODE);
                        exit;
                    }
                    $rawSrcC = (string)($orbNIt['sourceUrl'] ?? '');
                    $cleanSrcC = trim((string)preg_replace('/[\x00-\x20\x7F\x{00AD}\x{200B}-\x{200F}\x{2028}-\x{202F}\x{2060}-\x{206F}\x{FEFF}]+/u', '', $rawSrcC));
                    if ($cleanSrcC !== '' && preg_match('#^https?://[^\s<>"\']+$#i', $cleanSrcC) !== 1) {
                        rollbackQuietly($pdo);
                        http_response_code(400);
                        echo json_encode(['error' => 'INVALID_SOURCE_URL', 'message' => 'La URL de fuente original debe comenzar por https:// o http://.'], JSON_UNESCAPED_UNICODE);
                        exit;
                    }
                    $orbNIt['sourceUrl'] = $cleanSrcC;
                }
                unset($orbNIt);
                $delNewsSet = array_flip(is_array($currentState['deletedNewsIds'] ?? null) ? $currentState['deletedNewsIds'] : []);
                $existingNews = is_array($currentState['news'] ?? null) ? $currentState['news'] : [];
                $currentState['news'] = mergeOrbitaCollectionLWWServer($existingNews, $incNews, $delNewsSet);
                unset($currentState['officialNews']);
            }
            if (isset($body['orbitaConfig']) && is_array($body['orbitaConfig'])) {
                if (!isset($currentState['config']) || !is_array($currentState['config'])) $currentState['config'] = [];
                $prevOrbCfg = (isset($currentState['config']['orbita']) && is_array($currentState['config']['orbita'])) ? $currentState['config']['orbita'] : [];
                $mergedOrbCfg = array_merge($prevOrbCfg, $body['orbitaConfig']);
                if (isset($prevOrbCfg['currentEditionNumber']) || isset($body['orbitaConfig']['currentEditionNumber'])) {
                    $mergedOrbCfg['currentEditionNumber'] = max(
                        (int)($prevOrbCfg['currentEditionNumber'] ?? 0),
                        (int)($body['orbitaConfig']['currentEditionNumber'] ?? 0)
                    );
                }
                $currentState['config']['orbita'] = $mergedOrbCfg;
            }
            $delPrintId = trim((string)($body['deletePrintEditionId'] ?? ''));
            if ($delPrintId !== '' || (isset($body['deletedPrintEditionIds']) && is_array($body['deletedPrintEditionIds']))) {
                $currPt = is_array($currentState['deletedPrintEditionIds'] ?? null) ? $currentState['deletedPrintEditionIds'] : [];
                $incPt = is_array($body['deletedPrintEditionIds'] ?? null) ? $body['deletedPrintEditionIds'] : [];
                if ($delPrintId !== '') $incPt[] = $delPrintId;
                $currentState['deletedPrintEditionIds'] = array_values(array_unique(array_map('strval', array_merge($currPt, $incPt))));
            }
            $incEditions = [];
            if (isset($body['upsertPrintEdition']) && is_array($body['upsertPrintEdition'])) {
                $incEditions[] = $body['upsertPrintEdition'];
            }
            if (isset($body['upsertPrintEditions']) && is_array($body['upsertPrintEditions'])) {
                foreach ($body['upsertPrintEditions'] as $pe) {
                    if (is_array($pe)) $incEditions[] = $pe;
                }
            }
            if (isset($body['printEditions']) && is_array($body['printEditions'])) {
                foreach ($body['printEditions'] as $pe) {
                    if (is_array($pe)) $incEditions[] = $pe;
                }
            }
            if (!empty($incEditions) || $delPrintId !== '' || isset($body['deletedPrintEditionIds'])) {
                foreach ($incEditions as $peChk) {
                    if (is_array($peChk) && !empty($peChk['id']) && !isValidEntityIdServer((string)$peChk['id'])) {
                        rollbackQuietly($pdo);
                        http_response_code(400);
                        echo json_encode(['error' => 'INVALID_EDITION_ID', 'message' => 'Identificador de edición impresa no válido.'], JSON_UNESCAPED_UNICODE);
                        exit;
                    }
                }
                $delPrintSet = array_flip(is_array($currentState['deletedPrintEditionIds'] ?? null) ? $currentState['deletedPrintEditionIds'] : []);
                $existingEditions = is_array($currentState['printEditions'] ?? null) ? $currentState['printEditions'] : [];
                $currentState['printEditions'] = mergeOrbitaCollectionLWWServer($existingEditions, $incEditions, $delPrintSet);
            }
            $delAdId = trim((string)($body['deletePrintAdId'] ?? ''));
            if ($delAdId !== '' || (isset($body['deletedPrintAdIds']) && is_array($body['deletedPrintAdIds']))) {
                $currAdTomb = is_array($currentState['deletedPrintAdIds'] ?? null) ? $currentState['deletedPrintAdIds'] : [];
                $incAdTomb = is_array($body['deletedPrintAdIds'] ?? null) ? $body['deletedPrintAdIds'] : [];
                if ($delAdId !== '') $incAdTomb[] = $delAdId;
                $mergedAdTomb = array_values(array_unique(array_map('strval', array_merge($currAdTomb, $incAdTomb))));
                $currentState['deletedPrintAdIds'] = $mergedAdTomb;
            }
            $incAds = [];
            if (isset($body['upsertPrintAd']) && is_array($body['upsertPrintAd'])) {
                $incAds[] = $body['upsertPrintAd'];
            }
            if (isset($body['upsertPrintAds']) && is_array($body['upsertPrintAds'])) {
                foreach ($body['upsertPrintAds'] as $pa) {
                    if (is_array($pa)) $incAds[] = $pa;
                }
            }
            if (isset($body['printAdLibrary']) && is_array($body['printAdLibrary'])) {
                foreach ($body['printAdLibrary'] as $pa) {
                    if (is_array($pa)) $incAds[] = $pa;
                }
            }
            if (!empty($incAds) || $delAdId !== '' || isset($body['deletedPrintAdIds'])) {
                foreach ($incAds as $paChk) {
                    if (is_array($paChk) && !empty($paChk['id']) && !isValidEntityIdServer((string)$paChk['id'])) {
                        rollbackQuietly($pdo);
                        http_response_code(400);
                        echo json_encode(['error' => 'INVALID_AD_ID', 'message' => 'Identificador de anuncio no válido.'], JSON_UNESCAPED_UNICODE);
                        exit;
                    }
                }
                $delAdSet = array_flip(is_array($currentState['deletedPrintAdIds'] ?? null) ? $currentState['deletedPrintAdIds'] : []);
                $existingAds = is_array($currentState['printAdLibrary'] ?? null) ? $currentState['printAdLibrary'] : [];
                $currentState['printAdLibrary'] = mergeOrbitaCollectionLWWServer($existingAds, $incAds, $delAdSet);
            }
            $savedRealLogoPresetId = null;
            $savedRealLogoUrl = null;
            if (isset($body['setRealCompanyLogo']) && is_array($body['setRealCompanyLogo'])) {
                $presetId = trim((string)($body['setRealCompanyLogo']['presetId'] ?? ''));
                if ($presetId !== '' && strlen($presetId) <= 80) {
                    $logoVal = trim((string)($body['setRealCompanyLogo']['url'] ?? ''));
                    if ($logoVal !== '') {
                        if (stripos($logoVal, 'data:image/') === 0) {
                            $extRealLogo = saveDataUrlToMediaFile($logoVal, 0);
                            if ($extRealLogo) $logoVal = $extRealLogo;
                        }
                        $isValidRealMedia = (bool)preg_match('#^/api/media/[a-f0-9]{16,40}\.(webp|jpg|jpeg|png|gif)$#i', $logoVal);
                        $isValidRealHttps = (bool)preg_match('/^https:\/\/\S+$/i', $logoVal);
                        if (strlen($logoVal) > 500 || (!$isValidRealMedia && !$isValidRealHttps)) {
                            rollbackQuietly($pdo);
                            http_response_code(400);
                            echo json_encode(['error' => 'INVALID_LOGO_URL', 'message' => 'URL de logotipo inválida.'], JSON_UNESCAPED_UNICODE);
                            exit;
                        }
                    }
                    if (!isset($currentState['realCompanyLogos']) || !is_array($currentState['realCompanyLogos'])) {
                        $currentState['realCompanyLogos'] = [];
                    }
                    $currentState['realCompanyLogos'][$presetId] = $logoVal;
                    $currentState['realCompanyLogosUpdatedAt'] = $nowMs;
                    $savedRealLogoPresetId = $presetId;
                    $savedRealLogoUrl = $logoVal;
                }
            }
        }

        if (!isset($currentState['config']) || !is_array($currentState['config'])) $currentState['config'] = [];
        if (!isset($currentState['config']['orbita']) || !is_array($currentState['config']['orbita'])) $currentState['config']['orbita'] = [];
        $currentState['config']['orbita']['updatedAt'] = $nowMs;
        $currentState['version'] = ((int)($currentState['version'] ?? 0)) + 1;
        $currentState['lastUpdated'] = $nowMs;
        $currentState['sharedUpdatedAt'] = $nowMs;
        externalizeBase64ImagesInState($currentState);
        stripDangerousUrlsRecursive($currentState);

        $orbitaLinkedCids = [];
        $orbitaMutatedCids = [];
        if (!$isLenOrbDraftOnly && isset($currentState['news']) && is_array($currentState['news'])) {
            $reconciledOrbitaCids = [];
            $csLoadOrbStmt = $pdo->prepare("SELECT data FROM company_state WHERE company_id = :cid");
            $ensureOrbitaCompanyReconciled = function (string $targetCid) use ($csLoadOrbStmt, &$currentState, &$reconciledOrbitaCids): void {
                if ($targetCid === '' || isset($reconciledOrbitaCids[$targetCid])) return;
                $reconciledOrbitaCids[$targetCid] = true;
                $csLoadOrbStmt->execute([':cid' => $targetCid]);
                $csRowOrb = $csLoadOrbStmt->fetch();
                $csLoadOrbStmt->closeCursor();
                if ($csRowOrb && !empty($csRowOrb['data'])) {
                    $csDecOrb = json_decode((string)$csRowOrb['data'], true);
                    if (is_array($csDecOrb)) {
                        $baseStateCo = (isset($currentState['companies'][$targetCid]) && is_array($currentState['companies'][$targetCid]))
                            ? $currentState['companies'][$targetCid]
                            : [];
                        $currentState['companies'][$targetCid] = reconcileCompanyFromStateToCompanyState($csDecOrb, $baseStateCo);
                    }
                }
            };
            foreach ($currentState['news'] as $nItem) {
                if (!is_array($nItem) || strtoupper((string)($nItem['status'] ?? '')) !== 'PUBLISHED') continue;
                $nCid = trim((string)($nItem['coId'] ?? ''));
                if ($nCid !== '' && isset($currentState['companies'][$nCid]) && is_array($currentState['companies'][$nCid])) {
                    $ensureOrbitaCompanyReconciled($nCid);
                    $mCampId = trim((string)($nItem['mktCampId'] ?? ''));
                    $mActId = trim((string)($nItem['mktActId'] ?? ''));
                    $artIdStr = (string)($nItem['id'] ?? '');
                    if ($mCampId !== '' && $mActId !== '' && !empty($currentState['companies'][$nCid]['marketingCampaigns']) && is_array($currentState['companies'][$nCid]['marketingCampaigns'])) {
                        foreach ($currentState['companies'][$nCid]['marketingCampaigns'] as &$mcRef) {
                            if ((string)($mcRef['id'] ?? '') === $mCampId && is_array($mcRef['executedActions'] ?? null)) {
                                foreach ($mcRef['executedActions'] as &$exRef) {
                                    if ((string)($exRef['id'] ?? '') === $mActId && (empty($exRef['publishedInOrbita']) || ($exRef['orbitaArticleId'] ?? '') !== $artIdStr)) {
                                        $exRef['publishedInOrbita'] = true;
                                        $exRef['orbitaArticleId'] = $artIdStr;
                                        $exRef['updatedAt'] = $nowMs;
                                        $mcRef['updatedAt'] = $nowMs;
                                        $currentState['companies'][$nCid]['updatedAt'] = $nowMs;
                                        $orbitaMutatedCids[$nCid] = true;
                                    }
                                }
                                unset($exRef);
                            }
                        }
                        unset($mcRef);
                    }
                    $srcType = strtoupper(trim((string)($nItem['sourceType'] ?? '')));
                    $doc15Ph = strtoupper(trim((string)($nItem['doc15Phase'] ?? $nItem['phase'] ?? '')));
                    if ($srcType === 'DOC_15' && in_array($doc15Ph, ['I', 'II', 'III', 'IV'], true)) {
                        $currentState['companies'][$nCid]['pressReleases'] = is_array($currentState['companies'][$nCid]['pressReleases'] ?? null) ? $currentState['companies'][$nCid]['pressReleases'] : [];
                        $prRef = is_array($currentState['companies'][$nCid]['pressReleases'][$doc15Ph] ?? null) ? $currentState['companies'][$nCid]['pressReleases'][$doc15Ph] : [];
                        if (($prRef['status'] ?? '') !== 'PUBLISHED' || ($prRef['orbitaArticleId'] ?? '') !== $artIdStr) {
                            $prRef['status'] = 'PUBLISHED';
                            $prRef['orbitaArticleId'] = $artIdStr;
                            if (empty($prRef['publishedAt'])) $prRef['publishedAt'] = $nowMs;
                            $prRef['updatedAt'] = $nowMs;
                            $currentState['companies'][$nCid]['pressReleases'][$doc15Ph] = $prRef;
                            syncCompanyLenDeliverablesServer($currentState['companies'][$nCid], (string)$nCid);
                            $currentState['companies'][$nCid]['updatedAt'] = $nowMs;
                            $orbitaMutatedCids[$nCid] = true;
                        }
                    }
                    $orbitaLinkedCids[$nCid] = true;
                }
            }
        }
        $evalOrbitaModified = $orbitaMutatedCids;
        foreach (array_keys($orbitaLinkedCids) as $oCid) {
            $evRes = evaluateAchievementsServer($pdo, $currentState, $oCid, 'PUBLISH_ORBITA', []);
            foreach (($evRes['modifiedCompanyIds'] ?? []) as $mCid) {
                $evalOrbitaModified[$mCid] = true;
            }
        }
        if (!empty($evalOrbitaModified) && !empty($currentState['companies'])) {
            $coSyncStmt = $pdo->prepare("INSERT OR REPLACE INTO company_state (company_id, data, version, updated_at) VALUES (:cid, :data, MAX(COALESCE((SELECT version FROM company_state WHERE company_id = :cid), 0) + 1, :ver), :upd)");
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
        $saveStmt = $pdo->prepare("UPDATE state SET data = :data, updated_at = CURRENT_TIMESTAMP WHERE id = 'current'");
        $saveStmt->execute([':data' => $jsonString]);
        if ($saveStmt->rowCount() === 0) {
            $pdo->prepare("INSERT OR REPLACE INTO state (id, data, updated_at) VALUES ('current', :data, CURRENT_TIMESTAMP)")
                ->execute([':data' => $jsonString]);
        }
        syncStateMeta($pdo, $currentState);
        commitTx($pdo);

        header('Cache-Control: private, no-cache');
        header('Vary: X-Marsket-Auth');
        $orbResp = [
            'success' => true,
            'ok' => true,
            'version' => $currentState['version'],
            'sharedUpdatedAt' => $nowMs,
            'orbitaUpdatedAt' => $nowMs,
            'realCompanyLogosUpdatedAt' => (int)($currentState['realCompanyLogosUpdatedAt'] ?? 0)
        ];
        if (!empty($savedRealLogoPresetId)) {
            $orbResp['savedRealLogoPresetId'] = $savedRealLogoPresetId;
            $orbResp['savedRealLogoUrl'] = $savedRealLogoUrl;
        }
        echo json_encode($orbResp, JSON_UNESCAPED_UNICODE);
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
        beginImmediateTx($pdo);
        $stmt = $pdo->query("SELECT data FROM state WHERE id = 'current'");
        $row = $stmt ? $stmt->fetch() : null;
        if ($stmt) $stmt->closeCursor();
        $currentState = $row ? json_decode($row['data'], true) : [];
        if (!is_array($currentState)) $currentState = [];
        if (!isset($currentState['config']) || !is_array($currentState['config'])) $currentState['config'] = [];

        $cleanFlags = normalizeFeatureFlagsServer($body['featureFlags'], is_array($currentState['config']['featureFlags'] ?? null) ? $currentState['config']['featureFlags'] : null);
        $prevMedalsMode = strtolower(trim((string)($currentState['config']['featureFlags']['medals'] ?? 'off')));
        $prevMedalsMinPhase = getMedalsMinPhaseServer($currentState);
        $nowMs = (int)round(microtime(true) * 1000);
        if (array_key_exists('medalsMinPhase', $body)) {
            $rawMinPh = strtoupper(trim((string)($body['medalsMinPhase'] ?? 'II')));
            if (!in_array($rawMinPh, ['I', 'II', 'III', 'IV'], true)) {
                rollbackQuietly($pdo);
                http_response_code(400);
                echo json_encode(['error' => 'INVALID_MEDALS_MIN_PHASE', 'message' => 'Fase de vigencia no válida (I–IV).'], JSON_UNESCAPED_UNICODE);
                exit;
            }
            $currentState['config']['medalsMinPhase'] = $rawMinPh;
            $currentState['config']['medalsMinPhaseUpdatedAt'] = $nowMs;
        } elseif (empty($currentState['config']['medalsMinPhase'])) {
            $currentState['config']['medalsMinPhase'] = 'II';
        }
        $nextMedalsMinPhase = getMedalsMinPhaseServer($currentState);
        $validWelcomeModes = ['always', 'once', 'off'];
        if (array_key_exists('welcomeModalMode', $body)) {
            $rawWelcomeMode = is_string($body['welcomeModalMode'] ?? null) ? strtolower(trim($body['welcomeModalMode'])) : '';
            if (!in_array($rawWelcomeMode, $validWelcomeModes, true)) {
                rollbackQuietly($pdo);
                http_response_code(400);
                echo json_encode(['error' => 'INVALID_WELCOME_MODAL_MODE', 'message' => 'Modo de mensaje de inicio no válido (always, once, off).'], JSON_UNESCAPED_UNICODE);
                exit;
            }
            $currentState['config']['welcomeModalMode'] = $rawWelcomeMode;
            $currentState['config']['welcomeModalModeUpdatedAt'] = $nowMs;
        } else {
            $currWm = strtolower(trim((string)($currentState['config']['welcomeModalMode'] ?? 'always')));
            $currentState['config']['welcomeModalMode'] = in_array($currWm, $validWelcomeModes, true) ? $currWm : 'always';
        }
        $nextWelcomeModalMode = $currentState['config']['welcomeModalMode'];
        $currentState['config']['featureFlags'] = $cleanFlags;
        $currentState['config']['featureFlagsUpdatedAt'] = $nowMs;
        $currentState['config']['updatedAt'] = $nowMs;
        $currentState['sharedUpdatedAt'] = $nowMs;
        $currentState['lastUpdated'] = $nowMs;
        $currentState['version'] = ((int)($currentState['version'] ?? 0)) + 1;

        $recalcRequested = !empty($body['recalculate']);
        $medalsActivatedOrChanged = ($cleanFlags['medals'] !== 'off') && (
            $recalcRequested
            || $prevMedalsMode !== $cleanFlags['medals']
            || $prevMedalsMinPhase !== $nextMedalsMinPhase
        );
        $recalculatedCompanies = 0;
        $unlockedTotal = 0;

        if ($medalsActivatedOrChanged && !empty($currentState['companies']) && is_array($currentState['companies'])) {
            // Reconciliar company_state antes de evaluar para no pisar datos recientes de startups
            try {
                $csStmt = $pdo->query("SELECT company_id, data FROM company_state");
                if ($csStmt) {
                    $dismIds = is_array($currentState['dismissedNotificationIds'] ?? null) ? $currentState['dismissedNotificationIds'] : [];
                    $recHist = is_array($currentState['recordHistory'] ?? null) ? $currentState['recordHistory'] : [];
                    while ($csRow = $csStmt->fetch()) {
                        $csCid = (string)($csRow['company_id'] ?? '');
                        if ($csCid === '' || empty($csRow['data']) || !isset($currentState['companies'][$csCid]) || !is_array($currentState['companies'][$csCid])) continue;
                        $csCo = json_decode($csRow['data'], true);
                        if (is_array($csCo)) {
                            $currentState['companies'][$csCid] = reconcileCompanyFromStateToCompanyState(
                                $currentState['companies'][$csCid],
                                $csCo,
                                $dismIds,
                                $recHist,
                                $csCid,
                                true,
                                $currentState
                            );
                        }
                    }
                    $csStmt->closeCursor();
                }
            } catch (\Throwable $e) {
                error_log('[MARS-KET] feature-flags company_state merge error: ' . $e->getMessage());
            }

            // Orden determinista por primer vuelo verificado para exclusivas EXC_01/EXC_03
            $candidateCids = [];
            foreach ($currentState['companies'] as $cCid => $cCo) {
                if (!is_array($cCo)) continue;
                if (isFeatureEnabledServer('medals', $currentState, $cCo, (string)$cCid)) {
                    $earliestFt = PHP_INT_MAX;
                    foreach (($cCo['flightTests'] ?? []) as $ftRow) {
                        if (!is_array($ftRow) || empty($ftRow['verified'])) continue;
                        $ts = parseMsTimestamp($ftRow['verifiedAt'] ?? $ftRow['timestamp'] ?? 0);
                        if ($ts > 0 && $ts < $earliestFt) $earliestFt = $ts;
                    }
                    $candidateCids[] = ['cid' => (string)$cCid, 'ts' => $earliestFt];
                }
            }
            usort($candidateCids, function ($a, $b) {
                if ($a['ts'] !== $b['ts']) return $a['ts'] <=> $b['ts'];
                return strcmp($a['cid'], $b['cid']);
            });

            $modifiedMedalCids = [];
            foreach ($candidateCids as $cand) {
                $tCid = $cand['cid'];
                $evRes = evaluateAchievementsServer($pdo, $currentState, $tCid, 'RECALCULATE_MEDALS', ['isStudentActor' => false]);
                $recalculatedCompanies++;
                $unlockedTotal += count($evRes['unlocked'] ?? []);
                foreach (($evRes['modifiedCompanyIds'] ?? []) as $mCid) {
                    $modifiedMedalCids[(string)$mCid] = true;
                }
            }

            if (!empty($modifiedMedalCids)) {
                $coSyncStmt = $pdo->prepare("INSERT OR REPLACE INTO company_state (company_id, data, version, updated_at) VALUES (:cid, :data, MAX(COALESCE((SELECT version FROM company_state WHERE company_id = :cid), 0) + 1, :ver), :upd)");
                foreach (array_keys($modifiedMedalCids) as $mCid) {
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
        }

        $jsonString = json_encode($currentState, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
        $updStmt = $pdo->prepare("UPDATE state SET data = :data, updated_at = CURRENT_TIMESTAMP WHERE id = 'current'");
        $updStmt->execute([':data' => $jsonString]);
        if ($updStmt->rowCount() === 0) {
            $pdo->prepare("INSERT OR REPLACE INTO state (id, data, updated_at) VALUES ('current', :data, CURRENT_TIMESTAMP)")
                ->execute([':data' => $jsonString]);
        }
        syncStateMeta($pdo, $currentState);
        commitTx($pdo);

        header('Cache-Control: private, no-cache');
        header('Vary: X-Marsket-Auth');
        echo json_encode([
            'success' => true,
            'ok' => true,
            'featureFlags' => $cleanFlags,
            'medalsMinPhase' => $nextMedalsMinPhase,
            'welcomeModalMode' => $nextWelcomeModalMode,
            'recalculatedCompanies' => $recalculatedCompanies,
            'unlockedTotal' => $unlockedTotal,
            'version' => $currentState['version'],
            'configUpdatedAt' => $nowMs,
            'sharedUpdatedAt' => $nowMs
        ], JSON_UNESCAPED_UNICODE);
        exit;
    }

    // -------------------------------------------------------------------------
    // A0c2. ENDPOINT ATÓMICO: POST /api/suggestions/action (Buzón de Consultas - v2.0.127)
    // -------------------------------------------------------------------------
    if ($endpoint === 'suggestions/action') {
        if ($method === 'OPTIONS') { http_response_code(200); exit; }
        if ($method !== 'POST') {
            http_response_code(405);
            echo json_encode(['error' => 'Method Not Allowed']);
            exit;
        }
        $auth = verifySession($pdo);
        $isCoordSugg = !empty($auth['isCoordinator']);
        $isTeacherSugg = !empty($auth['authorized']);
        $isStudentSugg = !empty($auth['isStudent']) && empty($auth['isVip']);
        if (!$isTeacherSugg && !$isStudentSugg) {
            http_response_code(403);
            echo json_encode(['error' => 'FORBIDDEN', 'message' => 'Sesión no autorizada para operar el buzón.'], JSON_UNESCAPED_UNICODE);
            exit;
        }

        $body = json_decode((string)$rawInput, true);
        if (!is_array($body) || empty($body['action'])) {
            http_response_code(400);
            echo json_encode(['error' => 'INVALID_PAYLOAD', 'message' => 'Falta action en el buzón.'], JSON_UNESCAPED_UNICODE);
            exit;
        }
        $suggAction = strtoupper(trim((string)$body['action']));
        $inner = (isset($body['payload']) && is_array($body['payload'])) ? $body['payload'] : $body;

        beginImmediateTx($pdo);
        $stmt = $pdo->query("SELECT data FROM state WHERE id = 'current'");
        $row = $stmt ? $stmt->fetch() : null;
        if ($stmt) $stmt->closeCursor();
        $currentState = $row ? json_decode($row['data'], true) : [];
        if (!is_array($currentState)) $currentState = [];

        $rawSuggs = is_array($currentState['suggestionsToAlex'] ?? null) ? $currentState['suggestionsToAlex'] : [];
        $currentState['suggestionsToAlex'] = array_values(array_map('normalizeSuggestionItemServer', array_filter($rawSuggs, 'is_array')));
        $rawDelIds = is_array($currentState['deletedSuggestionIds'] ?? null) ? $currentState['deletedSuggestionIds'] : [];
        $currentState['deletedSuggestionIds'] = array_values(array_unique(array_filter(array_map('strval', $rawDelIds), function ($v) { return $v !== ''; })));

        $nowMs = (int)round(microtime(true) * 1000);
        $respPayload = [
            'ok' => true,
            'success' => true,
            'action' => $suggAction
        ];

        switch ($suggAction) {
            case 'SUBMIT_SUGGESTION':
                $cat = strtoupper(trim((string)($inner['category'] ?? 'MEJORA')));
                if (!in_array($cat, ['BUG', 'MEJORA', 'REGLAS'], true)) $cat = 'MEJORA';
                $text = trim((string)($inner['text'] ?? ''));
                $driveUrl = trim((string)($inner['driveUrl'] ?? ''));

                if (!$isTeacherSugg) {
                    $allowedSuggestionTopics = [
                        'TELEMETRIA_SIMULADOR' => 'Incidencia o duda en el cálculo de telemetría y simulador',
                        'NORMATIVA_AEE' => 'Consulta sobre normativa AEE, rúbricas o reglas de competición',
                        'DRIVE_DOCS' => 'Problema al vincular o visualizar enlace de Google Drive / Docs',
                        'UI_ERGONOMIA' => 'Propuesta de mejora en la interfaz o usabilidad de la plataforma',
                        'CONTABILIDAD_LEDGER' => 'Duda sobre Libro Mayor, contabilidad o compras de materiales',
                        'BUG_SISTEMA' => 'Reporte de error técnico o comportamiento inesperado del sistema'
                    ];
                    if (isset($allowedSuggestionTopics[$text])) {
                        $text = $allowedSuggestionTopics[$text];
                    }
                    if ($text === '' || !in_array($text, array_values($allowedSuggestionTopics), true)) {
                        rollbackQuietly($pdo);
                        http_response_code(400);
                        echo json_encode(['error' => 'INVALID_SUGGESTION_TOPIC', 'message' => 'Debes seleccionar un motivo tipificado válido.'], JSON_UNESCAPED_UNICODE);
                        exit;
                    }
                    if ($driveUrl === '' || !isValidDriveUrlServer($driveUrl)) {
                        rollbackQuietly($pdo);
                        http_response_code(400);
                        echo json_encode(['error' => 'INVALID_DRIVE_URL', 'message' => 'Debes adjuntar un enlace válido de Google Drive o Docs.'], JSON_UNESCAPED_UNICODE);
                        exit;
                    }
                } else {
                    if (mb_strlen($text, 'UTF-8') < 5 || mb_strlen($text, 'UTF-8') > 1200) {
                        rollbackQuietly($pdo);
                        http_response_code(400);
                        echo json_encode(['error' => 'INVALID_SUGGESTION_TEXT', 'message' => 'El mensaje docente debe tener entre 5 y 1200 caracteres.'], JSON_UNESCAPED_UNICODE);
                        exit;
                    }
                    if ($driveUrl !== '' && !isValidDriveUrlServer($driveUrl)) {
                        rollbackQuietly($pdo);
                        http_response_code(400);
                        echo json_encode(['error' => 'INVALID_DRIVE_URL', 'message' => 'El enlace de Google Drive no tiene un formato válido.'], JSON_UNESCAPED_UNICODE);
                        exit;
                    }
                }

                if ($isTeacherSugg) {
                    $sCoId = 'DOCENTE';
                    $author = strtoupper(trim((string)($auth['role'] ?? 'DOCENTE'))) . ' (CLAUSTRO DOCENTE)';
                } else {
                    $sCoId = (string)($auth['coId'] ?? '');
                    $coName = (string)($currentState['companies'][$sCoId]['name'] ?? 'STARTUP');
                    $author = strtoupper(trim((string)($auth['role'] ?? 'ALUMNO'))) . ' (' . $coName . ')';
                }

                $newSugg = [
                    'id' => 'SUG-' . $nowMs . '-' . bin2hex(random_bytes(2)),
                    'coId' => $sCoId,
                    'category' => $cat,
                    'status' => 'RECIBIDO',
                    'author' => $author,
                    'text' => $text,
                    'driveUrl' => $driveUrl,
                    'timestamp' => $nowMs,
                    'createdAt' => $nowMs,
                    'updatedAt' => $nowMs,
                    'date' => date('d/m/Y, H:i:s')
                ];
                array_unshift($currentState['suggestionsToAlex'], $newSugg);
                $respPayload['suggestion'] = $newSugg;
                break;

            case 'UPDATE_SUGGESTION_STATUS':
                if (!$isCoordSugg) {
                    rollbackQuietly($pdo);
                    http_response_code(403);
                    echo json_encode(['error' => 'COORD_ONLY', 'message' => 'Solo Coordinación puede cambiar el estado de consultas del buzón.'], JSON_UNESCAPED_UNICODE);
                    exit;
                }
                $suggId = trim((string)($inner['id'] ?? $inner['suggId'] ?? ''));
                $newStatus = strtoupper(trim((string)($inner['status'] ?? '')));
                if ($suggId === '' || !in_array($newStatus, ['RECIBIDO', 'EN_REVISION', 'IMPLEMENTADO'], true)) {
                    rollbackQuietly($pdo);
                    http_response_code(400);
                    echo json_encode(['error' => 'INVALID_SUGGESTION_STATUS', 'message' => 'ID o estado de sugerencia no válido.'], JSON_UNESCAPED_UNICODE);
                    exit;
                }
                $foundSugg = false;
                foreach ($currentState['suggestionsToAlex'] as &$sRef) {
                    if ((string)($sRef['id'] ?? '') === $suggId) {
                        $sRef['status'] = $newStatus;
                        $sRef['updatedAt'] = max($nowMs, (int)($sRef['updatedAt'] ?? 0) + 1);
                        $foundSugg = true;
                        break;
                    }
                }
                unset($sRef);
                if (!$foundSugg) {
                    rollbackQuietly($pdo);
                    http_response_code(404);
                    echo json_encode(['error' => 'SUGGESTION_NOT_FOUND', 'message' => 'La consulta ya no existe en el buzón.'], JSON_UNESCAPED_UNICODE);
                    exit;
                }
                break;

            case 'DELETE_SUGGESTION':
                if (!$isCoordSugg) {
                    rollbackQuietly($pdo);
                    http_response_code(403);
                    echo json_encode(['error' => 'COORD_ONLY', 'message' => 'Solo Coordinación puede eliminar consultas del buzón.'], JSON_UNESCAPED_UNICODE);
                    exit;
                }
                $suggId = trim((string)($inner['id'] ?? $inner['suggId'] ?? ''));
                if ($suggId === '') {
                    rollbackQuietly($pdo);
                    http_response_code(400);
                    echo json_encode(['error' => 'MISSING_SUGGESTION_ID']);
                    exit;
                }
                if (!in_array($suggId, $currentState['deletedSuggestionIds'], true)) {
                    $currentState['deletedSuggestionIds'][] = $suggId;
                }
                $currentState['suggestionsToAlex'] = array_values(array_filter($currentState['suggestionsToAlex'], function ($s) use ($suggId) {
                    return (string)($s['id'] ?? '') !== $suggId;
                }));
                break;

            case 'PURGE_SUGGESTIONS':
                if (!$isCoordSugg) {
                    rollbackQuietly($pdo);
                    http_response_code(403);
                    echo json_encode(['error' => 'COORD_ONLY', 'message' => 'Solo Coordinación puede purgar el buzón.'], JSON_UNESCAPED_UNICODE);
                    exit;
                }
                $sevenDaysMs = 7 * 86400 * 1000;
                $kept = [];
                $purgedCount = 0;
                foreach ($currentState['suggestionsToAlex'] as $sg) {
                    $sgStatus = strtoupper(trim((string)($sg['status'] ?? '')));
                    $isResolved = in_array($sgStatus, ['IMPLEMENTADO', 'RESUELTO'], true) || !empty($sg['resolved']);
                    $sgTs = parseSuggestionTimestampMsServer($sg);
                    $isOlder7d = ($sgTs > 0 && ($nowMs - $sgTs) > $sevenDaysMs);
                    if ($isResolved || $isOlder7d) {
                        $sgId = (string)($sg['id'] ?? '');
                        if ($sgId !== '' && !in_array($sgId, $currentState['deletedSuggestionIds'], true)) {
                            $currentState['deletedSuggestionIds'][] = $sgId;
                        }
                        $purgedCount++;
                    } else {
                        $kept[] = $sg;
                    }
                }
                $currentState['suggestionsToAlex'] = $kept;
                $respPayload['purgedCount'] = $purgedCount;
                break;

            default:
                rollbackQuietly($pdo);
                http_response_code(400);
                echo json_encode(['error' => 'UNKNOWN_SUGGESTION_ACTION', 'action' => $suggAction], JSON_UNESCAPED_UNICODE);
                exit;
        }

        stripDangerousUrlsRecursive($currentState['suggestionsToAlex']);
        $suggModifiedCids = [];
        if ($suggAction === 'SUBMIT_SUGGESTION' && !$isTeacherSugg && !empty($sCoId) && isset($currentState['companies'][$sCoId]) && is_array($currentState['companies'][$sCoId])) {
            try {
                $csSuggStmt = $pdo->prepare("SELECT data FROM company_state WHERE company_id = :cid");
                $csSuggStmt->execute([':cid' => $sCoId]);
                $csSuggRow = $csSuggStmt->fetch();
                $csSuggStmt->closeCursor();
                if ($csSuggRow && !empty($csSuggRow['data'])) {
                    $csSuggCo = json_decode($csSuggRow['data'], true);
                    if (is_array($csSuggCo)) {
                        $currentState['companies'][$sCoId] = reconcileCompanyFromStateToCompanyState(
                            $currentState['companies'][$sCoId],
                            $csSuggCo,
                            is_array($currentState['dismissedNotificationIds'] ?? null) ? $currentState['dismissedNotificationIds'] : [],
                            is_array($currentState['recordHistory'] ?? null) ? $currentState['recordHistory'] : [],
                            $sCoId,
                            false,
                            $currentState
                        );
                    }
                }
                $evSugg = evaluateAchievementsServer($pdo, $currentState, $sCoId, 'SUBMIT_SUGGESTION', ['isStudentActor' => true]);
                if (!empty($evSugg['modifiedCompanyIds'])) {
                    foreach ($evSugg['modifiedCompanyIds'] as $mCidS) {
                        $suggModifiedCids[(string)$mCidS] = true;
                    }
                }
            } catch (\Throwable $e) {
                error_log('[MARS-KET] suggestions medal eval error: ' . $e->getMessage());
            }
        }
        $currentState['lastUpdated'] = $nowMs;
        $currentState['sharedUpdatedAt'] = $nowMs;
        $currentState['version'] = ((int)($currentState['version'] ?? 0)) + 1;

        if (!empty($suggModifiedCids)) {
            $csSuggUpd = $pdo->prepare("INSERT OR REPLACE INTO company_state (company_id, data, version, updated_at) VALUES (:cid, :data, MAX(COALESCE((SELECT version FROM company_state WHERE company_id = :cid), 0) + 1, :ver), :upd)");
            foreach (array_keys($suggModifiedCids) as $mCidS) {
                if (isset($currentState['companies'][$mCidS]) && is_array($currentState['companies'][$mCidS])) {
                    $currentState['companies'][$mCidS]['updatedAt'] = $nowMs;
                    $csSuggUpd->execute([
                        ':cid' => $mCidS,
                        ':data' => json_encode($currentState['companies'][$mCidS], JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES),
                        ':ver' => (int)$currentState['version'],
                        ':upd' => $nowMs
                    ]);
                }
            }
        }

        $jsonString = json_encode($currentState, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
        $updStmt = $pdo->prepare("UPDATE state SET data = :data, updated_at = CURRENT_TIMESTAMP WHERE id = 'current'");
        $updStmt->execute([':data' => $jsonString]);
        if ($updStmt->rowCount() === 0) {
            $pdo->prepare("INSERT OR REPLACE INTO state (id, data, updated_at) VALUES ('current', :data, CURRENT_TIMESTAMP)")
                ->execute([':data' => $jsonString]);
        }
        syncStateMeta($pdo, $currentState);
        commitTx($pdo);

        $respPayload['version'] = $currentState['version'];
        $respPayload['sharedUpdatedAt'] = $nowMs;
        if ($isCoordSugg && $suggAction !== 'SUBMIT_SUGGESTION') {
            $respPayload['suggestionsToAlex'] = $currentState['suggestionsToAlex'];
            $respPayload['deletedSuggestionIds'] = $currentState['deletedSuggestionIds'];
        }

        header('Cache-Control: private, no-cache');
        header('Vary: X-Marsket-Auth');
        echo json_encode($respPayload, JSON_UNESCAPED_UNICODE);
        exit;
    }

    // -------------------------------------------------------------------------
    // A0c3. ENDPOINT ATÓMICO: POST /api/config/update (Calendario, Ventanas, Pesos - v2.0.128)
    // -------------------------------------------------------------------------
    if ($endpoint === 'config/update') {
        if ($method === 'OPTIONS') { http_response_code(200); exit; }
        if ($method !== 'POST') {
            http_response_code(405);
            echo json_encode(['error' => 'Method Not Allowed']);
            exit;
        }
        $auth = verifySession($pdo);
        $isTeacher = !empty($auth['authorized']);
        $isCoord = !empty($auth['isCoordinator']);
        $actorRole = strtoupper(trim((string)($auth['role'] ?? '')));
        if (!$isTeacher) {
            http_response_code(403);
            echo json_encode(['error' => 'TEACHER_ONLY', 'message' => 'Solo el profesorado puede modificar la configuración docente.'], JSON_UNESCAPED_UNICODE);
            exit;
        }

        $body = json_decode((string)$rawInput, true);
        if (!is_array($body)) {
            http_response_code(400);
            echo json_encode(['error' => 'INVALID_PAYLOAD']);
            exit;
        }
        $patch = (isset($body['patch']) && is_array($body['patch'])) ? $body['patch'] : $body;
        if (empty($patch)) {
            http_response_code(400);
            echo json_encode(['error' => 'EMPTY_CONFIG_PATCH']);
            exit;
        }

        beginImmediateTx($pdo);
        $stmt = $pdo->query("SELECT data FROM state WHERE id = 'current'");
        $row = $stmt ? $stmt->fetch() : null;
        if ($stmt) $stmt->closeCursor();
        $currentState = $row ? json_decode($row['data'], true) : [];
        if (!is_array($currentState)) $currentState = [];
        if (!isset($currentState['config']) || !is_array($currentState['config'])) $currentState['config'] = [];

        $nowMs = (int)round(microtime(true) * 1000);
        $subjMap = getDeliverableSubjectMapServer();

        if (isset($patch['deliverableSchedule']) && is_array($patch['deliverableSchedule'])) {
            $currentState['config']['deliverableSchedule'] = is_array($currentState['config']['deliverableSchedule'] ?? null)
                ? $currentState['config']['deliverableSchedule']
                : [];
            $currentState['config']['deadlines'] = is_array($currentState['config']['deadlines'] ?? null)
                ? $currentState['config']['deadlines']
                : [];

            foreach ($patch['deliverableSchedule'] as $docKey => $entry) {
                if (!is_array($entry)) continue;
                $dk = trim((string)$docKey);
                if ($dk === '') continue;
                if (!$isCoord && $actorRole !== 'DOCENTE') {
                    if (!isset($subjMap[$dk]) || $subjMap[$dk] !== $actorRole) {
                        rollbackQuietly($pdo);
                        http_response_code(403);
                        echo json_encode(['error' => 'SUBJECT_FORBIDDEN', 'message' => "No tienes permisos para editar el entregable {$dk}."], JSON_UNESCAPED_UNICODE);
                        exit;
                    }
                }
                $prev = is_array($currentState['config']['deliverableSchedule'][$dk] ?? null)
                    ? $currentState['config']['deliverableSchedule'][$dk]
                    : [];

                $cleanEntry = [];
                if (array_key_exists('openDate', $entry)) {
                    $od = trim((string)($entry['openDate'] ?? ''));
                    if ($od !== '' && parseMadridDateMsServer($od) <= 0) {
                        rollbackQuietly($pdo);
                        http_response_code(400);
                        echo json_encode(['error' => 'INVALID_DATE', 'message' => "La fecha de apertura de {$dk} no es válida."], JSON_UNESCAPED_UNICODE);
                        exit;
                    }
                    $cleanEntry['openDate'] = $od !== '' ? $od : null;
                }
                if (array_key_exists('deadline', $entry)) {
                    $dl = trim((string)($entry['deadline'] ?? ''));
                    if ($dl !== '' && parseMadridDateMsServer($dl) <= 0) {
                        rollbackQuietly($pdo);
                        http_response_code(400);
                        echo json_encode(['error' => 'INVALID_DATE', 'message' => "La fecha límite de {$dk} no es válida."], JSON_UNESCAPED_UNICODE);
                        exit;
                    }
                    $cleanEntry['deadline'] = $dl !== '' ? $dl : null;
                    if ($dl !== '') {
                        $currentState['config']['deadlines'][$dk] = $dl;
                    } else {
                        unset($currentState['config']['deadlines'][$dk]);
                    }
                }
                if (array_key_exists('guideDocUrl', $entry)) {
                    $gUrl = trim((string)($entry['guideDocUrl'] ?? ''));
                    if ($gUrl !== '' && !isValidTeacherDriveTemplateUrlServer($gUrl)) {
                        rollbackQuietly($pdo);
                        http_response_code(400);
                        echo json_encode(['error' => 'INVALID_DRIVE_URL', 'message' => "La plantilla de {$dk} debe ser una URL válida de Google Drive / Docs."], JSON_UNESCAPED_UNICODE);
                        exit;
                    }
                    $cleanEntry['guideDocUrl'] = $gUrl;
                }
                if (array_key_exists('rubricUrl', $entry)) {
                    $rUrl = trim((string)($entry['rubricUrl'] ?? ''));
                    if ($rUrl !== '' && !isValidTeacherDriveTemplateUrlServer($rUrl)) {
                        rollbackQuietly($pdo);
                        http_response_code(400);
                        echo json_encode(['error' => 'INVALID_DRIVE_URL', 'message' => "La rúbrica de {$dk} debe ser una URL válida de Google Drive / Docs."], JSON_UNESCAPED_UNICODE);
                        exit;
                    }
                    $cleanEntry['rubricUrl'] = $rUrl;
                }
                if (array_key_exists('clearedGuide', $entry)) {
                    $cleanEntry['clearedGuide'] = !empty($entry['clearedGuide']);
                }
                if (array_key_exists('phase', $entry)) {
                    $phIn = strtoupper(trim((string)($entry['phase'] ?? '')));
                    if (in_array($phIn, ['I', 'II', 'III', 'IV'], true)) {
                        if ($isCoord || empty($prev['phase'])) {
                            $cleanEntry['phase'] = $phIn;
                        }
                    }
                }
                $merged = array_merge($prev, $cleanEntry);
                $merged['updatedAt'] = max($nowMs, (int)($prev['updatedAt'] ?? 0) + 1);
                $currentState['config']['deliverableSchedule'][$dk] = $merged;
            }
        }

        if (isset($patch['deadlines']) && is_array($patch['deadlines'])) {
            $currentState['config']['deadlines'] = is_array($currentState['config']['deadlines'] ?? null)
                ? $currentState['config']['deadlines']
                : [];
            $currentState['config']['deliverableSchedule'] = is_array($currentState['config']['deliverableSchedule'] ?? null)
                ? $currentState['config']['deliverableSchedule']
                : [];
            foreach ($patch['deadlines'] as $docKey => $dlVal) {
                $dk = trim((string)$docKey);
                if ($dk === '') continue;
                if (!$isCoord && $actorRole !== 'DOCENTE') {
                    if (!isset($subjMap[$dk]) || $subjMap[$dk] !== $actorRole) {
                        rollbackQuietly($pdo);
                        http_response_code(403);
                        echo json_encode(['error' => 'SUBJECT_FORBIDDEN', 'message' => "No tienes permisos para editar el plazo de {$dk}."], JSON_UNESCAPED_UNICODE);
                        exit;
                    }
                }
                $dlStr = $dlVal === null ? '' : trim((string)$dlVal);
                if ($dlStr !== '' && parseMadridDateMsServer($dlStr) <= 0) {
                    rollbackQuietly($pdo);
                    http_response_code(400);
                    echo json_encode(['error' => 'INVALID_DATE', 'message' => "La fecha límite de {$dk} no es válida."], JSON_UNESCAPED_UNICODE);
                    exit;
                }
                if ($dlStr === '') {
                    unset($currentState['config']['deadlines'][$dk]);
                } else {
                    $currentState['config']['deadlines'][$dk] = $dlStr;
                }
                $prev = is_array($currentState['config']['deliverableSchedule'][$dk] ?? null)
                    ? $currentState['config']['deliverableSchedule'][$dk]
                    : [];
                $prev['deadline'] = $dlStr !== '' ? $dlStr : null;
                $prev['updatedAt'] = max($nowMs, (int)($prev['updatedAt'] ?? 0) + 1);
                $currentState['config']['deliverableSchedule'][$dk] = $prev;
            }
        }

        if (isset($patch['contractWindows']) && is_array($patch['contractWindows'])) {
            if (!$isCoord) {
                rollbackQuietly($pdo);
                http_response_code(403);
                echo json_encode(['error' => 'COORD_ONLY', 'message' => 'Solo Coordinación puede modificar las ventanas de contratos.'], JSON_UNESCAPED_UNICODE);
                exit;
            }
            $currentState['config']['contractWindows'] = is_array($currentState['config']['contractWindows'] ?? null)
                ? $currentState['config']['contractWindows']
                : [];
            foreach ($patch['contractWindows'] as $ph => $win) {
                $phKey = strtoupper(trim((string)$ph));
                if (!in_array($phKey, ['I', 'II', 'III', 'IV'], true) || !is_array($win)) {
                    rollbackQuietly($pdo);
                    http_response_code(400);
                    echo json_encode(['error' => 'INVALID_CONTRACT_WINDOW']);
                    exit;
                }
                $openDate = trim((string)($win['openDate'] ?? ''));
                $closeDate = trim((string)($win['closeDate'] ?? ''));
                $openTs = $openDate !== '' ? strtotime($openDate) : false;
                $closeTs = $closeDate !== '' ? strtotime($closeDate) : false;
                if ($openTs === false || $closeTs === false || $closeTs <= $openTs) {
                    rollbackQuietly($pdo);
                    http_response_code(400);
                    echo json_encode(['error' => 'INVALID_WINDOW_DATES', 'message' => "Fechas no válidas para la ventana de Fase {$phKey}."], JSON_UNESCAPED_UNICODE);
                    exit;
                }
                $prevW = is_array($currentState['config']['contractWindows'][$phKey] ?? null)
                    ? $currentState['config']['contractWindows'][$phKey]
                    : [];
                $currentState['config']['contractWindows'][$phKey] = [
                    'openDate' => $openDate,
                    'closeDate' => $closeDate,
                    'bypassBudget' => ($phKey === 'I' && !empty($win['bypassBudget'])),
                    'updatedAt' => max($nowMs, (int)($prevW['updatedAt'] ?? 0) + 1)
                ];
            }
        }

        if (isset($patch['subjectWeights']) && is_array($patch['subjectWeights'])) {
            if (!$isCoord) {
                rollbackQuietly($pdo);
                http_response_code(403);
                echo json_encode(['error' => 'COORD_ONLY', 'message' => 'Solo Coordinación puede modificar las ponderaciones globales.'], JSON_UNESCAPED_UNICODE);
                exit;
            }
            $reqSubjs = ['FYQ', 'LYE', 'LEN', 'ECO', 'MAT', 'ING'];
            $cleanWeights = [];
            $wSum = 0.0;
            foreach ($reqSubjs as $rs) {
                if (!isset($patch['subjectWeights'][$rs]) || !is_numeric($patch['subjectWeights'][$rs])) {
                    rollbackQuietly($pdo);
                    http_response_code(400);
                    echo json_encode(['error' => 'INVALID_WEIGHTS', 'message' => "Falta ponderación válida para {$rs}."], JSON_UNESCAPED_UNICODE);
                    exit;
                }
                $wv = (float)$patch['subjectWeights'][$rs];
                if (!is_finite($wv) || $wv < 0.0 || $wv > 1.0) {
                    rollbackQuietly($pdo);
                    http_response_code(400);
                    echo json_encode(['error' => 'INVALID_WEIGHTS_RANGE']);
                    exit;
                }
                $cleanWeights[$rs] = round($wv, 4);
                $wSum += $cleanWeights[$rs];
            }
            if ($wSum < 0.995 || $wSum > 1.005) {
                rollbackQuietly($pdo);
                http_response_code(400);
                echo json_encode(['error' => 'INVALID_WEIGHTS_SUM', 'message' => 'Las ponderaciones globales deben sumar exactamente 100%.'], JSON_UNESCAPED_UNICODE);
                exit;
            }
            $currentState['config']['subjectWeights'] = $cleanWeights;
            $currentState['config']['subjectWeightsUpdatedAt'] = $nowMs;
        }

        if (isset($patch['phaseAnnouncement']) && is_array($patch['phaseAnnouncement'])) {
            if (!$isCoord) {
                rollbackQuietly($pdo);
                http_response_code(403);
                echo json_encode(['error' => 'COORD_ONLY', 'message' => 'Solo Coordinación puede configurar el comunicado de fase.'], JSON_UNESCAPED_UNICODE);
                exit;
            }
            $subStrSafe = function (string $s, int $len): string {
                return function_exists('mb_substr') ? mb_substr($s, 0, $len, 'UTF-8') : substr($s, 0, $len);
            };
            $rawAnn = $patch['phaseAnnouncement'];
            $annId = preg_replace('/[^a-zA-Z0-9_-]/', '', (string)($rawAnn['id'] ?? ''));
            if ($annId === '') $annId = 'ANN-' . $nowMs;
            $annId = $subStrSafe($annId, 64);

            $annPhase = strtoupper(trim((string)($rawAnn['phase'] ?? 'II')));
            if (!in_array($annPhase, ['I', 'II', 'III', 'IV', 'V'], true)) $annPhase = 'II';

            $annMode = strtolower(trim((string)($rawAnn['mode'] ?? 'off')));
            if (!in_array($annMode, ['off', 'test', 'all'], true)) $annMode = 'off';

            $annTitle = $subStrSafe(trim((string)($rawAnn['title'] ?? '')), 140);
            $annSubtitle = $subStrSafe(trim((string)($rawAnn['subtitle'] ?? '')), 220);
            $annIntro = $subStrSafe(trim((string)($rawAnn['intro'] ?? '')), 1200);

            $annImg = trim((string)($rawAnn['imageUrl'] ?? ''));
            if ($annImg !== '' && stripos($annImg, 'data:image/') === 0) {
                $extImg = saveDataUrlToMediaFile($annImg, 0);
                $annImg = $extImg ?: '';
            }
            $isAnnMedia = (bool)preg_match('#^/api/media/[a-f0-9]{16,40}\.(webp|jpg|jpeg|png|gif)$#i', $annImg);
            $isAnnHttps = (bool)preg_match('/^https:\/\/\S+$/i', $annImg);
            if ($annImg !== '' && (!$isAnnMedia && !$isAnnHttps)) {
                $annImg = '';
            }
            $annImg = $subStrSafe($annImg, 500);

            $cleanHighlights = [];
            $validReqFeatures = ['', 'medals', 'cards', 'league', 'brent'];
            if (isset($rawAnn['highlights']) && is_array($rawAnn['highlights'])) {
                foreach ($rawAnn['highlights'] as $hItem) {
                    if (!is_array($hItem)) continue;
                    $hTitle = $subStrSafe(trim((string)($hItem['title'] ?? '')), 100);
                    $hText = $subStrSafe(trim((string)($hItem['text'] ?? '')), 320);
                    if ($hTitle === '' && $hText === '') continue;
                    $hIcon = $subStrSafe(trim((string)($hItem['icon'] ?? '🚀')), 8);
                    $hReq = strtolower(trim((string)($hItem['requiresFeature'] ?? '')));
                    if (!in_array($hReq, $validReqFeatures, true)) $hReq = '';
                    $cleanHighlights[] = [
                        'icon' => $hIcon !== '' ? $hIcon : '🚀',
                        'title' => $hTitle,
                        'text' => $hText,
                        'requiresFeature' => $hReq
                    ];
                    if (count($cleanHighlights) >= 8) break;
                }
            }

            $cleanRoleTips = [];
            $rawTips = is_array($rawAnn['roleTips'] ?? null) ? $rawAnn['roleTips'] : [];
            foreach (['CEO', 'TECNICO', 'FINANZAS', 'MARKETING', 'OPERACIONES_IA', 'AUXILIAR'] as $rk) {
                $cleanRoleTips[$rk] = $subStrSafe(trim((string)($rawTips[$rk] ?? '')), 320);
            }

            $currentState['config']['phaseAnnouncement'] = [
                'id' => $annId,
                'phase' => $annPhase,
                'mode' => $annMode,
                'title' => $annTitle,
                'subtitle' => $annSubtitle,
                'intro' => $annIntro,
                'imageUrl' => $annImg,
                'highlights' => $cleanHighlights,
                'roleTips' => $cleanRoleTips,
                'updatedAt' => $nowMs
            ];
        }

        if (array_key_exists('currentPhase', $patch)) {
            if (!$isCoord) {
                rollbackQuietly($pdo);
                http_response_code(403);
                echo json_encode(['error' => 'COORD_ONLY', 'message' => 'Solo Coordinación puede cambiar la fase oficial activa.'], JSON_UNESCAPED_UNICODE);
                exit;
            }
            $prevCurPh = strtoupper(trim((string)($currentState['config']['currentPhase'] ?? '')));
            $rawCurPh = $patch['currentPhase'] === null ? '' : strtoupper(trim((string)$patch['currentPhase']));
            $normNextCurPh = ($rawCurPh === '' || $rawCurPh === 'AUTO') ? '' : $rawCurPh;
            if ($normNextCurPh === '') {
                unset($currentState['config']['currentPhase']);
            } elseif (in_array($normNextCurPh, ['I', 'II', 'III', 'IV', 'V'], true)) {
                $currentState['config']['currentPhase'] = $normNextCurPh;
            } else {
                rollbackQuietly($pdo);
                http_response_code(400);
                echo json_encode(['error' => 'INVALID_PHASE', 'message' => 'Fase no válida (usa I–V o AUTO).'], JSON_UNESCAPED_UNICODE);
                exit;
            }
            if ($prevCurPh !== $normNextCurPh) {
                $currentState['config']['currentPhaseUpdatedAt'] = $nowMs;
            }
        }

        if (array_key_exists('phaseSchedule', $patch)) {
            if (!$isCoord) {
                rollbackQuietly($pdo);
                http_response_code(403);
                echo json_encode(['error' => 'COORD_ONLY', 'message' => 'Solo Coordinación puede modificar el cronograma oficial de fases.'], JSON_UNESCAPED_UNICODE);
                exit;
            }
            if ($patch['phaseSchedule'] === null) {
                unset($currentState['config']['phaseSchedule']);
                $currentState['config']['phaseScheduleUpdatedAt'] = $nowMs;
            } elseif (is_array($patch['phaseSchedule'])) {
                $cleanPhaseSched = [];
                foreach (['I', 'II', 'III', 'IV', 'V'] as $phKey) {
                    $item = $patch['phaseSchedule'][$phKey] ?? null;
                    if (!is_array($item)) continue;
                    $sDate = trim((string)($item['start'] ?? ''));
                    $eDate = trim((string)($item['end'] ?? ''));
                    if (!preg_match('/^\d{4}-\d{2}-\d{2}$/', $sDate) || !preg_match('/^\d{4}-\d{2}-\d{2}$/', $eDate) || $sDate > $eDate) {
                        rollbackQuietly($pdo);
                        http_response_code(400);
                        echo json_encode(['error' => 'INVALID_PHASE_SCHEDULE', 'message' => "Fechas inválidas en Fase $phKey (formato YYYY-MM-DD y inicio <= fin)."], JSON_UNESCAPED_UNICODE);
                        exit;
                    }
                    $cleanPhaseSched[$phKey] = ['start' => $sDate, 'end' => $eDate];
                }
                if (count($cleanPhaseSched) === 0) {
                    unset($currentState['config']['phaseSchedule']);
                } else {
                    $currentState['config']['phaseSchedule'] = $cleanPhaseSched;
                }
                $currentState['config']['phaseScheduleUpdatedAt'] = $nowMs;
            } else {
                rollbackQuietly($pdo);
                http_response_code(400);
                echo json_encode(['error' => 'INVALID_PHASE_SCHEDULE', 'message' => 'Formato de cronograma de fases inválido.'], JSON_UNESCAPED_UNICODE);
                exit;
            }
        }

        if (array_key_exists('medalsMinPhase', $patch)) {
            if (!$isCoord) {
                rollbackQuietly($pdo);
                http_response_code(403);
                echo json_encode(['error' => 'COORD_ONLY', 'message' => 'Solo Coordinación puede cambiar la fase de vigencia de medallas.'], JSON_UNESCAPED_UNICODE);
                exit;
            }
            $rawMinPhCfg = strtoupper(trim((string)($patch['medalsMinPhase'] ?? 'II')));
            if (!in_array($rawMinPhCfg, ['I', 'II', 'III', 'IV'], true)) {
                rollbackQuietly($pdo);
                http_response_code(400);
                echo json_encode(['error' => 'INVALID_MEDALS_MIN_PHASE', 'message' => 'Fase de vigencia no válida (I–IV).'], JSON_UNESCAPED_UNICODE);
                exit;
            }
            $currentState['config']['medalsMinPhase'] = $rawMinPhCfg;
            $currentState['config']['medalsMinPhaseUpdatedAt'] = $nowMs;
        }

        if (array_key_exists('welcomeModalMode', $patch)) {
            if (!$isCoord) {
                rollbackQuietly($pdo);
                http_response_code(403);
                echo json_encode(['error' => 'COORD_ONLY', 'message' => 'Solo Coordinación puede cambiar el modo del mensaje de inicio.'], JSON_UNESCAPED_UNICODE);
                exit;
            }
            $rawWmCfg = is_string($patch['welcomeModalMode'] ?? null) ? strtolower(trim($patch['welcomeModalMode'])) : '';
            if (!in_array($rawWmCfg, ['always', 'once', 'off'], true)) {
                rollbackQuietly($pdo);
                http_response_code(400);
                echo json_encode(['error' => 'INVALID_WELCOME_MODAL_MODE', 'message' => 'Modo de mensaje de inicio no válido (always, once, off).'], JSON_UNESCAPED_UNICODE);
                exit;
            }
            $currentState['config']['welcomeModalMode'] = $rawWmCfg;
            $currentState['config']['welcomeModalModeUpdatedAt'] = $nowMs;
        }

        $currentState['config']['updatedAt'] = $nowMs;
        $currentState['sharedUpdatedAt'] = $nowMs;
        $currentState['lastUpdated'] = $nowMs;
        $currentState['version'] = ((int)($currentState['version'] ?? 0)) + 1;
        stripDangerousUrlsRecursive($currentState['config']);

        $jsonString = json_encode($currentState, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
        $updStmt = $pdo->prepare("UPDATE state SET data = :data, updated_at = CURRENT_TIMESTAMP WHERE id = 'current'");
        $updStmt->execute([':data' => $jsonString]);
        if ($updStmt->rowCount() === 0) {
            $pdo->prepare("INSERT OR REPLACE INTO state (id, data, updated_at) VALUES ('current', :data, CURRENT_TIMESTAMP)")
                ->execute([':data' => $jsonString]);
        }
        syncStateMeta($pdo, $currentState);
        commitTx($pdo);

        $respConfig = $currentState['config'];
        if (isset($respConfig['teachers']) && is_array($respConfig['teachers'])) {
            foreach ($respConfig['teachers'] as $tk => &$tRef) {
                if (is_array($tRef)) unset($tRef['pin']);
            }
            unset($tRef);
        }

        header('Cache-Control: private, no-cache');
        header('Vary: X-Marsket-Auth');
        echo json_encode([
            'ok' => true,
            'success' => true,
            'config' => $respConfig,
            'version' => $currentState['version'],
            'configUpdatedAt' => $nowMs,
            'sharedUpdatedAt' => $nowMs
        ], JSON_UNESCAPED_UNICODE);
        exit;
    }

    // -------------------------------------------------------------------------
    // A0c4. ENDPOINT ATÓMICO: POST /api/contest/save (Concurso Final Fase V - v2.0.128)
    // -------------------------------------------------------------------------
    if ($endpoint === 'contest/save') {
        if ($method === 'OPTIONS') { http_response_code(200); exit; }
        if ($method !== 'POST') {
            http_response_code(405);
            echo json_encode(['error' => 'Method Not Allowed']);
            exit;
        }
        $auth = verifySession($pdo);
        if (empty($auth['authorized']) || empty($auth['isCoordinator'])) {
            http_response_code(403);
            echo json_encode(['error' => 'COORD_ONLY', 'message' => 'Solo Coordinación puede guardar el Concurso Final (Fase V).'], JSON_UNESCAPED_UNICODE);
            exit;
        }
        $body = json_decode((string)$rawInput, true);
        if (!is_array($body) || !is_array($body['finalContest'] ?? null)) {
            http_response_code(400);
            echo json_encode(['error' => 'INVALID_CONTEST_PAYLOAD']);
            exit;
        }

        beginImmediateTx($pdo);
        $stmt = $pdo->query("SELECT data FROM state WHERE id = 'current'");
        $row = $stmt ? $stmt->fetch() : null;
        if ($stmt) $stmt->closeCursor();
        $currentState = $row ? json_decode($row['data'], true) : [];
        if (!is_array($currentState)) $currentState = [];
        if (!isset($currentState['config']) || !is_array($currentState['config'])) $currentState['config'] = [];

        $nowMs = (int)round(microtime(true) * 1000);
        $prevFcUpd = (int)($currentState['finalContest']['updatedAt'] ?? 0);
        $expectedFcUpd = isset($body['expectedUpdatedAt']) && is_numeric($body['expectedUpdatedAt']) ? (int)$body['expectedUpdatedAt'] : null;
        if ($expectedFcUpd !== null && $prevFcUpd > 0 && $expectedFcUpd < $prevFcUpd) {
            rollbackQuietly($pdo);
            http_response_code(409);
            echo json_encode([
                'error' => 'CONTEST_CONFLICT',
                'serverUpdatedAt' => $prevFcUpd,
                'message' => 'Otro coordinador actualizó el Concurso Final antes. Sincronizando cambios recientes...'
            ], JSON_UNESCAPED_UNICODE);
            exit;
        }
        $fc = $body['finalContest'];
        stripDangerousUrlsRecursive($fc);
        foreach ((is_array($currentState['deletedCompanyIds'] ?? null) ? $currentState['deletedCompanyIds'] : []) as $delCid) {
            purgeCompanyFromFinalContest($fc, (string)$delCid);
        }
        $fc['updatedAt'] = max($nowMs, $prevFcUpd + 1);

        $currentState['finalContest'] = $fc;
        $currentState['config']['updatedAt'] = $nowMs;
        $currentState['sharedUpdatedAt'] = $nowMs;
        $currentState['lastUpdated'] = $nowMs;
        $currentState['version'] = ((int)($currentState['version'] ?? 0)) + 1;

        $jsonString = json_encode($currentState, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
        $updStmt = $pdo->prepare("UPDATE state SET data = :data, updated_at = CURRENT_TIMESTAMP WHERE id = 'current'");
        $updStmt->execute([':data' => $jsonString]);
        if ($updStmt->rowCount() === 0) {
            $pdo->prepare("INSERT OR REPLACE INTO state (id, data, updated_at) VALUES ('current', :data, CURRENT_TIMESTAMP)")
                ->execute([':data' => $jsonString]);
        }
        syncStateMeta($pdo, $currentState);
        commitTx($pdo);

        header('Cache-Control: private, no-cache');
        header('Vary: X-Marsket-Auth');
        echo json_encode([
            'ok' => true,
            'success' => true,
            'finalContest' => $fc,
            'version' => $currentState['version'],
            'sharedUpdatedAt' => $nowMs
        ], JSON_UNESCAPED_UNICODE);
        exit;
    }

    // -------------------------------------------------------------------------
    // A0d. ENDPOINT ATÓMICO: POST /api/brent/refresh (Solo Coordinación)
    // -------------------------------------------------------------------------
    if ($endpoint === 'brent/refresh') {
        if ($method === 'OPTIONS') { http_response_code(200); exit; }
        if ($method !== 'POST') {
            http_response_code(405);
            echo json_encode(['error' => 'Method Not Allowed']);
            exit;
        }
        $auth = verifySession($pdo);
        if (empty($auth['authorized']) || empty($auth['isCoordinator'])) {
            http_response_code(403);
            echo json_encode(['error' => 'FORBIDDEN', 'message' => 'Solo Coordinación puede gestionar el Índice Brent.'], JSON_UNESCAPED_UNICODE);
            exit;
        }
        $body = decodeJsonArray($rawInput);
        $bAction = strtolower(trim((string)($body['action'] ?? 'config')));
        $fetchedUsd = null;
        $fetchedPreHistory = [];
        $fetchSource = 'manual';
        $fetchWarning = null;

        // Consulta externa SIEMPRE fuera de transacción SQLite (timeout <= 3s)
        if ($bAction === 'fetch') {
            $liveRes = fetchLiveBrentUsdServer();
            $fetchedUsd = $liveRes['usd'] ?? null;
            $fetchedPreHistory = is_array($liveRes['prePhaseHistory'] ?? null) ? $liveRes['prePhaseHistory'] : [];
            $fetchSource = (string)($liveRes['source'] ?? 'manual');
            $fetchWarning = $liveRes['warning'] ?? null;
        }

        beginImmediateTx($pdo);
        $stmt = $pdo->query("SELECT data FROM state WHERE id = 'current'");
        $row = $stmt ? $stmt->fetch() : null;
        if ($stmt) $stmt->closeCursor();
        $currentState = $row ? json_decode($row['data'], true) : [];
        if (!is_array($currentState)) $currentState = [];
        if (!isset($currentState['config']) || !is_array($currentState['config'])) $currentState['config'] = [];
        $brent = is_array($currentState['config']['brent'] ?? null) ? $currentState['config']['brent'] : [];

        $nowMs = (int)round(microtime(true) * 1000);
        $sessionKey = getBrentSessionKeyServer($nowMs);

        if ($fetchedUsd !== null) {
            $brent['currentUsd'] = $fetchedUsd;
            if (empty($brent['baseUsd']) || (float)$brent['baseUsd'] <= 0) {
                $brent['baseUsd'] = $fetchedUsd;
            }
        }
        if (isset($body['currentUsd']) && is_numeric($body['currentUsd'])) {
            $u = round((float)$body['currentUsd'], 2);
            if ($u >= 10.0 && $u <= 500.0) $brent['currentUsd'] = $u;
        }
        if (isset($body['baseUsd']) && is_numeric($body['baseUsd'])) {
            $bu = round((float)$body['baseUsd'], 2);
            if ($bu >= 10.0 && $bu <= 500.0) $brent['baseUsd'] = $bu;
        }
        if (isset($body['mode'])) {
            $brent['mode'] = ($body['mode'] === 'full') ? 'full' : 'capped15';
        } elseif (empty($brent['mode'])) {
            $brent['mode'] = 'capped15';
        }
        if (array_key_exists('enabled', $body)) {
            $brent['enabled'] = !empty($body['enabled']);
            if ($brent['enabled'] && (empty($brent['baseUsd']) || (float)$brent['baseUsd'] <= 0) && !empty($brent['currentUsd'])) {
                $brent['baseUsd'] = (float)$brent['currentUsd'];
            }
        }

        $brent['sessionKey'] = $sessionKey;
        $brent['updatedAt'] = $nowMs;
        $brent['source'] = $fetchedUsd !== null ? $fetchSource : (string)($brent['source'] ?? 'manual');
        if (!empty($fetchedPreHistory)) {
            $brent['prePhaseHistory'] = $fetchedPreHistory;
        }

        $curU = (float)($brent['currentUsd'] ?? 0);
        if ($curU > 0) {
            $hist = is_array($brent['history'] ?? null) ? $brent['history'] : [];
            $foundIdx = null;
            foreach ($hist as $idx => $hItem) {
                if (is_array($hItem) && (string)($hItem['sessionKey'] ?? '') === $sessionKey) {
                    $foundIdx = $idx;
                    break;
                }
            }
            $entry = [
                'sessionKey' => $sessionKey,
                'usd' => $curU,
                'source' => $brent['source'],
                'updatedAt' => $nowMs
            ];
            if ($foundIdx !== null) $hist[$foundIdx] = $entry;
            else $hist[] = $entry;
            if (count($hist) > 120) {
                $hist = array_slice($hist, -120);
            }
            $brent['history'] = array_values($hist);
        }

        $currentState['config']['brent'] = $brent;
        $currentState['config']['updatedAt'] = $nowMs;
        $currentState['sharedUpdatedAt'] = $nowMs;
        $currentState['lastUpdated'] = $nowMs;
        $currentState['version'] = ((int)($currentState['version'] ?? 0)) + 1;

        $brentJson = json_encode($currentState, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
        $updBrentStmt = $pdo->prepare("UPDATE state SET data = :data, updated_at = CURRENT_TIMESTAMP WHERE id = 'current'");
        $updBrentStmt->execute([':data' => $brentJson]);
        if ($updBrentStmt->rowCount() === 0) {
            $pdo->prepare("INSERT OR REPLACE INTO state (id, data, updated_at) VALUES ('current', :data, CURRENT_TIMESTAMP)")
                ->execute([':data' => $brentJson]);
        }
        syncStateMeta($pdo, $currentState);
        commitTx($pdo);

        echo json_encode([
            'success' => true,
            'ok' => true,
            'brent' => $brent,
            'warning' => $fetchWarning,
            'version' => $currentState['version'],
            'configUpdatedAt' => $nowMs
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

            // Mitigación de Ancho de Banda con ETag y HTTP 304 usando state_meta (0 bytes si versión, config.updatedAt, sharedUpdatedAt y nivel de lector coinciden)
            $metaEtag = readStateMeta($pdo);
            $version = (string)$metaEtag['version'];
            $cu = (string)$metaEtag['configUpdatedAt'];
            $su = (string)$metaEtag['sharedUpdatedAt'];
            $serverETag = 'W/"v-' . $version . '-' . $cu . '-s' . $su . '-' . $readerScope . '"';
            $clientETag = $_SERVER['HTTP_IF_NONE_MATCH'] ?? '';

            if ($clientETag === $serverETag) {
                $shouldBypassForBrent = false;
                try {
                    $bStmt = $pdo->query("
                        SELECT
                            json_extract(data, '$.config.featureFlags.brent') AS bflag,
                            json_extract(data, '$.config.brent.enabled') AS benabled,
                            json_extract(data, '$.config.brent.sessionKey') AS bsk,
                            json_extract(data, '$.config.brent.currentUsd') AS busd,
                            json_extract(data, '$.config.brent.lastAutoAttemptAt') AS blast
                        FROM state WHERE id = 'current'
                    ");
                    $bRow = $bStmt ? $bStmt->fetch() : null;
                    if ($bStmt) $bStmt->closeCursor();
                    if ($bRow) {
                        $bFlagStr = strtolower(trim((string)($bRow['bflag'] ?? 'off')));
                        if (($bFlagStr === 'test' || $bFlagStr === 'all') && !empty($bRow['benabled'])) {
                            $nowBMs = (int)round(microtime(true) * 1000);
                            $curBSk = getBrentSessionKeyServer($nowBMs);
                            $lastBAt = (int)($bRow['blast'] ?? 0);
                            if (((string)($bRow['bsk'] ?? '') !== $curBSk || (float)($bRow['busd'] ?? 0) <= 0)
                                && ($lastBAt <= 0 || ($nowBMs - $lastBAt) >= 900000)) {
                                $shouldBypassForBrent = true;
                            }
                        }
                    }
                } catch (\Throwable $e) {}
                if (!$shouldBypassForBrent) {
                    http_response_code(304);
                    header('ETag: ' . $serverETag);
                    header('Cache-Control: private, no-cache');
                    header('Vary: X-Marsket-Auth');
                    exit;
                }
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
            $row = $stmtClean ? $stmtClean->fetch() : null;
            if ($stmtClean) $stmtClean->closeCursor();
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
                if (maybeAutoRefreshBrentServer($pdo, $decoded)) {
                    $serverETag = 'W/"v-' . (string)($decoded['version'] ?? $version) . '-' . (string)($decoded['config']['updatedAt'] ?? $cu) . '-s' . (string)($decoded['sharedUpdatedAt'] ?? $su) . '-' . $readerScope . '"';
                }
                if (maybeAutoEscalateDeliverablesServer($pdo, $decoded)) {
                    $serverETag = 'W/"v-' . (string)($decoded['version'] ?? $version) . '-' . (string)($decoded['config']['updatedAt'] ?? $cu) . '-s' . (string)($decoded['sharedUpdatedAt'] ?? $su) . '-' . $readerScope . '"';
                }
                $ffRaw = normalizeFeatureFlagsServer($decoded['config']['featureFlags'] ?? []);
                $needCardMetrics = $isCoordReader || ($ffRaw['cards'] !== 'off' || $ffRaw['league'] !== 'off' || $ffRaw['medals'] !== 'off' || $ffRaw['duels'] !== 'off');
                $allCardMetrics = $needCardMetrics ? computeAllCardMetricsServer($pdo, $decoded) : [];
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
                            if (!empty($vCo['isTestCompany']) || isBuiltinSandboxCid((string)$vCid) || $clsUpper === 'TEST') {
                                continue;
                            }
                            $flightCount = 0;
                            $maxHeight = 0.0;
                            $bestE = 0.0;
                            $bomFloorVip = calculateBomCostServer($vCo);
                            if (!empty($vCo['flightTests']) && is_array($vCo['flightTests'])) {
                                foreach ($vCo['flightTests'] as $ft) {
                                    if (!is_array($ft) || empty($ft['verified'])) continue;
                                    if (empty($ft['videoUrl']) || !isValidDriveUrlServer((string)$ft['videoUrl'])) continue;
                                    $flightCount++;
                                    $h = (float)($ft['heightVerifiedMm'] ?? $ft['heightMm'] ?? 0);
                                    $verC = (float)($ft['costVerifiedEurV'] ?? 0);
                                    $c = ($verC > 0.0) ? $verC : max((float)($ft['costEurV'] ?? 0), $bomFloorVip);
                                    $eVal = $c > 0 ? ($h / $c) : (float)($ft['efficiency'] ?? 0);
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
                            $vipMedalsOn = isFeatureEnabledServer('medals', $decoded, $vCo, (string)$vCid);
                            $vipCardsOrLeagueOn = isFeatureEnabledServer('cards', $decoded, $vCo, (string)$vCid) || isFeatureEnabledServer('league', $decoded, $vCo, (string)$vCid);
                            $vipEntry = [
                                'id' => (string)$vCid,
                                'name' => (string)($vCo['name'] ?? strtoupper((string)$vCid)),
                                'classGroup' => (string)($vCo['classGroup'] ?? 'A'),
                                'slogan' => (string)($vCo['slogan'] ?? ''),
                                'logo' => $safeLogo,
                                'bestE' => round($bestE, 4),
                                'maxHeight' => round($maxHeight, 2),
                                'flightCount' => $flightCount,
                                'publishedPrCount' => $publishedPrCount,
                                'medalsCount' => $vipMedalsOn ? countActiveAchievementsForCompanyServer($decoded, $vCo, (string)$vCid) : 0
                            ];
                            if ($vipCardsOrLeagueOn && isset($allCardMetrics[(string)$vCid]['public'])) {
                                $vipEntry['cardMetrics'] = $allCardMetrics[(string)$vCid]['public'];
                            }
                            $vipStartups[] = $vipEntry;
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
                            'featureFlags' => $ffRaw,
                            'brent' => ($ffRaw['brent'] === 'all' && is_array($decoded['config']['brent'] ?? null)) ? $decoded['config']['brent'] : null,
                            'orbita' => [
                                'currentEditionNumber' => (int)($decoded['config']['orbita']['currentEditionNumber'] ?? 0)
                            ]
                        ],
                        'duels' => ($ffRaw['duels'] === 'all')
                            ? sanitizeDuelsForClientServer($decoded, 'vip', null, $allCardMetrics, (int)round(microtime(true) * 1000))
                            : ['scopes' => ['promo' => ['activeWindowId' => null, 'windows' => []], 'test' => ['activeWindowId' => null, 'windows' => []]]]
                    ];
                    $vipJson = json_encode($vipState, JSON_UNESCAPED_UNICODE);
                    $vipETag = $serverETag;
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
                if ($readerScope !== 'pub') {
                    $duelsViewerKind = $isCoordReader ? 'coord' : ($isTeacherReader ? 'teacher' : ($isStudentReader ? 'student' : 'pub'));
                    $sanitized['duels'] = sanitizeDuelsForClientServer(
                        $decoded,
                        $duelsViewerKind,
                        $isStudentReader ? $studentReaderCoId : null,
                        $allCardMetrics,
                        (int)round(microtime(true) * 1000)
                    );
                }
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
                                    if (!is_array($ft) || empty($ft['verified'])) continue;
                                    $pubFt[] = [
                                        'id' => $ft['id'] ?? null,
                                        'height' => $ft['heightVerifiedMm'] ?? $ft['heightMm'] ?? ($ft['height'] ?? 0),
                                        'heightMm' => $ft['heightMm'] ?? ($ft['height'] ?? 0),
                                        'heightVerifiedMm' => $ft['heightVerifiedMm'] ?? null,
                                        'costEurV' => $ft['costVerifiedEurV'] ?? $ft['costEurV'] ?? 0,
                                        'efficiency' => $ft['efficiency'] ?? 0,
                                        'verified' => true,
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
                            $otherCardsOrLeagueOn = isFeatureEnabledServer('cards', $decoded, $oCo, (string)$oCid) || isFeatureEnabledServer('league', $decoded, $oCo, (string)$oCid);
                            $otherCoPublic = [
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
                            if ($otherCardsOrLeagueOn && isset($allCardMetrics[(string)$oCid]['public'])) {
                                $otherCoPublic['cardMetrics'] = $allCardMetrics[(string)$oCid]['public'];
                            }
                            $sanitized['companies'][$oCid] = $otherCoPublic;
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
                    if (isset($sanitized['catalog']) && is_array($sanitized['catalog'])) {
                        $sanitized['catalog'] = array_values(array_filter($sanitized['catalog'], function ($catIt) use ($studentReaderCoId) {
                            if (!is_array($catIt)) return false;
                            $excl = trim((string)($catIt['exclusiveFor'] ?? ''));
                            return $excl === '' || $excl === $studentReaderCoId;
                        }));
                    }
                    $sanitized['telemetry'] = ['totalLogins' => 0, 'sessions' => []];
                    $viewerCoArr = (isset($decoded['companies'][$studentReaderCoId]) && is_array($decoded['companies'][$studentReaderCoId])) ? $decoded['companies'][$studentReaderCoId] : null;
                    $viewerMedalsOn = isFeatureEnabledServer('medals', $decoded, $viewerCoArr, $studentReaderCoId);
                    if (!$viewerMedalsOn) {
                        unset($sanitized['recordHistory']);
                    } elseif (isset($sanitized['recordHistory']) && is_array($sanitized['recordHistory'])) {
                        $viewerIsTest = $viewerCoArr !== null && isTestCompanyArr($viewerCoArr, $studentReaderCoId);
                        $sanitized['recordHistory'] = array_values(array_filter($sanitized['recordHistory'], function ($rh) use ($viewerIsTest) {
                            if (!is_array($rh)) return false;
                            $scope = strtoupper((string)($rh['scope'] ?? 'PROMO'));
                            return $viewerIsTest ? ($scope === 'TEST') : ($scope !== 'TEST');
                        }));
                    }
                    if ($viewerCoArr !== null && isset($sanitized['companies'][$studentReaderCoId]) && is_array($sanitized['companies'][$studentReaderCoId])) {
                        $ownCardsOn = isFeatureEnabledServer('cards', $decoded, $viewerCoArr, $studentReaderCoId)
                            || isFeatureEnabledServer('league', $decoded, $viewerCoArr, $studentReaderCoId)
                            || isFeatureEnabledServer('medals', $decoded, $viewerCoArr, $studentReaderCoId);
                        if ($ownCardsOn && isset($allCardMetrics[$studentReaderCoId]['private'])) {
                            $sanitized['companies'][$studentReaderCoId]['cardMetrics'] = $allCardMetrics[$studentReaderCoId]['private'];
                        }
                    }
                    try {
                        $cvStmt = $pdo->prepare("SELECT version FROM company_state WHERE company_id = :cid");
                        $cvStmt->execute([':cid' => $studentReaderCoId]);
                        $cvRow = $cvStmt->fetch();
                        $cvStmt->closeCursor();
                        $sanitized['companyVersion'] = ($cvRow && (int)$cvRow['version'] > 0) ? (int)$cvRow['version'] : (int)($sanitized['version'] ?? 1);
                    } catch (\Throwable $e) {
                        $sanitized['companyVersion'] = (int)($sanitized['version'] ?? 1);
                    }
                } elseif (($isCoordReader || $isTeacherReader) && isset($sanitized['companies']) && is_array($sanitized['companies'])) {
                    foreach ($sanitized['companies'] as $tCid => &$tCo) {
                        if (!is_array($tCo)) continue;
                        $origCo = is_array($decoded['companies'][$tCid] ?? null) ? $decoded['companies'][$tCid] : $tCo;
                        $tCardsOn = $isCoordReader
                            || isFeatureEnabledServer('cards', $decoded, $origCo, (string)$tCid)
                            || isFeatureEnabledServer('league', $decoded, $origCo, (string)$tCid)
                            || isFeatureEnabledServer('medals', $decoded, $origCo, (string)$tCid);
                        if ($tCardsOn && isset($allCardMetrics[(string)$tCid]['private'])) {
                            $tCo['cardMetrics'] = $allCardMetrics[(string)$tCid]['private'];
                            if ($isCoordReader && isset($allCardMetrics[(string)$tCid]['coordBreakdown'])) {
                                $tCo['cardMetrics']['igeBreakdown'] = $allCardMetrics[(string)$tCid]['coordBreakdown'];
                            }
                        }
                    }
                    unset($tCo);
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
            if (isset($payload['companies']) && is_array($payload['companies'])) {
                foreach ($payload['companies'] as &$stripCo) {
                    if (is_array($stripCo)) unset($stripCo['cardMetrics']);
                }
                unset($stripCo);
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

                foreach (getBuiltinTestCompaniesMetaServer() as $sbCid => $sbMeta) {
                    if ($code === $sbMeta['code']) {
                        recordLoginAttempt($pdo, $rlKeyVC, true);
                        echo json_encode([
                            'matchedCoId' => $sbCid,
                            'companyMeta' => [
                                'hasAux' => true,
                                'auxRoleDept' => '',
                                'name' => $sbMeta['name']
                            ]
                        ], JSON_UNESCAPED_UNICODE);
                        exit;
                    }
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
                        json_extract(data, '$.\"companies\".\"' || :coId || '\".authUpdatedAt') AS auth_stamp,
                        json_extract(data, '$.\"companies\".\"' || :coId || '\".classGroup') AS class_group,
                        json_extract(data, '$.\"companies\".\"' || :coId || '\".isTestCompany') AS is_test_co
                    FROM state WHERE id = 'current'
                ");
                $stmt->execute([':coId' => $coId, ':role' => $role]);
                $row = $stmt->fetch();
                $stmt->closeCursor();

                $builtinMetaLogin = getBuiltinTestCompaniesMetaServer();
                if (isset($builtinMetaLogin[$coId]) && (!$row || empty($row['name']) || $row['name'] === strtoupper($coId))) {
                    if (!$row) {
                        $row = [
                            'vault_pin' => '',
                            'role_pin' => '1234',
                            'auth_stamp' => 0
                        ];
                    }
                    $row['name'] = $builtinMetaLogin[$coId]['name'];
                }

                if ($row && $row['name'] !== null) {
                    $expectedPin = '';
                    if (!empty($row['vault_pin'])) {
                        $expectedPin = trim(decodeSecret((string)$row['vault_pin']));
                    } elseif (!empty($row['role_pin']) && strpos((string)$row['role_pin'], 'VLT_') !== 0 && strtoupper(trim((string)$row['role_pin'])) !== 'PROTECTED') {
                        $expectedPin = trim((string)$row['role_pin']);
                    }
                    if (!$expectedPin && ($role !== 'AUXILIAR' || isBuiltinSandboxCid($coId))) {
                        $expectedPin = '1234';
                    }
                    $authStamp = (int)($row['auth_stamp'] ?? 0);
                    $verified = ($expectedPin !== '' && hash_equals($expectedPin, $pinAttempt));
                    recordLoginAttempt($pdo, $rlKey, $verified);

                    if ($verified) {
                        $curLoginPh = null;
                        try {
                            $cfgPhStmt = $pdo->query("SELECT COALESCE(json_extract(data, '$.config.currentPhase'), ''), json_extract(data, '$.config.phaseSchedule') FROM state WHERE id = 'current'");
                            $cfgPhRow = $cfgPhStmt ? $cfgPhStmt->fetch(\PDO::FETCH_NUM) : null;
                            if ($cfgPhStmt) $cfgPhStmt->closeCursor();
                            $cfgCurPh = is_array($cfgPhRow) ? (string)($cfgPhRow[0] ?? '') : '';
                            $cfgPhSched = (is_array($cfgPhRow) && is_string($cfgPhRow[1] ?? null)) ? json_decode($cfgPhRow[1], true) : null;
                            $curLoginPh = getCurrentPhaseServer(['config' => ['currentPhase' => $cfgCurPh, 'phaseSchedule' => is_array($cfgPhSched) ? $cfgPhSched : []]]);
                        } catch (\Throwable $e) {
                            $curLoginPh = getCurrentPhaseServer([]);
                        }
                        try {
                            $nowStr = date('c');
                            $statStmt = $pdo->prepare("
                                UPDATE state
                                SET data = json_set(
                                    data,
                                    '$.\"companies\".\"' || :coId || '\".loginStats.totalLogins', COALESCE(json_extract(data, '$.\"companies\".\"' || :coId || '\".loginStats.totalLogins'), 0) + 1,
                                    '$.\"companies\".\"' || :coId || '\".loginStats.roles.' || :role || '.count', COALESCE(json_extract(data, '$.\"companies\".\"' || :coId || '\".loginStats.roles.' || :role || '.count'), 0) + 1,
                                    '$.\"companies\".\"' || :coId || '\".loginStats.roles.' || :role || '.lastLogin', :lastLogin,
                                    '$.\"companies\".\"' || :coId || '\".loginStats.roles.' || :role || '.firstLogin', COALESCE(json_extract(data, '$.\"companies\".\"' || :coId || '\".loginStats.roles.' || :role || '.firstLogin'), :lastLogin),
                                    '$.\"companies\".\"' || :coId || '\".loginStats.roles.' || :role || '.firstLoginByPhase.' || :ph, COALESCE(json_extract(data, '$.\"companies\".\"' || :coId || '\".loginStats.roles.' || :role || '.firstLoginByPhase.' || :ph), :lastLogin),
                                    '$.telemetry.totalLogins', COALESCE(json_extract(data, '$.telemetry.totalLogins'), 0) + 1
                                )
                                WHERE id = 'current'
                                  AND json_extract(data, '$.\"companies\".\"' || :coId || '\".name') IS NOT NULL
                            ");
                            $statStmt->execute([
                                ':coId' => $coId,
                                ':role' => $role,
                                ':lastLogin' => $nowStr,
                                ':ph' => $curLoginPh
                            ]);
                        } catch (\Exception $e) {
                            error_log('[MARS-KET] loginStats state update error: ' . $e->getMessage());
                        }
                        try {
                            $curLoginPh = $curLoginPh ?? getCurrentPhaseServer([]);
                            $pdo->prepare("
                                UPDATE company_state
                                SET data = json_set(
                                    data,
                                    '$.loginStats.totalLogins', COALESCE(json_extract(data, '$.loginStats.totalLogins'), 0) + 1,
                                    '$.loginStats.roles.' || :role || '.count', COALESCE(json_extract(data, '$.loginStats.roles.' || :role || '.count'), 0) + 1,
                                    '$.loginStats.roles.' || :role || '.lastLogin', :lastLogin,
                                    '$.loginStats.roles.' || :role || '.firstLogin', COALESCE(json_extract(data, '$.loginStats.roles.' || :role || '.firstLogin'), :lastLogin),
                                    '$.loginStats.roles.' || :role || '.firstLoginByPhase.' || :ph, COALESCE(json_extract(data, '$.loginStats.roles.' || :role || '.firstLoginByPhase.' || :ph), :lastLogin)
                                )
                                WHERE company_id = :cid
                            ")->execute([
                                ':cid' => $coId,
                                ':role' => $role,
                                ':lastLogin' => $nowStr,
                                ':ph' => $curLoginPh
                            ]);
                        } catch (\Exception $e) {
                            error_log('[MARS-KET] loginStats company_state update error: ' . $e->getMessage());
                        }
                        // Evaluar medallas ligadas al acceso de alumno (SEC_06 madrugar 06-08h, SEC_05 noche/finde, SEC_01 inicio Fase II)
                        try {
                            $mFlagStmt = $pdo->query("SELECT COALESCE(json_extract(data, '$.config.featureFlags.medals'), 'off') FROM state WHERE id = 'current'");
                            $mFlagLogin = strtolower(trim((string)(($mFlagStmt ? $mFlagStmt->fetchColumn() : 'off') ?: 'off')));
                            if ($mFlagStmt) $mFlagStmt->closeCursor();
                            $isTestLoginCo = isBuiltinSandboxCid($coId)
                                || !empty($row['is_test_co'])
                                || strtoupper(trim((string)($row['class_group'] ?? ''))) === 'TEST';
                            $mayHaveLoginMedal = ($mFlagLogin === 'all') || ($mFlagLogin === 'test' && $isTestLoginCo);
                            if ($mayHaveLoginMedal) {
                                $dtLogin = getMadridDateTime();
                                $hLogin = (int)$dtLogin->format('G');
                                $dowLogin = (int)$dtLogin->format('N');
                                $inSpecialTime = ($hLogin >= 6 && $hLogin < 8) || ($hLogin >= 20 && $hLogin <= 23) || ($dowLogin >= 6);
                                $isF2Plus = getPhaseOrderServer((string)($curLoginPh ?? 'I')) >= 2;
                                if ($inSpecialTime || $isF2Plus) {
                                    beginImmediateTx($pdo);
                                    $stLStmt = $pdo->query("SELECT data FROM state WHERE id = 'current'");
                                    $stLRow = $stLStmt ? $stLStmt->fetch() : null;
                                    if ($stLStmt) $stLStmt->closeCursor();
                                    $stLogin = ($stLRow && !empty($stLRow['data'])) ? json_decode($stLRow['data'], true) : [];
                                    if (is_array($stLogin) && isset($stLogin['companies'][$coId]) && is_array($stLogin['companies'][$coId])) {
                                        $csLStmt = $pdo->prepare("SELECT data FROM company_state WHERE company_id = :cid");
                                        $csLStmt->execute([':cid' => $coId]);
                                        $csLRow = $csLStmt->fetch();
                                        $csLStmt->closeCursor();
                                        if ($csLRow && !empty($csLRow['data'])) {
                                            $csLCo = json_decode($csLRow['data'], true);
                                            if (is_array($csLCo)) {
                                                $stLogin['companies'][$coId] = reconcileCompanyFromStateToCompanyState(
                                                    $stLogin['companies'][$coId],
                                                    $csLCo,
                                                    is_array($stLogin['dismissedNotificationIds'] ?? null) ? $stLogin['dismissedNotificationIds'] : [],
                                                    is_array($stLogin['recordHistory'] ?? null) ? $stLogin['recordHistory'] : [],
                                                    $coId,
                                                    false,
                                                    $stLogin
                                                );
                                            }
                                        }
                                        $evLogin = evaluateAchievementsServer($pdo, $stLogin, $coId, 'STUDENT_LOGIN', ['isStudentActor' => true]);
                                        if (!empty($evLogin['modifiedCompanyIds'])) {
                                            $nowLMs = (int)round(microtime(true) * 1000);
                                            $stLogin['version'] = ((int)($stLogin['version'] ?? 0)) + 1;
                                            $stLogin['lastUpdated'] = $nowLMs;
                                            $stLogin['companies'][$coId]['updatedAt'] = $nowLMs;
                                            $csLSave = $pdo->prepare("INSERT OR REPLACE INTO company_state (company_id, data, version, updated_at) VALUES (:cid, :data, MAX(COALESCE((SELECT version FROM company_state WHERE company_id = :cid), 0) + 1, :ver), :upd)");
                                            foreach ($evLogin['modifiedCompanyIds'] as $mCidL) {
                                                $mCidLStr = (string)$mCidL;
                                                if (isset($stLogin['companies'][$mCidLStr]) && is_array($stLogin['companies'][$mCidLStr])) {
                                                    $csLSave->execute([
                                                        ':cid' => $mCidLStr,
                                                        ':data' => json_encode($stLogin['companies'][$mCidLStr], JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES),
                                                        ':ver' => (int)$stLogin['version'],
                                                        ':upd' => $nowLMs
                                                    ]);
                                                }
                                            }
                                            $pdo->prepare("UPDATE state SET data = :d, updated_at = CURRENT_TIMESTAMP WHERE id = 'current'")
                                                ->execute([':d' => json_encode($stLogin, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES)]);
                                            syncStateMeta($pdo, $stLogin);
                                        }
                                    }
                                    commitTx($pdo);
                                }
                            }
                        } catch (\Throwable $e) {
                            rollbackQuietly($pdo);
                            error_log('[MARS-KET] login medal eval error: ' . $e->getMessage());
                        }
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
                beginImmediateTx($pdo);
                $stmt = $pdo->query("SELECT data FROM state WHERE id = 'current'");
                $row = $stmt->fetch();
                $stmt->closeCursor();
                if ($row && !empty($row['data'])) {
                    $insertStmt = $pdo->prepare("INSERT OR REPLACE INTO state (id, data, updated_at) VALUES (:id, :data, CURRENT_TIMESTAMP)");
                    $insertStmt->execute([':id' => 'backup_daily', ':data' => $row['data']]);
                    if (($payload['type'] ?? '') === 'weekly') {
                        $weeklyId = 'backup_weekly_' . date('Y-m-d');
                        $insertStmt->execute([':id' => $weeklyId, ':data' => $row['data']]);
                    }
                    commitTx($pdo);
                    echo json_encode(['success' => true, 'message' => 'Backup SQLite completado de forma nativa']);
                    exit;
                }
                rollbackQuietly($pdo);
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
                $bkStmt->closeCursor();
                if (!$bkRow || empty($bkRow['data'])) {
                    rollbackQuietly($pdo);
                    http_response_code(404);
                    echo json_encode(['error' => 'BACKUP_NOT_FOUND', 'message' => 'No existe esa copia de seguridad en el servidor.'], JSON_UNESCAPED_UNICODE);
                    exit;
                }
                $bkData = json_decode($bkRow['data'], true);
                $currStmt = $pdo->query("SELECT data FROM state WHERE id = 'current'");
                $currRow = $currStmt ? $currStmt->fetch() : null;
                if ($currStmt) $currStmt->closeCursor();
                $currData = ($currRow && !empty($currRow['data'])) ? json_decode($currRow['data'], true) : [];
                if (!is_array($bkData)) {
                    rollbackQuietly($pdo);
                    http_response_code(500);
                    echo json_encode(['error' => 'CORRUPT_BACKUP', 'message' => 'El backup está dañado.'], JSON_UNESCAPED_UNICODE);
                    exit;
                }
                $nowMs = round(microtime(true) * 1000);
                // Preservar credenciales maestras vigentes (PINs docentes y authVault de empresas) al restaurar backup nativo
                if (!empty($currData['config']['teachers']) && is_array($currData['config']['teachers'])) {
                    if (!isset($bkData['config']) || !is_array($bkData['config'])) $bkData['config'] = [];
                    if (!isset($bkData['config']['teachers']) || !is_array($bkData['config']['teachers'])) $bkData['config']['teachers'] = [];
                    foreach ($currData['config']['teachers'] as $tk => $tCurr) {
                        if (!is_array($tCurr)) continue;
                        if (isset($bkData['config']['teachers'][$tk]) && is_array($bkData['config']['teachers'][$tk])) {
                            if (isset($tCurr['pin']) && (string)$tCurr['pin'] !== '') {
                                $bkData['config']['teachers'][$tk]['pin'] = $tCurr['pin'];
                            }
                            if (isset($tCurr['pinUpdatedAt'])) {
                                $bkData['config']['teachers'][$tk]['pinUpdatedAt'] = max((int)($bkData['config']['teachers'][$tk]['pinUpdatedAt'] ?? 0), (int)$tCurr['pinUpdatedAt']);
                            }
                        } else {
                            $bkData['config']['teachers'][$tk] = $tCurr;
                        }
                    }
                }
                if (!empty($currData['companies']) && is_array($currData['companies']) && !empty($bkData['companies']) && is_array($bkData['companies'])) {
                    foreach ($bkData['companies'] as $bCid => &$bCo) {
                        if (!is_array($bCo)) continue;
                        $currCoBk = $currData['companies'][$bCid] ?? null;
                        if (is_array($currCoBk)) {
                            if (!empty($currCoBk['authVault']) && is_array($currCoBk['authVault'])) {
                                $bCo['authVault'] = $currCoBk['authVault'];
                            }
                            if (isset($currCoBk['authUpdatedAt'])) {
                                $bCo['authUpdatedAt'] = max((int)($bCo['authUpdatedAt'] ?? 0), (int)$currCoBk['authUpdatedAt']);
                            }
                        }
                    }
                    unset($bCo);
                }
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
                rebuildBitacoraIaUrlsTableServer($pdo, $bkData);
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
            $stmt->closeCursor();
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
                // Preservar credenciales maestras si el backup estaba sanitizado o traía PINs desactualizados
                if (!empty($currentState['config']['teachers']) && is_array($currentState['config']['teachers'])) {
                    if (!isset($payload['config']) || !is_array($payload['config'])) $payload['config'] = [];
                    if (empty($payload['config']['teachers']) || !is_array($payload['config']['teachers'])) {
                        $payload['config']['teachers'] = $currentState['config']['teachers'];
                    } else {
                        foreach ($currentState['config']['teachers'] as $tk => $tCurr) {
                            if (!is_array($tCurr)) continue;
                            $incPin = (string)($payload['config']['teachers'][$tk]['pin'] ?? '');
                            if (!isset($payload['config']['teachers'][$tk]) || !is_array($payload['config']['teachers'][$tk])) {
                                $payload['config']['teachers'][$tk] = $tCurr;
                            } elseif ($incPin === '' || $incPin === 'PROTECTED') {
                                if (isset($tCurr['pin']) && (string)$tCurr['pin'] !== '') {
                                    $payload['config']['teachers'][$tk]['pin'] = $tCurr['pin'];
                                }
                            }
                        }
                    }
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
                    $currLogoTs = (int)($currentState['realCompanyLogosUpdatedAt'] ?? 0);
                    $incLogoTs = (int)($payload['realCompanyLogosUpdatedAt'] ?? 0);
                    $currLogos = (isset($currentState['realCompanyLogos']) && is_array($currentState['realCompanyLogos'])) ? $currentState['realCompanyLogos'] : [];
                    if ($currLogoTs > $incLogoTs) {
                        $payload['realCompanyLogos'] = $currLogos;
                        $payload['realCompanyLogosUpdatedAt'] = $currLogoTs;
                    } else {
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
                        $payload['realCompanyLogosUpdatedAt'] = max($currLogoTs, $incLogoTs);
                    }
                    if (isset($payload['printEditions']) && is_array($payload['printEditions'])) {
                        $delPrintSet = array_flip($mergedPrintTomb);
                        $payload['printEditions'] = mergeOrbitaCollectionLWWServer(
                            is_array($currentState['printEditions'] ?? null) ? $currentState['printEditions'] : [],
                            $payload['printEditions'],
                            $delPrintSet
                        );
                    }
                    if (isset($payload['printAdLibrary']) && is_array($payload['printAdLibrary'])) {
                        $delAdSet = array_flip($mergedAdTomb);
                        $payload['printAdLibrary'] = mergeOrbitaCollectionLWWServer(
                            is_array($currentState['printAdLibrary'] ?? null) ? $currentState['printAdLibrary'] : [],
                            $payload['printAdLibrary'],
                            $delAdSet
                        );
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
                    $payload['news'] = mergeOrbitaCollectionLWWServer(
                        is_array($currentState['news'] ?? null) ? $currentState['news'] : [],
                        $payload['news'],
                        $delNewsSet
                    );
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
                $studentCoId = $auth['coId'] ?? null;
                $rawPayloadSnapshot = $payload;
                // Whitelist de claves raíz: partir de $currentState para bloquear claves arbitrarias (ej. suggestions)
                $payload = $currentState;
                if (isset($rawPayloadSnapshot['version'])) $payload['version'] = $rawPayloadSnapshot['version'];
                if (isset($rawPayloadSnapshot['companyVersion'])) $payload['companyVersion'] = $rawPayloadSnapshot['companyVersion'];
                if (isset($rawPayloadSnapshot['lastUpdated'])) $payload['lastUpdated'] = $rawPayloadSnapshot['lastUpdated'];
                $payload['deletedSuggestionIds'] = is_array($currentState['deletedSuggestionIds'] ?? null) ? $currentState['deletedSuggestionIds'] : [];
                $payload['deletedPendingCustomIds'] = is_array($currentState['deletedPendingCustomIds'] ?? null) ? $currentState['deletedPendingCustomIds'] : [];
                $payload['deletedCatalogIds'] = is_array($currentState['deletedCatalogIds'] ?? null) ? $currentState['deletedCatalogIds'] : [];

                // Solo permitir descartar notificaciones que pertenezcan realmente a la propia startup
                $currDismissedStu = is_array($currentState['dismissedNotificationIds'] ?? null) ? array_map('strval', $currentState['dismissedNotificationIds']) : [];
                $ownNotifIdsSet = [];
                if ($studentCoId && isset($currentState['companies'][$studentCoId]['notifications']) && is_array($currentState['companies'][$studentCoId]['notifications'])) {
                    foreach ($currentState['companies'][$studentCoId]['notifications'] as $ownNtf) {
                        if (is_array($ownNtf) && !empty($ownNtf['id'])) {
                            $ownNotifIdsSet[(string)$ownNtf['id']] = true;
                        }
                    }
                }
                if (isset($rawPayloadSnapshot['companies'][$studentCoId]['notifications']) && is_array($rawPayloadSnapshot['companies'][$studentCoId]['notifications'])) {
                    foreach ($rawPayloadSnapshot['companies'][$studentCoId]['notifications'] as $incNtf) {
                        if (is_array($incNtf) && !empty($incNtf['id'])) {
                            $ownNotifIdsSet[(string)$incNtf['id']] = true;
                        }
                    }
                }
                $incDismissedStu = is_array($rawPayloadSnapshot['dismissedNotificationIds'] ?? null) ? $rawPayloadSnapshot['dismissedNotificationIds'] : [];
                $validIncDismissed = [];
                foreach ($incDismissedStu as $dNid) {
                    $dNidStr = (string)$dNid;
                    if ($dNidStr !== '' && isset($ownNotifIdsSet[$dNidStr])) {
                        $validIncDismissed[] = $dNidStr;
                    }
                }
                $payload['dismissedNotificationIds'] = array_values(array_unique(array_merge($currDismissedStu, $validIncDismissed)));

                $otherCoSelf = ($studentCoId && isset($currentState['companies'][$studentCoId]) && is_array($currentState['companies'][$studentCoId]))
                    ? $currentState['companies'][$studentCoId]
                    : [];
                $ownCoNameSafe = (string)($otherCoSelf['name'] ?? ($studentCoId ?? 'STARTUP'));

                // Proteger buzón global de consultas: un alumno solo puede añadir nuevas consultas propias no eliminadas
                $delSuggSet = array_flip($payload['deletedSuggestionIds']);
                $currSuggs = is_array($currentState['suggestionsToAlex'] ?? null) ? $currentState['suggestionsToAlex'] : [];
                $incSuggs = is_array($rawPayloadSnapshot['suggestionsToAlex'] ?? null) ? $rawPayloadSnapshot['suggestionsToAlex'] : [];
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
                    if (!isValidEntityIdServer($isId) || isset($delSuggSet[$isId]) || isset($mergedSuggs[$isId])) continue;
                    if ($studentCoId) {
                        $is['coId'] = (string)$studentCoId;
                        $is['coName'] = $ownCoNameSafe;
                        $is['companyName'] = $ownCoNameSafe;
                    }
                    $mergedSuggs[$isId] = $is;
                }
                $payload['suggestionsToAlex'] = array_values($mergedSuggs);
                $dirtyCompanyIds = [];

                if ($studentCoId) {
                    $dirtyCompanyIds[(string)$studentCoId] = true;
                    // Preservar solicitudes I+D especiales (pendingCustom) de otras startups y proteger resueltas propias
                    $delPcSet = array_flip($payload['deletedPendingCustomIds']);
                    $currPc = is_array($currentState['pendingCustom'] ?? null) ? $currentState['pendingCustom'] : [];
                    $incPc = is_array($rawPayloadSnapshot['pendingCustom'] ?? null) ? $rawPayloadSnapshot['pendingCustom'] : [];
                    $otherPc = array_filter($currPc, function ($it) use ($studentCoId, $delPcSet) {
                        if (!is_array($it)) return false;
                        $pid = (string)($it['id'] ?? '');
                        if ($pid !== '' && isset($delPcSet[$pid])) return false;
                        $owner = (string)($it['company'] ?? $it['coId'] ?? '');
                        return $owner !== '' && $owner !== (string)$studentCoId;
                    });
                    $currOwnPcById = [];
                    foreach ($currPc as $cpc) {
                        if (!is_array($cpc) || empty($cpc['id'])) continue;
                        $owner = (string)($cpc['company'] ?? $cpc['coId'] ?? '');
                        if ($owner === (string)$studentCoId) {
                            $currOwnPcById[(string)$cpc['id']] = $cpc;
                        }
                    }
                    $ownPc = [];
                    $stuEffRolePc = strtoupper(trim((string)($auth['role'] ?? '')));
                    $stuAuxDeptPc = strtoupper(trim((string)($otherCoSelf['auxRoleDept'] ?? '')));
                    if ($stuEffRolePc === 'AUXILIAR' && $stuAuxDeptPc !== '') $stuEffRolePc = $stuAuxDeptPc;
                    if ($stuEffRolePc !== 'CEO') {
                        $ownPc = array_values($currOwnPcById);
                    } else {
                        $seenOwnPcIds = [];
                        foreach ($incPc as $it) {
                            if (!is_array($it)) continue;
                            $pid = (string)($it['id'] ?? '');
                            if (!isValidEntityIdServer($pid) || isset($delPcSet[$pid])) continue;
                            $owner = (string)($it['company'] ?? $it['coId'] ?? '');
                            if ($owner !== (string)$studentCoId) continue;
                            $srvOwnPc = $currOwnPcById[$pid] ?? null;
                            if ($srvOwnPc && in_array((string)($srvOwnPc['status'] ?? ''), ['APROBADO', 'APROBADA', 'RECHAZADO', 'DENEGADA'], true)) {
                                $ownPc[] = $srvOwnPc;
                                $seenOwnPcIds[$pid] = true;
                                continue;
                            }
                            $pcUrl = trim((string)($it['driveUrl'] ?? ''));
                            if ($pcUrl !== '' && !isValidDriveUrlServer($pcUrl)) {
                                if ($srvOwnPc) {
                                    $ownPc[] = $srvOwnPc;
                                    $seenOwnPcIds[$pid] = true;
                                }
                                continue;
                            }
                            $it['status'] = 'PENDIENTE_COORDINACION';
                            $it['approvedByCEO'] = true;
                            $it['coId'] = (string)$studentCoId;
                            $it['company'] = (string)$studentCoId;
                            $ownPc[] = $it;
                            $seenOwnPcIds[$pid] = true;
                        }
                        foreach ($currOwnPcById as $cPid => $cPcObj) {
                            if (!isset($seenOwnPcIds[$cPid])) $ownPc[] = $cPcObj;
                        }
                    }
                    $payload['pendingCustom'] = array_values(array_merge($otherPc, $ownPc));
                }

                if ($studentCoId && isset($currentState['companies']) && is_array($currentState['companies'])) {
                    $incStudentCo = (isset($rawPayloadSnapshot['companies'][$studentCoId]) && is_array($rawPayloadSnapshot['companies'][$studentCoId]))
                        ? $rawPayloadSnapshot['companies'][$studentCoId]
                        : null;
                    $payload['companies'] = $currentState['companies'];
                    if ($incStudentCo !== null && isset($currentState['companies'][$studentCoId]) && is_array($currentState['companies'][$studentCoId])) {
                        $otherCo = $currentState['companies'][$studentCoId];
                        $payload['companies'][$studentCoId] = $incStudentCo;
                        $incCo = &$payload['companies'][$studentCoId];
                        $incCo['id'] = (string)$studentCoId;
                        $srvNowStudentMs = (int)round(microtime(true) * 1000);
                        $stuRawRole = strtoupper(trim((string)($auth['role'] ?? '')));
                        $stuAuxDept = trim((string)($otherCo['auxRoleDept'] ?? ''));
                        $stuEffRole = ($stuRawRole === 'AUXILIAR' && $stuAuxDept !== '') ? $stuAuxDept : $stuRawRole;
                        if ($stuEffRole === 'OPERACIONES') $stuEffRole = 'OPERACIONES_IA';

                        foreach ([
                            'authVault', 'roles', 'accessCode', 'authUpdatedAt',
                            'grades', 'sanctions', 'unlockAllContracts', 'simulatedPhase', 'initialBalance',
                            'sponsorAwarded', 'sponsorData', 'sponsorUpdatedAt', 'contractWindowOverrides',
                            'achievements', 'achievementsRadar', 'medalsCount', 'medalsSeenByRole', 'aiPrompts', 'dividendHistory', 'duelWins',
                            'auxRoleDept', 'classGroup', 'isTestCompany', 'revokedSanctionIds', 'deletedLedgerTxIds',
                            'contracts', 'name', 'previousNames', 'nameUpdatedAt',
                            'logo', 'logoUpdatedAt', 'slogan', 'brandStatus', 'brandUpdatedAt', 'mission', 'valueProposition',
                            'cart', 'cartUpdatedAt', 'bom', 'bomUpdatedAt',
                            'realCosts', 'loginStats', 'ledger', 'balance', 'launchLicense', 'marketingCampaigns', 'executiveResolutions', 'inactivityReports'
                        ] as $docField) {
                            if (array_key_exists($docField, $otherCo)) {
                                $incCo[$docField] = $otherCo[$docField];
                            } else {
                                unset($incCo[$docField]);
                            }
                        }
                        $incCo['balance'] = recalculateCompanyBalanceServer($incCo);

                        // cart y bom son 100% solo lectura para alumnos en POST /api/state (mutación atómica vía UPDATE_CART / UPDATE_BOM)

                        // Blindar auxRoleRequest: nunca auto-aprobar ni pisar uno ya APROBADO o activo
                        $srvAuxReq = is_array($otherCo['auxRoleRequest'] ?? null) ? $otherCo['auxRoleRequest'] : null;
                        if (!empty($otherCo['auxRoleDept']) || ($srvAuxReq && ($srvAuxReq['status'] ?? '') === 'APROBADO')) {
                            if ($srvAuxReq !== null) $incCo['auxRoleRequest'] = $srvAuxReq;
                            else unset($incCo['auxRoleRequest']);
                        } elseif (isset($incCo['auxRoleRequest']) && is_array($incCo['auxRoleRequest'])) {
                            if (($incCo['auxRoleRequest']['status'] ?? '') === 'APROBADO') {
                                $incCo['auxRoleRequest']['status'] = ($srvAuxReq['status'] ?? 'INACTIVO');
                            }
                            if ($srvAuxReq && (int)($srvAuxReq['updatedAt'] ?? 0) > (int)($incCo['auxRoleRequest']['updatedAt'] ?? 0)) {
                                $incCo['auxRoleRequest'] = $srvAuxReq;
                            }
                        }

                        // Blindar crisisAlerts: solo CEO puede marcar lectura/notificación con Drive válido sobre alertas existentes
                        $srvCrisis = is_array($otherCo['crisisAlerts'] ?? null) ? $otherCo['crisisAlerts'] : [];
                        $incCrisisById = [];
                        foreach ((is_array($incCo['crisisAlerts'] ?? null) ? $incCo['crisisAlerts'] : []) as $ica) {
                            if (is_array($ica) && !empty($ica['id'])) $incCrisisById[(string)$ica['id']] = $ica;
                        }
                        $cleanCrisis = [];
                        foreach ($srvCrisis as $sca) {
                            if (!is_array($sca)) continue;
                            $caId = (string)($sca['id'] ?? '');
                            $icaM = ($caId !== '' && isset($incCrisisById[$caId])) ? $incCrisisById[$caId] : null;
                            if ($icaM && $stuEffRole === 'CEO') {
                                if (!empty($icaM['read'])) $sca['read'] = true;
                                if (!empty($icaM['notified'])) {
                                    $sca['notified'] = true;
                                    $sca['notifiedBy'] = 'CEO';
                                    $sca['notifiedAt'] = (int)($sca['notifiedAt'] ?? ($icaM['notifiedAt'] ?? $srvNowStudentMs));
                                }
                                $caDrive = trim((string)($icaM['driveUrl'] ?? ''));
                                if ($caDrive !== '' && isValidDriveUrlServer($caDrive)) {
                                    $sca['driveUrl'] = $caDrive;
                                }
                            }
                            $cleanCrisis[] = $sca;
                        }
                        $incCo['crisisAlerts'] = $cleanCrisis;

                        // marketingCampaigns es 100% solo lectura para alumnos en POST /api/state (mutación atómica vía UPDATE_MARKETING)

                        // Inmutabilidad total de vuelos verificados y unión de tombstones deletedFlightTestIds
                        $verifiedSrvIds = [];
                        $mergedDelFtStu = array_values(array_unique(array_map('strval', array_merge(
                            is_array($otherCo['deletedFlightTestIds'] ?? null) ? $otherCo['deletedFlightTestIds'] : [],
                            is_array($incCo['deletedFlightTestIds'] ?? null) ? $incCo['deletedFlightTestIds'] : []
                        ))));
                        if (!empty($otherCo['flightTests']) && is_array($otherCo['flightTests'])) {
                            $srvFtById = [];
                            $seenIncFtIds = [];
                            foreach ($otherCo['flightTests'] as $sFt) {
                                if (is_array($sFt) && !empty($sFt['id'])) {
                                    $srvFtById[(string)$sFt['id']] = $sFt;
                                    if (!empty($sFt['verified'])) {
                                        $verifiedSrvIds[(string)$sFt['id']] = $sFt;
                                    }
                                }
                            }
                            if (!empty($verifiedSrvIds)) {
                                $mergedDelFtStu = array_values(array_filter($mergedDelFtStu, function ($dfId) use ($verifiedSrvIds): bool {
                                    return $dfId !== '' && !isset($verifiedSrvIds[(string)$dfId]);
                                }));
                            }
                            $delFtSetStu = array_flip($mergedDelFtStu);
                            $incCo['flightTests'] = is_array($incCo['flightTests'] ?? null) ? $incCo['flightTests'] : [];
                            $cleanIncFts = [];
                            foreach ($incCo['flightTests'] as $iFt) {
                                if (!is_array($iFt) || empty($iFt['id'])) continue;
                                $fid = (string)$iFt['id'];
                                if (!isValidEntityIdServer($fid)) continue;
                                $seenIncFtIds[$fid] = true;
                                if (isset($delFtSetStu[$fid]) && !isset($verifiedSrvIds[$fid])) continue;
                                $sFtMatch = $srvFtById[$fid] ?? null;
                                if ($sFtMatch && !empty($sFtMatch['verified'])) {
                                    $cleanIncFts[] = $sFtMatch;
                                    continue;
                                } elseif ($sFtMatch) {
                                    foreach (['verified', 'verifiedAt', 'verifiedBy', 'heightVerifiedMm', 'trigValidated', 'costVerifiedEurV', 'bomCostAtVerifyEurV'] as $vKey) {
                                        if (array_key_exists($vKey, $sFtMatch)) $iFt[$vKey] = $sFtMatch[$vKey];
                                        else unset($iFt[$vKey]);
                                    }
                                } else {
                                    unset($iFt['verified'], $iFt['verifiedAt'], $iFt['verifiedBy'], $iFt['heightVerifiedMm'], $iFt['trigValidated'], $iFt['costVerifiedEurV'], $iFt['bomCostAtVerifyEurV']);
                                }
                                $cleanIncFts[] = $iFt;
                            }
                            // Preservar vuelos nuevos de otros compañeros que no estén en deletedFlightTestIds
                            foreach ($srvFtById as $sFid => $sFtObj) {
                                if (!isset($seenIncFtIds[$sFid]) && !isset($delFtSetStu[$sFid])) {
                                    $cleanIncFts[] = $sFtObj;
                                }
                            }
                            $incCo['flightTests'] = $cleanIncFts;
                        } elseif (isset($incCo['flightTests']) && is_array($incCo['flightTests'])) {
                            $delFtSetStu = array_flip($mergedDelFtStu);
                            $cleanIncFts = [];
                            foreach ($incCo['flightTests'] as $iFt) {
                                if (!is_array($iFt)) continue;
                                $fid = (string)($iFt['id'] ?? '');
                                if (!isValidEntityIdServer($fid) || isset($delFtSetStu[$fid])) continue;
                                unset($iFt['verified'], $iFt['verifiedAt'], $iFt['verifiedBy'], $iFt['heightVerifiedMm'], $iFt['trigValidated'], $iFt['costVerifiedEurV'], $iFt['bomCostAtVerifyEurV']);
                                $cleanIncFts[] = $iFt;
                            }
                            $incCo['flightTests'] = $cleanIncFts;
                        }
                        if (!empty($mergedDelFtStu)) {
                            $incCo['deletedFlightTestIds'] = $mergedDelFtStu;
                        }

                        // Blindaje de pedidos B2C y B2B_BUY_REQUEST (reinyección, conservación y prohibición de autopromoción)
                        $srvOrdersById = [];
                        foreach (($otherCo['orders'] ?? []) as $sOrd) {
                            if (is_array($sOrd) && isset($sOrd['id'])) {
                                $srvOrdersById[(string)$sOrd['id']] = $sOrd;
                            }
                        }
                        $seenOrderIds = [];
                        $cleanOrders = [];
                        if (isset($incCo['orders']) && is_array($incCo['orders'])) {
                            foreach ($incCo['orders'] as $iOrd) {
                                if (!is_array($iOrd)) continue;
                                $oid = (string)($iOrd['id'] ?? '');
                                if (!isValidEntityIdServer($oid)) continue;
                                $sOrdMatch = isset($srvOrdersById[$oid]) ? $srvOrdersById[$oid] : null;
                                if ($sOrdMatch && ($sOrdMatch['type'] ?? '') === 'B2C_ORDER') {
                                    $seenOrderIds[$oid] = true;
                                    $iOrd['type'] = 'B2C_ORDER';
                                    // Las partidas (incluyendo b2bStatus y splits) y precios de B2C_ORDER son inmutables en POST /api/state (vía /api/b2b/action o /action)
                                    foreach (['total', 'lockedPriceEv', 'priceLockUntil', 'brentEligible', 'brentSessionKey', 'brentUsd', 'brentDeltaPct', 'brentMode', 'brentAtPhaseMin', 'brentSavingsVsMaxPct', 'brentHistoryCount', 'repricedOnExpiry', 'approvedAt', 'executedAt', 'partialExecuted', 'lastPartialAt'] as $bKey) {
                                        if (array_key_exists($bKey, $sOrdMatch)) $iOrd[$bKey] = $sOrdMatch[$bKey];
                                        else unset($iOrd[$bKey]);
                                    }
                                    if (array_key_exists('items', $sOrdMatch)) $iOrd['items'] = $sOrdMatch['items'];
                                    else unset($iOrd['items']);
                                    if (in_array(strtoupper(trim((string)($sOrdMatch['status'] ?? ''))), ['APROBADO_FINANZAS', 'APROBADO_DOCENTE', 'PARCIAL_EJECUTADO', 'EJECUTADO', 'ENTREGADO', 'RECHAZADO'], true)) {
                                        $iOrd['status'] = $sOrdMatch['status'];
                                    } elseif (in_array(strtoupper(trim((string)($iOrd['status'] ?? ''))), ['APROBADO_FINANZAS', 'APROBADO_DOCENTE', 'PARCIAL_EJECUTADO', 'EJECUTADO', 'ENTREGADO'], true)) {
                                        $iOrd['status'] = $sOrdMatch['status'] ?? 'PENDIENTE_FINANZAS';
                                    }
                                    $cleanOrders[] = $iOrd;
                                } elseif (!$sOrdMatch && ($iOrd['type'] ?? '') === 'B2C_ORDER') {
                                    continue;
                                } elseif (($iOrd['type'] ?? '') === 'B2B_BUY_REQUEST') {
                                    $seenOrderIds[$oid] = true;
                                    if ($sOrdMatch) {
                                        if (in_array(strtoupper(trim((string)($sOrdMatch['status'] ?? ''))), ['PENDIENTE_DOCENTE', 'APROBADO_DOCENTE', 'PARCIAL_EJECUTADO', 'EJECUTADO', 'DENEGADO_DOCENTE', 'CANCELADO_OTRA_EMPRESA', 'RECHAZADO'], true)) {
                                            $iOrd = $sOrdMatch;
                                        } else {
                                            if (in_array(strtoupper(trim((string)($iOrd['status'] ?? ''))), ['APROBADO_DOCENTE', 'PARCIAL_EJECUTADO', 'EJECUTADO', 'PENDIENTE_DOCENTE'], true)) {
                                                $iOrd['status'] = $sOrdMatch['status'] ?? 'PENDIENTE_FINANZAS';
                                            }
                                            foreach (['partialExecuted', 'lastPartialAt', 'executedAt', 'approvedAt'] as $b2bProtKey) {
                                                if (array_key_exists($b2bProtKey, $sOrdMatch)) $iOrd[$b2bProtKey] = $sOrdMatch[$b2bProtKey];
                                                else unset($iOrd[$b2bProtKey]);
                                            }
                                            if (isset($sOrdMatch['items'])) {
                                                $iOrd['items'] = $sOrdMatch['items'];
                                            } elseif (isset($iOrd['items']) && is_array($iOrd['items'])) {
                                                foreach ($iOrd['items'] as &$b2bExIt) {
                                                    if (is_array($b2bExIt)) unset($b2bExIt['executed'], $b2bExIt['executedAt'], $b2bExIt['realEur']);
                                                }
                                                unset($b2bExIt);
                                            }
                                        }
                                    } else {
                                        $b2bBuyUrl = trim((string)($iOrd['driveUrl'] ?? ''));
                                        if ($b2bBuyUrl !== '' && !isValidDriveUrlServer($b2bBuyUrl)) continue;
                                        $iOrd['status'] = 'PENDIENTE_FINANZAS';
                                        unset($iOrd['partialExecuted'], $iOrd['lastPartialAt'], $iOrd['executedAt'], $iOrd['approvedAt']);
                                        if (isset($iOrd['items']) && is_array($iOrd['items'])) {
                                            foreach ($iOrd['items'] as &$b2bIt) {
                                                if (is_array($b2bIt)) unset($b2bIt['executed'], $b2bIt['executedAt'], $b2bIt['realEur']);
                                            }
                                            unset($b2bIt);
                                        }
                                    }
                                    $cleanOrders[] = $iOrd;
                                }
                            }
                        }
                        foreach ($srvOrdersById as $sOid => $sOrdObj) {
                            if (isset($seenOrderIds[$sOid])) continue;
                            $sOType = (string)($sOrdObj['type'] ?? '');
                            $sOSt = (string)($sOrdObj['status'] ?? '');
                            if ($sOType === 'B2C_ORDER' || in_array($sOSt, ['PENDIENTE_DOCENTE', 'APROBADO_DOCENTE', 'EJECUTADO'], true)) {
                                $cleanOrders[] = $sOrdObj;
                            }
                        }
                        $incCo['orders'] = $cleanOrders;

                        // ledger, balance y launchLicense son 100% solo lectura para alumnos en POST /api/state (mutación atómica vía /action)

                        // Proteger entregables: validar claves, URL Drive, bloqueo de fase, no auto-entrega no-CEO y unión de historial taller
                        $ownerMapStu = getDeliverableOwnerMapServer();
                        $cleanDelivsStu = is_array($otherCo['deliverables'] ?? null) ? $otherCo['deliverables'] : [];
                        if (isset($incCo['deliverables']) && is_array($incCo['deliverables'])) {
                            foreach ($incCo['deliverables'] as $dKey => $lDel) {
                                if (!isset($ownerMapStu[$dKey])) continue;
                                $sDel = is_array($otherCo['deliverables'][$dKey] ?? null) ? $otherCo['deliverables'][$dKey] : null;
                                if (!is_array($lDel)) {
                                    if ($sDel !== null) $cleanDelivsStu[$dKey] = $sDel;
                                    continue;
                                }
                                $lUrl = trim((string)($lDel['driveUrl'] ?? $lDel['url'] ?? ''));
                                if ($lUrl !== '' && !isValidDriveUrlServer($lUrl)) {
                                    if ($sDel !== null) $cleanDelivsStu[$dKey] = $sDel;
                                    continue;
                                }
                                $sDelStUpper = strtoupper(trim((string)($sDel['status'] ?? '')));
                                if ($sDel && in_array($sDelStUpper, ['REVIEWED', 'ACCEPTED', 'GRADED', 'APPROVED'], true)) {
                                    $cleanDelivsStu[$dKey] = $sDel;
                                    continue;
                                }
                                $sDT = $sDel ? parseMsTimestamp($sDel['updatedAt'] ?? 0) : 0;
                                $lDT = parseMsTimestamp($lDel['updatedAt'] ?? 0);
                                $sLockedReturn = $sDel && !empty($sDel['returnByTeacher']) && empty($lDel['resubmittedAfterTeacherReturn']) && empty($lDel['wasTeacherReturned']);
                                $sLockedAutoEsc = $sDel && !empty($sDel['autoEscalatedByDeadline']) && $sDelStUpper === 'DELIVERED_TO_TEACHER';
                                $lStDRaw = strtoupper(trim((string)($lDel['status'] ?? '')));
                                $sLockedCeoQueue = $sDel && $sDelStUpper === 'SUBMITTED_TO_CEO' && !in_array($lStDRaw, ['SUBMITTED_TO_CEO', 'DELIVERED_TO_TEACHER'], true);
                                if ($sDel && ($sLockedReturn || $sLockedAutoEsc || $sLockedCeoQueue || $sDT > $lDT || (!empty($sDel['returnByTeacher']) && $sDT >= $lDT))) {
                                    $cleanDelivsStu[$dKey] = $sDel;
                                } else {
                                    $allowedStudentDelivStatuses = ['PENDING', 'DRAFT_TECNICO', 'EN_TALLER_OPERARIO', 'DEVUELTO_A_TECNICO', 'SUBMITTED_TO_CEO', 'CEO_REVISION', 'RETURNED_BY_CEO', 'DELIVERED_TO_TEACHER'];
                                    $lStD = $lStDRaw;
                                    if (!in_array($lStD, $allowedStudentDelivStatuses, true)) {
                                        $lStD = ($sDel && !empty($sDel['status'])) ? (string)$sDel['status'] : 'SUBMITTED_TO_CEO';
                                    }
                                    $lDel['status'] = $lStD;
                                    unset($lDel['gradedBy'], $lDel['gradedAt'], $lDel['teacherScore'], $lDel['teacherFeedback'], $lDel['autoEscalatedByDeadline'], $lDel['autoEscalatedAt']);
                                    if ($sLockedAutoEsc && $lDel['status'] === 'DELIVERED_TO_TEACHER') {
                                        $lDel['autoEscalatedByDeadline'] = true;
                                        if (!empty($sDel['autoEscalatedAt'])) $lDel['autoEscalatedAt'] = $sDel['autoEscalatedAt'];
                                    }
                                    $isUnlockedStu = isDeliverableUnlockedServer($dKey, $otherCo, $currentState['config'] ?? [], $srvNowStudentMs);
                                    if ($dKey === 'hoja_taller_fyq') {
                                        if (in_array($lStD, ['SUBMITTED_TO_CEO', 'DELIVERED_TO_TEACHER'], true) && !$isUnlockedStu) {
                                            $lDel['status'] = ($sDel && !empty($sDel['status'])) ? $sDel['status'] : 'EN_TALLER_OPERARIO';
                                        }
                                    } elseif (!$isUnlockedStu && !$sDel) {
                                        continue;
                                    }
                                    if ($lDel['status'] === 'DELIVERED_TO_TEACHER' && $stuEffRole !== 'CEO' && ($sDel['status'] ?? '') !== 'DELIVERED_TO_TEACHER') {
                                        $lDel['status'] = 'SUBMITTED_TO_CEO';
                                    }
                                    if ($dKey === 'hoja_taller_fyq') {
                                        // Historial de Hoja de Taller es de solo lectura en POST /api/state (se genera exclusivamente en servidor)
                                        $lDel['history'] = ($sDel && is_array($sDel['history'] ?? null)) ? $sDel['history'] : [];
                                    }
                                    $cleanDelivsStu[$dKey] = $lDel;
                                }
                                if ($sDel && !empty($sDel['firstDeliveredAt']) && is_array($cleanDelivsStu[$dKey] ?? null)) {
                                    $cleanDelivsStu[$dKey]['firstDeliveredAt'] = $sDel['firstDeliveredAt'];
                                } elseif (is_array($cleanDelivsStu[$dKey] ?? null) && !empty($cleanDelivsStu[$dKey]['firstDeliveredAt'])) {
                                    if (parseMsTimestamp($cleanDelivsStu[$dKey]['firstDeliveredAt']) < ($srvNowStudentMs - 60000)) {
                                        $cleanDelivsStu[$dKey]['firstDeliveredAt'] = isoMsNow($srvNowStudentMs);
                                    }
                                }
                                if ($sDel && is_array($cleanDelivsStu[$dKey] ?? null)) {
                                    $cleanDelivsStu[$dKey]['returnCount'] = max((int)($sDel['returnCount'] ?? 0), (int)($cleanDelivsStu[$dKey]['returnCount'] ?? 0));
                                }
                                if (is_array($cleanDelivsStu[$dKey] ?? null)) {
                                    $finalDelivSt = strtoupper(trim((string)($cleanDelivsStu[$dKey]['status'] ?? '')));
                                    if ($finalDelivSt === 'SUBMITTED_TO_CEO') {
                                        if ($sDel && strtoupper(trim((string)($sDel['status'] ?? ''))) === 'SUBMITTED_TO_CEO' && !empty($sDel['submittedToCeoAt'])) {
                                            $cleanDelivsStu[$dKey]['submittedToCeoAt'] = $sDel['submittedToCeoAt'];
                                        } else {
                                            $cleanDelivsStu[$dKey]['submittedToCeoAt'] = isoMsNow($srvNowStudentMs);
                                        }
                                    } else {
                                        unset($cleanDelivsStu[$dKey]['submittedToCeoAt']);
                                    }
                                }
                            }
                        }
                        $incCo['deliverables'] = $cleanDelivsStu;

                        // Proteger Notas de Prensa DOC_15 (devoluciones docentes y portadas Nano Banana)
                        if (isset($otherCo['pressReleases']) && is_array($otherCo['pressReleases'])) {
                            $incCo['pressReleases'] = is_array($incCo['pressReleases'] ?? null) ? $incCo['pressReleases'] : [];
                            $getPrTs = function ($p) {
                                return is_array($p) ? max(parseMsTimestamp($p['updatedAt'] ?? 0), parseMsTimestamp($p['returnedAt'] ?? 0), parseMsTimestamp($p['publishedAt'] ?? 0), parseMsTimestamp($p['ceoValidatedAt'] ?? 0)) : 0;
                            };
                            foreach ($otherCo['pressReleases'] as $ph => $sPr) {
                                if (!is_array($sPr)) continue;
                                $lPr = $incCo['pressReleases'][$ph] ?? null;
                                if (!$lPr || $getPrTs($sPr) > $getPrTs($lPr) || (($sPr['status'] ?? '') === 'RETURNED' && $getPrTs($sPr) >= $getPrTs($lPr))) {
                                    $incCo['pressReleases'][$ph] = $sPr;
                                }
                            }
                        }

                        // Proteger nameChangeRequest (DOC_1) con el estado autoritativo de servidor (acciones atómicas)
                        $srvNcr = (isset($otherCo['nameChangeRequest']) && is_array($otherCo['nameChangeRequest'])) ? $otherCo['nameChangeRequest'] : null;
                        if ($srvNcr !== null) {
                            $incCo['nameChangeRequest'] = $srvNcr;
                        } else {
                            unset($incCo['nameChangeRequest']);
                        }

                        $srvBrandApp = (isset($otherCo['brandApproval']) && is_array($otherCo['brandApproval'])) ? $otherCo['brandApproval'] : null;
                        $sBrandTs = max((int)($otherCo['brandUpdatedAt'] ?? 0), (int)($otherCo['brandApproval']['updatedAt'] ?? 0));
                        $lBrandTs = max((int)($incCo['brandUpdatedAt'] ?? 0), (int)($incCo['brandApproval']['updatedAt'] ?? 0));
                        if (isset($incCo['brandApproval']) && is_array($incCo['brandApproval'])) {
                            $lBrSt = (string)($incCo['brandApproval']['status'] ?? '');
                            $sBrSt = $srvBrandApp ? (string)($srvBrandApp['status'] ?? '') : '';
                            if (in_array($lBrSt, ['APROBADO', 'APROBADA', 'RECHAZADO', 'DENEGADA'], true) && $lBrSt !== $sBrSt) {
                                if ($srvBrandApp !== null) $incCo['brandApproval'] = $srvBrandApp;
                                else unset($incCo['brandApproval']);
                            } elseif ($srvBrandApp && $sBrandTs >= $lBrandTs) {
                                $incCo['brandApproval'] = $srvBrandApp;
                            }
                        } elseif ($srvBrandApp !== null) {
                            $incCo['brandApproval'] = $srvBrandApp;
                        }

                        // Proteger Solicitudes I+D (DOC_13)
                        $spMap = [];
                        $srvSpById = [];
                        foreach (($otherCo['specialItemRequests'] ?? []) as $sSp) {
                            if (is_array($sSp) && !empty($sSp['id'])) {
                                $srvSpById[(string)$sSp['id']] = $sSp;
                                $spMap[(string)$sSp['id']] = $sSp;
                            }
                        }
                        $getSpTs2 = function ($r) {
                            return max((int)($r['resolvedAt'] ?? 0), (int)($r['updatedAt'] ?? 0), (int)($r['resubmittedAt'] ?? 0), (int)($r['rejectedAt'] ?? 0), (int)($r['approvedAt'] ?? 0), (int)($r['createdAt'] ?? 0));
                        };
                        foreach (($incCo['specialItemRequests'] ?? []) as $sp) {
                            if (!is_array($sp) || empty($sp['id'])) continue;
                            $spId = (string)$sp['id'];
                            if (!isValidEntityIdServer($spId)) continue;
                            $spUrl = trim((string)($sp['driveUrl'] ?? ''));
                            if ($spUrl !== '' && !isValidDriveUrlServer($spUrl)) continue;
                            $srvSpMatch = $srvSpById[$spId] ?? null;
                            if ($srvSpMatch && in_array((string)($srvSpMatch['status'] ?? ''), ['APROBADO', 'APROBADA', 'RECHAZADO', 'DENEGADA'], true)) {
                                continue;
                            }
                            if ($stuEffRole !== 'CEO') {
                                if ($srvSpMatch && in_array((string)($srvSpMatch['status'] ?? ''), ['PENDIENTE_COORDINACION'], true)) {
                                    continue;
                                }
                                $sp['status'] = 'PENDIENTE_CEO';
                                unset($sp['approvedByCEO'], $sp['approvedAt'], $sp['denialReason']);
                            } else {
                                if (in_array((string)($sp['status'] ?? ''), ['APROBADO', 'APROBADA', 'RECHAZADO', 'DENEGADA'], true)) {
                                    $sp['status'] = $srvSpMatch ? (string)($srvSpMatch['status'] ?? 'PENDIENTE_CEO') : 'PENDIENTE_CEO';
                                }
                                unset($sp['denialReason']);
                            }
                            if (!$srvSpMatch || $getSpTs2($sp) > $getSpTs2($srvSpMatch)) {
                                $spMap[$spId] = $sp;
                            }
                        }
                        $incCo['specialItemRequests'] = array_values($spMap);

                        // Proteger meetingMinutes: validar id y URL Drive
                        if (isset($incCo['meetingMinutes']) && is_array($incCo['meetingMinutes'])) {
                            $srvMinutes = is_array($otherCo['meetingMinutes'] ?? null) ? $otherCo['meetingMinutes'] : [];
                            $minMap = [];
                            foreach ($srvMinutes as $smm) {
                                if (is_array($smm) && !empty($smm['id']) && isValidEntityIdServer((string)$smm['id'])) {
                                    $minMap[(string)$smm['id']] = $smm;
                                }
                            }
                            if ($stuEffRole === 'CEO') {
                                foreach ($incCo['meetingMinutes'] as $imm) {
                                    if (!is_array($imm) || empty($imm['id'])) continue;
                                    $mmId = (string)$imm['id'];
                                    if (!isValidEntityIdServer($mmId)) continue;
                                    $mmUrl = trim((string)($imm['driveUrl'] ?? ''));
                                    if ($mmUrl === '' || !isValidDriveUrlServer($mmUrl)) continue;
                                    if (!isset($minMap[$mmId])) $minMap[$mmId] = $imm;
                                }
                            }
                            $incCo['meetingMinutes'] = array_values($minMap);
                        }

                        // Proteger votingMotions: preservar cerradas y unir votos sin sobrescribir votos de otros roles
                        $srvMotions = is_array($otherCo['votingMotions'] ?? null) ? $otherCo['votingMotions'] : [];
                        $incMotions = is_array($incCo['votingMotions'] ?? null) ? $incCo['votingMotions'] : [];
                        $motMap = [];
                        foreach ($srvMotions as $sm) {
                            if (is_array($sm) && !empty($sm['id'])) $motMap[(string)$sm['id']] = $sm;
                        }
                        foreach ($incMotions as $im) {
                            if (!is_array($im) || empty($im['id'])) continue;
                            $mid = (string)$im['id'];
                            if (!isValidEntityIdServer($mid)) continue;
                            $smMatch = $motMap[$mid] ?? null;
                            if ($smMatch) {
                                if (($smMatch['status'] ?? '') === 'CERRADA') continue;
                                $sVotes = is_array($smMatch['votes'] ?? null) ? $smMatch['votes'] : [];
                                $iVotes = is_array($im['votes'] ?? null) ? $im['votes'] : [];
                                $mergedVotes = $sVotes;
                                if ($stuRawRole !== '' && isset($iVotes[$stuRawRole]) && !isset($sVotes[$stuRawRole])) {
                                    if (in_array($iVotes[$stuRawRole], ['A_FAVOR', 'EN_CONTRA', 'NO_ESTOY_SEGURO'], true)) {
                                        $mergedVotes[$stuRawRole] = $iVotes[$stuRawRole];
                                    }
                                }
                                $smMatch['votes'] = $mergedVotes;
                                $y = 0;
                                $n = 0;
                                foreach ($mergedVotes as $vVal) {
                                    if ($vVal === 'A_FAVOR') $y++;
                                    elseif ($vVal === 'EN_CONTRA') $n++;
                                }
                                if (($im['status'] ?? '') === 'CERRADA' && count($mergedVotes) > 0) {
                                    if ($y === $n) {
                                        if ($stuRawRole === 'CEO' && in_array($im['result'] ?? '', ['APROBADA', 'RECHAZADA'], true)) {
                                            $smMatch['status'] = 'CERRADA';
                                            $smMatch['result'] = $im['result'];
                                        }
                                    } elseif ($stuEffRole === 'CEO') {
                                        $smMatch['status'] = 'CERRADA';
                                        $smMatch['result'] = ($y > $n) ? 'APROBADA' : 'RECHAZADA';
                                    }
                                }
                                $smMatch['updatedAt'] = max((int)($smMatch['updatedAt'] ?? 0), (int)($im['updatedAt'] ?? 0));
                                $motMap[$mid] = $smMatch;
                            } else {
                                $motDriveUrl = trim((string)($im['driveUrl'] ?? ''));
                                if ($motDriveUrl === '' || !isValidDriveUrlServer($motDriveUrl)) continue;
                                $allowedMotionTypesServer = [
                                    'DISCREPANCIA_DEPT' => '[DISCREPANCIA] Discrepancia de criterio entre departamentos',
                                    'CONSULTA_EQUIPO' => '[CONSULTA] Consulta general al equipo para toma de decisión',
                                    'PROPUESTA_ALTERNATIVA' => '[ALTERNATIVA] Propuesta alternativa de diseño, presupuesto o enfoque',
                                    'MODIFICAR_HOJA_RUTA' => '[HOJA DE RUTA] Modificación de la hoja de ruta o plazos internos',
                                    'IDEA_DEBATIR' => '[IDEA A DEBATIR] Nueva propuesta o mejora para debatir en asamblea',
                                    'REPARTO_TAREAS' => '[ORGANIZACIÓN] Reajuste o apoyo en el reparto de tareas interdepartamentales',
                                    'SOLICITUD_MEDIACION' => '[MEDIACIÓN] Solicitud de orientación o mediación al equipo docente',
                                    'CESE_RELEVO' => '[CESE/RELEVO] Cese o redistribución de rol por inactividad',
                                    'REORGANIZACION_PINS' => '[REORGANIZACIÓN] Reestructuración de cargos y PINs',
                                    'PACTO_SOCIOS' => '[CONVIVENCIA] Vulneración del Pacto de Socios',
                                    'MEDIACION_DOCENTE' => '[MEDIACIÓN] Solicitud formal de mediación docente',
                                    'AUDITORIA_FINANZAS' => '[AUDITORÍA] Petición de intervención a Tesorería',
                                    'REPARTO_TRABAJO' => '[REPARTO] Reasignación urgente de cargas de trabajo',
                                    'JUNTA_GENERAL' => '[EXTRAORDINARIA] Convocatoria de Junta General de Socios'
                                ];
                                $mTypeKey = strtoupper(trim((string)($im['motionTypeId'] ?? '')));
                                $mRawTitle = trim((string)($im['title'] ?? ''));
                                if (isset($allowedMotionTypesServer[$mTypeKey])) {
                                    $canonTitle = $allowedMotionTypesServer[$mTypeKey];
                                } else {
                                    $foundKey = array_search($mRawTitle, $allowedMotionTypesServer, true);
                                    if ($foundKey === false) continue;
                                    $mTypeKey = (string)$foundKey;
                                    $canonTitle = $allowedMotionTypesServer[$mTypeKey];
                                }
                                $cleanVotes = [];
                                $iVotesNew = is_array($im['votes'] ?? null) ? $im['votes'] : [];
                                if ($stuRawRole !== '' && isset($iVotesNew[$stuRawRole]) && in_array($iVotesNew[$stuRawRole], ['A_FAVOR', 'EN_CONTRA', 'NO_ESTOY_SEGURO'], true)) {
                                    $cleanVotes[$stuRawRole] = $iVotesNew[$stuRawRole];
                                }
                                $motMap[$mid] = [
                                    'id' => $mid,
                                    'title' => $canonTitle,
                                    'motionTypeId' => $mTypeKey,
                                    'driveUrl' => $motDriveUrl,
                                    'authorRole' => $stuEffRole,
                                    'submittedBy' => $stuRawRole,
                                    'date' => substr(trim((string)($im['date'] ?? date('d/m/Y, H:i:s'))), 0, 40),
                                    'status' => 'ABIERTA',
                                    'votes' => $cleanVotes,
                                    'updatedAt' => (int)($im['updatedAt'] ?? $srvNowStudentMs)
                                ];
                            }
                        }
                        $incCo['votingMotions'] = array_values($motMap);

                        // Unión LWW de notifications por ID (preservando avisos creados por servidor/docente)
                        $srvNotifs = is_array($otherCo['notifications'] ?? null) ? $otherCo['notifications'] : [];
                        $incNotifs = is_array($incCo['notifications'] ?? null) ? $incCo['notifications'] : [];
                        $ntfMap = [];
                        foreach ($srvNotifs as $sn) {
                            if (is_array($sn) && !empty($sn['id'])) $ntfMap[(string)$sn['id']] = $sn;
                        }
                        foreach ($incNotifs as $in) {
                            if (!is_array($in) || empty($in['id'])) continue;
                            $nid = (string)$in['id'];
                            if (!isValidEntityIdServer($nid)) continue;
                            if (isset($ntfMap[$nid])) {
                                $ntfMap[$nid]['read'] = !empty($ntfMap[$nid]['read']) || !empty($in['read']);
                                if (isset($ntfMap[$nid]['readBy']) || isset($in['readBy'])) {
                                    $rbS = is_array($ntfMap[$nid]['readBy'] ?? null) ? $ntfMap[$nid]['readBy'] : [];
                                    $rbI = is_array($in['readBy'] ?? null) ? $in['readBy'] : [];
                                    $ntfMap[$nid]['readBy'] = array_merge($rbS, $rbI);
                                }
                            } else {
                                $ntfMap[$nid] = $in;
                            }
                        }
                        $dismissSetStu = array_flip($payload['dismissedNotificationIds']);
                        $incCo['notifications'] = array_values(array_filter(array_slice(array_values($ntfMap), 0, 150), function ($nt) use ($dismissSetStu) {
                            return is_array($nt) && !isset($dismissSetStu[(string)($nt['id'] ?? '')]);
                        }));

                        syncCompanyLenDeliverablesServer($incCo, (string)$studentCoId);
                        unset($incCo);
                    }

                    // b2bMarket y b2bContracts son 100% solo lectura para alumnos en POST /api/state (mutación atómica vía /api/b2b/action)
                    $payload['b2bMarket'] = is_array($currentState['b2bMarket'] ?? null) ? $currentState['b2bMarket'] : [];
                    $payload['b2bContracts'] = is_array($currentState['b2bContracts'] ?? null) ? $currentState['b2bContracts'] : [];
                }
            } else {
                $teacherRoleGlobal = strtoupper(trim((string)($auth['role'] ?? '')));
                if (!$isCoord) {
                    foreach (['catalog', 'deletedCatalogIds', 'deletedCompanyIds', 'b2bMarket', 'b2bContracts', 'pendingCustom', 'deletedPendingCustomIds', 'deletedSuggestionIds', 'deletedNewsIds', 'deletedOfficialNewsIds', 'news', 'printEditions', 'printAdLibrary', 'officialNews', 'realCompanyLogos', 'securityIncidents', 'telemetry'] as $coordOnlyGlobalKey) {
                        if (array_key_exists($coordOnlyGlobalKey, $currentState)) {
                            $payload[$coordOnlyGlobalKey] = $currentState[$coordOnlyGlobalKey];
                        } else {
                            unset($payload[$coordOnlyGlobalKey]);
                        }
                    }
                    if ($teacherRoleGlobal !== 'LEN' && $teacherRoleGlobal !== 'DOCENTE') {
                        if (array_key_exists('pressReleases', $currentState)) {
                            $payload['pressReleases'] = $currentState['pressReleases'];
                        } else {
                            unset($payload['pressReleases']);
                        }
                    } else {
                        $payload['pressReleases'] = mergeCompanyArraysLWWServer(
                            is_array($currentState['pressReleases'] ?? null) ? $currentState['pressReleases'] : [],
                            is_array($payload['pressReleases'] ?? null) ? $payload['pressReleases'] : [],
                            ['updatedAt', 'returnedAt', 'publishedAt', 'ceoValidatedAt'],
                            true
                        );
                    }
                    // Docentes de materia no pueden borrar ni pisar el buzón de Coordinación; solo añadir consultas propias nuevas
                    $delSuggSetT = array_flip(array_map('strval', is_array($payload['deletedSuggestionIds'] ?? null) ? $payload['deletedSuggestionIds'] : []));
                    $currSuggsT = is_array($currentState['suggestionsToAlex'] ?? null) ? $currentState['suggestionsToAlex'] : [];
                    $incSuggsT = is_array($payload['suggestionsToAlex'] ?? null) ? $payload['suggestionsToAlex'] : [];
                    $mergedSuggsT = [];
                    foreach ($currSuggsT as $csT) {
                        if (!is_array($csT)) continue;
                        $csId = (string)($csT['id'] ?? '');
                        if ($csId === '' || isset($delSuggSetT[$csId])) continue;
                        $mergedSuggsT[$csId] = $csT;
                    }
                    foreach ($incSuggsT as $isT) {
                        if (!is_array($isT)) continue;
                        $isId = (string)($isT['id'] ?? '');
                        if ($isId === '' || isset($delSuggSetT[$isId]) || isset($mergedSuggsT[$isId])) continue;
                        if (strtoupper((string)($isT['coId'] ?? '')) === 'DOCENTE') {
                            $mergedSuggsT[$isId] = $isT;
                        }
                    }
                    $payload['suggestionsToAlex'] = array_values($mergedSuggsT);
                } else {
                    // Unión LWW por ID en globales para Coordinación (evita pisar cambios entre COORD_ALEX / COORD_MARIO o con alumnos)
                    $payload['suggestionsToAlex'] = mergeCompanyArraysLWWServer(
                        is_array($currentState['suggestionsToAlex'] ?? null) ? $currentState['suggestionsToAlex'] : [],
                        is_array($payload['suggestionsToAlex'] ?? null) ? $payload['suggestionsToAlex'] : [],
                        ['updatedAt', 'resolvedAt', 'timestamp'],
                        true
                    );
                    $payload['pendingCustom'] = mergeCompanyArraysLWWServer(
                        is_array($currentState['pendingCustom'] ?? null) ? $currentState['pendingCustom'] : [],
                        is_array($payload['pendingCustom'] ?? null) ? $payload['pendingCustom'] : [],
                        ['updatedAt', 'resolvedAt', 'createdAt', 'timestamp'],
                        true
                    );
                    $payload['b2bMarket'] = mergeCompanyArraysLWWServer(
                        is_array($currentState['b2bMarket'] ?? null) ? $currentState['b2bMarket'] : [],
                        is_array($payload['b2bMarket'] ?? null) ? $payload['b2bMarket'] : [],
                        ['updatedAt', 'approvedAt', 'createdAt', 'timestamp'],
                        true
                    );
                    $payload['b2bContracts'] = mergeCompanyArraysLWWServer(
                        is_array($currentState['b2bContracts'] ?? null) ? $currentState['b2bContracts'] : [],
                        is_array($payload['b2bContracts'] ?? null) ? $payload['b2bContracts'] : [],
                        ['updatedAt', 'resolvedAt', 'createdAt', 'timestamp'],
                        true
                    );
                    $payload['securityIncidents'] = mergeCompanyArraysLWWServer(
                        is_array($currentState['securityIncidents'] ?? null) ? $currentState['securityIncidents'] : [],
                        is_array($payload['securityIncidents'] ?? null) ? $payload['securityIncidents'] : [],
                        ['updatedAt', 'resolvedAt', 'timestamp'],
                        true
                    );
                    $payload['pressReleases'] = mergeCompanyArraysLWWServer(
                        is_array($currentState['pressReleases'] ?? null) ? $currentState['pressReleases'] : [],
                        is_array($payload['pressReleases'] ?? null) ? $payload['pressReleases'] : [],
                        ['updatedAt', 'returnedAt', 'publishedAt', 'ceoValidatedAt'],
                        true
                    );
                }
                // Filtrar borrados definitivos de catálogo, solicitudes especiales y buzón en guardados docentes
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
                if (is_array($payload['suggestionsToAlex'] ?? null)) {
                    $delSuggSet = !empty($payload['deletedSuggestionIds']) ? array_flip($payload['deletedSuggestionIds']) : [];
                    $payload['suggestionsToAlex'] = array_values(array_filter($payload['suggestionsToAlex'], function ($it) use ($delSuggSet) {
                        if (!is_array($it)) return false;
                        $sid = (string)($it['id'] ?? '');
                        return $sid !== '' && !isset($delSuggSet[$sid]);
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
            // Preservar siempre historial oficial de dividendos y Duelos asignados en servidor
            if (!empty($currentState['dividendHistory']['phase2']['distributedAt'])) {
                $payload['dividendHistory'] = is_array($payload['dividendHistory'] ?? null) ? $payload['dividendHistory'] : [];
                $payload['dividendHistory']['phase2'] = $currentState['dividendHistory']['phase2'];
            }
            if (!$isRestoreBackup) {
                $payload['duels'] = normalizeDuelsStateServer($currentState['duels'] ?? []);
            } else {
                $payload['duels'] = normalizeDuelsStateServer($payload['duels'] ?? []);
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
                    if (!is_array($t)) {
                        unset($payload['config']['teachers'][$tk]);
                        continue;
                    }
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
                unset($t);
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
                    : $incDeadlines;
                foreach ($mergedSched as $dKey => $sItem) {
                    if (!empty($sItem['deadline'])) {
                        $mergedDeadlines[$dKey] = $sItem['deadline'];
                    } elseif ($incCfgUpdated >= $currCfgUpdated) {
                        unset($mergedDeadlines[$dKey]);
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

                // Protección exclusiva de Coordinación para config.featureFlags, leagueWeights, currentPhase y medalsMinPhase
                if (!$isCoord) {
                    if (isset($currCfg['featureFlags'])) $incCfg['featureFlags'] = $currCfg['featureFlags'];
                    if (isset($currCfg['featureFlagsUpdatedAt'])) $incCfg['featureFlagsUpdatedAt'] = $currCfg['featureFlagsUpdatedAt'];
                    if (array_key_exists('duelWindows', $currCfg)) $incCfg['duelWindows'] = $currCfg['duelWindows'];
                    else unset($incCfg['duelWindows']);
                    if (array_key_exists('duelWindowsUpdatedAt', $currCfg)) $incCfg['duelWindowsUpdatedAt'] = $currCfg['duelWindowsUpdatedAt'];
                    else unset($incCfg['duelWindowsUpdatedAt']);
                    if (isset($currCfg['leagueWeights'])) $incCfg['leagueWeights'] = $currCfg['leagueWeights'];
                    if (array_key_exists('currentPhase', $currCfg)) $incCfg['currentPhase'] = $currCfg['currentPhase'];
                    else unset($incCfg['currentPhase']);
                    if (array_key_exists('currentPhaseUpdatedAt', $currCfg)) $incCfg['currentPhaseUpdatedAt'] = $currCfg['currentPhaseUpdatedAt'];
                    else unset($incCfg['currentPhaseUpdatedAt']);
                    if (array_key_exists('phaseSchedule', $currCfg)) $incCfg['phaseSchedule'] = $currCfg['phaseSchedule'];
                    else unset($incCfg['phaseSchedule']);
                    if (array_key_exists('phaseScheduleUpdatedAt', $currCfg)) $incCfg['phaseScheduleUpdatedAt'] = $currCfg['phaseScheduleUpdatedAt'];
                    else unset($incCfg['phaseScheduleUpdatedAt']);
                    if (array_key_exists('medalsMinPhase', $currCfg)) $incCfg['medalsMinPhase'] = $currCfg['medalsMinPhase'];
                    else unset($incCfg['medalsMinPhase']);
                    if (array_key_exists('medalsMinPhaseUpdatedAt', $currCfg)) $incCfg['medalsMinPhaseUpdatedAt'] = $currCfg['medalsMinPhaseUpdatedAt'];
                    else unset($incCfg['medalsMinPhaseUpdatedAt']);
                    if (array_key_exists('welcomeModalMode', $currCfg)) $incCfg['welcomeModalMode'] = $currCfg['welcomeModalMode'];
                    else unset($incCfg['welcomeModalMode']);
                    if (array_key_exists('welcomeModalModeUpdatedAt', $currCfg)) $incCfg['welcomeModalModeUpdatedAt'] = $currCfg['welcomeModalModeUpdatedAt'];
                    else unset($incCfg['welcomeModalModeUpdatedAt']);
                } else {
                    $srvFfUpd = (int)($currCfg['featureFlagsUpdatedAt'] ?? 0);
                    $incFfUpd = (int)($incCfg['featureFlagsUpdatedAt'] ?? 0);
                    if ($srvFfUpd > 0 && $incFfUpd < $srvFfUpd) {
                        $incCfg['featureFlags'] = $currCfg['featureFlags'];
                        $incCfg['featureFlagsUpdatedAt'] = $srvFfUpd;
                    } else {
                        $incCfg['featureFlags'] = normalizeFeatureFlagsServer($incCfg['featureFlags'] ?? null, is_array($currCfg['featureFlags'] ?? null) ? $currCfg['featureFlags'] : null);
                        if ($incFfUpd > 0) $incCfg['featureFlagsUpdatedAt'] = $incFfUpd;
                    }
                    if (!is_array($incCfg['leagueWeights'] ?? null)) {
                        $incCfg['leagueWeights'] = is_array($currCfg['leagueWeights'] ?? null) ? $currCfg['leagueWeights'] : ['tech' => 25, 'econ' => 20, 'academic' => 20, 'brand' => 15, 'culture' => 20, 'sanctionCap' => 15];
                    }
                    $srvDwUpd = (int)($currCfg['duelWindowsUpdatedAt'] ?? 0);
                    $incDwUpd = (int)($incCfg['duelWindowsUpdatedAt'] ?? 0);
                    if ($srvDwUpd > 0 && $incDwUpd < $srvDwUpd) {
                        if (array_key_exists('duelWindows', $currCfg)) $incCfg['duelWindows'] = $currCfg['duelWindows'];
                        $incCfg['duelWindowsUpdatedAt'] = $srvDwUpd;
                    } else {
                        $incCfg['duelWindows'] = normalizeDuelWindowsServer($incCfg['duelWindows'] ?? ($currCfg['duelWindows'] ?? []));
                        if ($incDwUpd > 0) $incCfg['duelWindowsUpdatedAt'] = $incDwUpd;
                    }
                    $srvCpUpd = (int)($currCfg['currentPhaseUpdatedAt'] ?? 0);
                    $incCpUpd = (int)($incCfg['currentPhaseUpdatedAt'] ?? 0);
                    if ($srvCpUpd > 0 && $incCpUpd < $srvCpUpd) {
                        if (array_key_exists('currentPhase', $currCfg)) $incCfg['currentPhase'] = $currCfg['currentPhase'];
                        else unset($incCfg['currentPhase']);
                        $incCfg['currentPhaseUpdatedAt'] = $srvCpUpd;
                    }
                    $srvPsUpd = (int)($currCfg['phaseScheduleUpdatedAt'] ?? 0);
                    $incPsUpd = (int)($incCfg['phaseScheduleUpdatedAt'] ?? 0);
                    if ($srvPsUpd > 0 && $incPsUpd < $srvPsUpd) {
                        if (array_key_exists('phaseSchedule', $currCfg)) $incCfg['phaseSchedule'] = $currCfg['phaseSchedule'];
                        else unset($incCfg['phaseSchedule']);
                        $incCfg['phaseScheduleUpdatedAt'] = $srvPsUpd;
                    }
                    $srvMpUpd = (int)($currCfg['medalsMinPhaseUpdatedAt'] ?? 0);
                    $incMpUpd = (int)($incCfg['medalsMinPhaseUpdatedAt'] ?? 0);
                    if ($srvMpUpd > 0 && $incMpUpd < $srvMpUpd) {
                        if (array_key_exists('medalsMinPhase', $currCfg)) $incCfg['medalsMinPhase'] = $currCfg['medalsMinPhase'];
                        else unset($incCfg['medalsMinPhase']);
                        $incCfg['medalsMinPhaseUpdatedAt'] = $srvMpUpd;
                    }
                    $srvWmUpd = (int)($currCfg['welcomeModalModeUpdatedAt'] ?? 0);
                    $incWmUpd = (int)($incCfg['welcomeModalModeUpdatedAt'] ?? 0);
                    if ($srvWmUpd > 0 && $incWmUpd < $srvWmUpd) {
                        if (array_key_exists('welcomeModalMode', $currCfg)) $incCfg['welcomeModalMode'] = $currCfg['welcomeModalMode'];
                        else unset($incCfg['welcomeModalMode']);
                        $incCfg['welcomeModalModeUpdatedAt'] = $srvWmUpd;
                    } else {
                        $validWm = ['always', 'once', 'off'];
                        $fallbackWm = is_string($currCfg['welcomeModalMode'] ?? null) ? strtolower(trim($currCfg['welcomeModalMode'])) : 'always';
                        $fallbackWm = in_array($fallbackWm, $validWm, true) ? $fallbackWm : 'always';
                        $candWm = is_string($incCfg['welcomeModalMode'] ?? null) ? strtolower(trim($incCfg['welcomeModalMode'])) : $fallbackWm;
                        $incCfg['welcomeModalMode'] = in_array($candWm, $validWm, true) ? $candWm : $fallbackWm;
                        if ($incWmUpd > 0) $incCfg['welcomeModalModeUpdatedAt'] = $incWmUpd;
                    }
                }

                // Protección de subjectWeights (exclusivo Coordinación + LWW) y subjectRubrics (RBAC por asignatura + LWW)
                if (!$isCoord) {
                    if (array_key_exists('subjectWeights', $currCfg)) $incCfg['subjectWeights'] = $currCfg['subjectWeights'];
                    else unset($incCfg['subjectWeights']);
                    if (array_key_exists('subjectWeightsUpdatedAt', $currCfg)) $incCfg['subjectWeightsUpdatedAt'] = $currCfg['subjectWeightsUpdatedAt'];
                    else unset($incCfg['subjectWeightsUpdatedAt']);
                } else {
                    $srvSwUpd = (int)($currCfg['subjectWeightsUpdatedAt'] ?? 0);
                    $incSwUpd = (int)($incCfg['subjectWeightsUpdatedAt'] ?? 0);
                    if ($srvSwUpd > 0 && $incSwUpd < $srvSwUpd && isset($currCfg['subjectWeights'])) {
                        $incCfg['subjectWeights'] = $currCfg['subjectWeights'];
                        $incCfg['subjectWeightsUpdatedAt'] = $srvSwUpd;
                    }
                    $srvAnnUpd = (int)($currCfg['phaseAnnouncement']['updatedAt'] ?? 0);
                    $incAnnUpd = (int)($incCfg['phaseAnnouncement']['updatedAt'] ?? 0);
                    if ($srvAnnUpd > 0 && $incAnnUpd < $srvAnnUpd && isset($currCfg['phaseAnnouncement'])) {
                        $incCfg['phaseAnnouncement'] = $currCfg['phaseAnnouncement'];
                    }
                }
                $currSubjRubrics = (isset($currCfg['subjectRubrics']) && is_array($currCfg['subjectRubrics'])) ? $currCfg['subjectRubrics'] : [];
                $incSubjRubrics = (isset($incCfg['subjectRubrics']) && is_array($incCfg['subjectRubrics'])) ? $incCfg['subjectRubrics'] : [];
                $currSrUpdMap = (isset($currCfg['subjectRubricsUpdatedAt']) && is_array($currCfg['subjectRubricsUpdatedAt'])) ? $currCfg['subjectRubricsUpdatedAt'] : [];
                $incSrUpdMap = (isset($incCfg['subjectRubricsUpdatedAt']) && is_array($incCfg['subjectRubricsUpdatedAt'])) ? $incCfg['subjectRubricsUpdatedAt'] : [];
                $teacherRoleUpperSr = strtoupper(trim((string)($auth['role'] ?? '')));
                $mergedSubjRubrics = $currSubjRubrics;
                $mergedSrUpdMap = $currSrUpdMap;
                foreach (['FYQ', 'LYE', 'LEN', 'ECO', 'MAT', 'ING'] as $srSubj) {
                    if (!array_key_exists($srSubj, $incSubjRubrics)) continue;
                    if (!$isCoord && $teacherRoleUpperSr !== 'DOCENTE' && $teacherRoleUpperSr !== $srSubj) continue;
                    $sSrTs = (int)($currSrUpdMap[$srSubj] ?? 0);
                    $iSrTs = (int)($incSrUpdMap[$srSubj] ?? 0);
                    if ($iSrTs >= $sSrTs) {
                        $mergedSubjRubrics[$srSubj] = is_string($incSubjRubrics[$srSubj]) ? trim($incSubjRubrics[$srSubj]) : '';
                        if ($iSrTs > 0) $mergedSrUpdMap[$srSubj] = $iSrTs;
                    }
                }
                if (!empty($mergedSubjRubrics)) $incCfg['subjectRubrics'] = $mergedSubjRubrics;
                if (!empty($mergedSrUpdMap)) $incCfg['subjectRubricsUpdatedAt'] = $mergedSrUpdMap;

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
                            $wPctMerge = max(0, min(100, (float)($it['weightPct'] ?? 0)));
                            $cleanItems[] = array_merge([
                                'id' => substr(preg_replace('/[^a-zA-Z0-9_-]/', '', (string)($it['id'] ?? ('it_' . ($idx + 1)))), 0, 32) ?: ('it_' . ($idx + 1)),
                                'title' => $safeSlice(trim((string)($it['title'] ?? '')), 120),
                                'weightPct' => $wPctMerge,
                                'isBonus' => !empty($it['isBonus']),
                                'bonusMaxPts' => max(0, min(10, (float)($it['bonusMaxPts'] ?? 1))),
                                'levels' => [
                                    'l1' => $safeSlice(trim((string)($lv['l1'] ?? '')), 400),
                                    'l2' => $safeSlice(trim((string)($lv['l2'] ?? '')), 400),
                                    'l3' => $safeSlice(trim((string)($lv['l3'] ?? '')), 400),
                                    'l4' => $safeSlice(trim((string)($lv['l4'] ?? '')), 400),
                                ]
                            ], sanitizeStructuredRubricExtrasServer($it, $safeSlice, $wPctMerge));
                        }
                        $mergedRubricEntry = [
                            'version' => max(1, (int)($iRub['version'] ?? 1)),
                            'title' => $safeSlice(trim((string)($iRub['title'] ?? '')), 140),
                            'updatedAt' => $iRubUpd > 0 ? $iRubUpd : (int)(microtime(true) * 1000),
                            'updatedBy' => substr(trim((string)($iRub['updatedBy'] ?? $teacherRoleUpper)), 0, 32),
                            'items' => $cleanItems
                        ];
                        $mergedScale = sanitizeStructuredRubricScaleServer($iRub['globalScale'] ?? null, $safeSlice);
                        if ($mergedScale !== null) {
                            $mergedRubricEntry['globalScale'] = $mergedScale;
                        }
                        $mergedRubrics[$rKey] = $mergedRubricEntry;
                    }
                }
                $incCfg['structuredRubrics'] = $mergedRubrics;

                $incCfg['updatedAt'] = max($currCfgUpdated, $incCfgUpdated);
                if (!$isCoord) {
                    // Docentes no pueden alterar claves globales de config fuera de sus rúbricas/cronograma (nunca teachers)
                    $teacherCfgAllowed = ['deliverableSchedule', 'deadlines', 'scheduleBaselineVersion', 'guidelines', 'subjectRubrics', 'subjectRubricsUpdatedAt', 'structuredRubrics', 'updatedAt'];
                    $preservedCfg = $currCfg;
                    foreach ($teacherCfgAllowed as $allowedCfgKey) {
                        if (array_key_exists($allowedCfgKey, $incCfg)) {
                            $preservedCfg[$allowedCfgKey] = $incCfg[$allowedCfgKey];
                        }
                    }
                    $incCfg = $preservedCfg;
                }
                $payload['config'] = $incCfg;
            }

            // Manejo de deletedCompanyIds (Lista negra persistente de startups eliminadas; purga incondicional cuando !$isRestoreBackup)
            if (!$isRestoreBackup) {
                $allDeletedCompanyIds = !$isCoord
                    ? (is_array($currentState['deletedCompanyIds'] ?? null) ? array_values(array_unique(array_map('strval', $currentState['deletedCompanyIds']))) : [])
                    : array_values(array_unique(array_map('strval', array_merge(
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
                    if ($isCoord) {
                        try {
                            $pdo->prepare("DELETE FROM company_state WHERE company_id = :cid")->execute([':cid' => $delCid]);
                        } catch (\Exception $e) {}
                        try {
                            $pdo->prepare("DELETE FROM bitacora_ia_urls WHERE company_id = :cid")->execute([':cid' => $delCid]);
                        } catch (\Exception $e) {}
                        try {
                            $pdo->prepare("DELETE FROM orbita_reads WHERE company_id = :cid")->execute([':cid' => $delCid]);
                        } catch (\Exception $e) {}
                    }
                }
                if (!empty($allDeletedCompanyIds)) {
                    $delCoSetGlobal = array_flip($allDeletedCompanyIds);
                    if (isset($currentState['pendingCustom']) && is_array($currentState['pendingCustom'])) {
                        $currentState['pendingCustom'] = array_values(array_filter($currentState['pendingCustom'], function ($pc) use ($delCoSetGlobal) {
                            $pcCid = (string)($pc['companyId'] ?? ($pc['coId'] ?? ''));
                            return $pcCid === '' || !isset($delCoSetGlobal[$pcCid]);
                        }));
                    }
                    if (isset($payload['pendingCustom']) && is_array($payload['pendingCustom'])) {
                        $payload['pendingCustom'] = array_values(array_filter($payload['pendingCustom'], function ($pc) use ($delCoSetGlobal) {
                            $pcCid = (string)($pc['companyId'] ?? ($pc['coId'] ?? ''));
                            return $pcCid === '' || !isset($delCoSetGlobal[$pcCid]);
                        }));
                    }
                    $nowDelB2b = (int)round(microtime(true) * 1000);
                    $allB2bContractsCheck = array_merge(
                        is_array($currentState['b2bContracts'] ?? null) ? $currentState['b2bContracts'] : [],
                        is_array($payload['b2bContracts'] ?? null) ? $payload['b2bContracts'] : []
                    );
                    $livePendingOfferIds = [];
                    $livePendingSellerKeys = [];
                    foreach ($allB2bContractsCheck as $bcLive) {
                        if (!is_array($bcLive) || (string)($bcLive['status'] ?? '') !== 'PENDIENTE_ADUANA') continue;
                        $bcBuyerLive = (string)($bcLive['buyerCoId'] ?? '');
                        $bcSellerLive = (string)($bcLive['sellerCoId'] ?? '');
                        if (isset($delCoSetGlobal[$bcBuyerLive]) || isset($delCoSetGlobal[$bcSellerLive])) continue;
                        if (!empty($bcLive['offerId'])) $livePendingOfferIds[(string)$bcLive['offerId']] = true;
                        if ($bcSellerLive !== '' && !empty($bcLive['sourceOrderKey'])) {
                            $livePendingSellerKeys[$bcSellerLive . '|' . (string)$bcLive['sourceOrderKey']] = true;
                        }
                    }
                    $offersToReopen = [];
                    foreach ($allB2bContractsCheck as $bcDead) {
                        if (!is_array($bcDead) || (string)($bcDead['status'] ?? '') !== 'PENDIENTE_ADUANA') continue;
                        $bcBuyerDead = (string)($bcDead['buyerCoId'] ?? '');
                        $bcSellerDead = (string)($bcDead['sellerCoId'] ?? '');
                        if (!isset($delCoSetGlobal[$bcBuyerDead]) || $bcSellerDead === '' || isset($delCoSetGlobal[$bcSellerDead])) continue;
                        $dOffId = (string)($bcDead['offerId'] ?? '');
                        $dSrcKey = (string)($bcDead['sourceOrderKey'] ?? '');
                        $hasLive = ($dOffId !== '' && isset($livePendingOfferIds[$dOffId]))
                            || ($dSrcKey !== '' && isset($livePendingSellerKeys[$bcSellerDead . '|' . $dSrcKey]));
                        if (!$hasLive) {
                            if ($dOffId !== '') $offersToReopen['id:' . $dOffId] = $bcSellerDead;
                            if ($dSrcKey !== '') $offersToReopen['key:' . $bcSellerDead . '|' . $dSrcKey] = $bcSellerDead;
                        }
                    }
                    $reopenedSellerKeys = [];
                    $reopenMarketArr = function (array &$mktArr) use ($delCoSetGlobal, $offersToReopen, $nowDelB2b, &$reopenedSellerKeys) {
                        foreach ($mktArr as &$bmRe) {
                            if (!is_array($bmRe) || (string)($bmRe['status'] ?? '') !== 'EN_ADUANA') continue;
                            $mSeller = (string)($bmRe['sellerCoId'] ?? '');
                            if ($mSeller === '' || isset($delCoSetGlobal[$mSeller])) continue;
                            $mBuyer = (string)($bmRe['buyerCoId'] ?? '');
                            $mId = (string)($bmRe['id'] ?? '');
                            $mSrc = (string)($bmRe['sourceOrderKey'] ?? '');
                            if (isset($delCoSetGlobal[$mBuyer]) || isset($offersToReopen['id:' . $mId]) || ($mSrc !== '' && isset($offersToReopen['key:' . $mSeller . '|' . $mSrc]))) {
                                $bmRe['status'] = 'EN_VENTA';
                                unset($bmRe['buyerCoId'], $bmRe['buyerName']);
                                $bmRe['updatedAt'] = $nowDelB2b;
                                if ($mSrc !== '') $reopenedSellerKeys[$mSeller . '|' . $mSrc] = [$mSeller, $mSrc];
                            }
                        }
                        unset($bmRe);
                    };
                    if (isset($payload['b2bMarket']) && is_array($payload['b2bMarket'])) {
                        $reopenMarketArr($payload['b2bMarket']);
                    }
                    if (isset($currentState['b2bMarket']) && is_array($currentState['b2bMarket'])) {
                        $reopenMarketArr($currentState['b2bMarket']);
                    }
                    foreach ($reopenedSellerKeys as $rsInfo) {
                        [$rsCid, $rsKey] = $rsInfo;
                        $lastDashRs = strrpos($rsKey, '-');
                        $rsOrdId = $lastDashRs !== false ? substr($rsKey, 0, $lastDashRs) : $rsKey;
                        $rsIdx = $lastDashRs !== false ? (int)substr($rsKey, $lastDashRs + 1) : -1;
                        if ($rsIdx < 0) continue;
                        $patchSellerOrders = function (array &$coArr) use ($rsOrdId, $rsIdx, $nowDelB2b): bool {
                            if (empty($coArr['orders']) || !is_array($coArr['orders'])) return false;
                            foreach ($coArr['orders'] as &$sO) {
                                if (is_array($sO) && (string)($sO['id'] ?? '') === $rsOrdId && isset($sO['items'][$rsIdx]) && is_array($sO['items'][$rsIdx])) {
                                    $sO['items'][$rsIdx]['b2bStatus'] = 'EN_VENTA';
                                    $sO['updatedAt'] = $nowDelB2b;
                                    $coArr['updatedAt'] = $nowDelB2b;
                                    return true;
                                }
                            }
                            unset($sO);
                            return false;
                        };
                        if (isset($payload['companies'][$rsCid]) && is_array($payload['companies'][$rsCid])) {
                            $patchSellerOrders($payload['companies'][$rsCid]);
                        }
                        if (isset($currentState['companies'][$rsCid]) && is_array($currentState['companies'][$rsCid])) {
                            $patchSellerOrders($currentState['companies'][$rsCid]);
                        }
                        try {
                            $csSellerStmt = $pdo->prepare("SELECT data, version FROM company_state WHERE company_id = :cid");
                            $csSellerStmt->execute([':cid' => $rsCid]);
                            $csSellerRow = $csSellerStmt->fetch();
                            $csSellerStmt->closeCursor();
                            if ($csSellerRow && !empty($csSellerRow['data'])) {
                                $csSellerData = json_decode($csSellerRow['data'], true);
                                if (is_array($csSellerData) && $patchSellerOrders($csSellerData)) {
                                    $pdo->prepare("UPDATE company_state SET data = :data, version = version + 1, updated_at = :upd WHERE company_id = :cid")
                                        ->execute([':data' => json_encode($csSellerData, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES), ':upd' => $nowDelB2b, ':cid' => $rsCid]);
                                }
                            }
                        } catch (\Exception $e) {}
                    }
                    if (isset($payload['suggestionsToAlex']) && is_array($payload['suggestionsToAlex'])) {
                        $payload['suggestionsToAlex'] = array_values(array_filter($payload['suggestionsToAlex'], function ($sg) use ($delCoSetGlobal) {
                            return is_array($sg) && !isset($delCoSetGlobal[(string)($sg['coId'] ?? '')]);
                        }));
                    }
                    if (isset($payload['b2bMarket']) && is_array($payload['b2bMarket'])) {
                        $payload['b2bMarket'] = array_values(array_filter($payload['b2bMarket'], function ($bm) use ($delCoSetGlobal) {
                            return is_array($bm) && !isset($delCoSetGlobal[(string)($bm['sellerCoId'] ?? '')]);
                        }));
                    }
                    if (isset($payload['b2bContracts']) && is_array($payload['b2bContracts'])) {
                        $payload['b2bContracts'] = array_values(array_filter($payload['b2bContracts'], function ($bc) use ($delCoSetGlobal) {
                            return is_array($bc) && !isset($delCoSetGlobal[(string)($bc['sellerCoId'] ?? '')]) && !isset($delCoSetGlobal[(string)($bc['buyerCoId'] ?? '')]);
                        }));
                    }
                    if (isset($payload['pressReleases']) && is_array($payload['pressReleases'])) {
                        $payload['pressReleases'] = array_values(array_filter($payload['pressReleases'], function ($pr) use ($delCoSetGlobal) {
                            return is_array($pr) && !isset($delCoSetGlobal[(string)($pr['authorCoId'] ?? ($pr['coId'] ?? ''))]);
                        }));
                    }
                    if (isset($payload['recordHistory']) && is_array($payload['recordHistory'])) {
                        $payload['recordHistory'] = array_values(array_filter($payload['recordHistory'], function ($rh) use ($delCoSetGlobal) {
                            return is_array($rh) && !isset($delCoSetGlobal[(string)($rh['coId'] ?? '')]);
                        }));
                    }
                }
            }

            if (!$isRestoreBackup && isset($payload['companies']) && is_array($payload['companies'])) {
                if ($isTeacher && isset($currentState['companies']) && is_array($currentState['companies'])) {
                    $delCoSetPres = !empty($allDeletedCompanyIds) ? array_flip($allDeletedCompanyIds) : [];
                    foreach ($currentState['companies'] as $existingCid => $existingCoSnap) {
                        if (!isset($payload['companies'][$existingCid]) && !isset($delCoSetPres[(string)$existingCid])) {
                            $payload['companies'][$existingCid] = $existingCoSnap;
                        }
                    }
                }
                $teacherRoleState = strtoupper(trim((string)($auth['role'] ?? '')));
                $delivOwnerMapState = getDeliverableOwnerMapServer();
                foreach ($payload['companies'] as $cid => &$co) {
                    if (!is_array($co)) {
                        unset($payload['companies'][$cid]);
                        continue;
                    }
                    $sCo = $currentState['companies'][$cid] ?? null;
                    if ($isTeacher && !$sCo) {
                        if (!$isCoord) {
                            unset($payload['companies'][$cid]);
                        }
                        continue;
                    }
                    if ($isTeacher && $sCo) {
                        $clientHasValidVault = !empty($co['authVault']) && is_array($co['authVault']) && !empty($co['authVault']['code']) && is_array($co['authVault']['roles'] ?? null);
                        $coordHasUpdatedAuth = $isCoord && $clientHasValidVault && !empty($co['authUpdatedAt']) && ((int)$co['authUpdatedAt'] > (int)($sCo['authUpdatedAt'] ?? 0));
                        if (!$coordHasUpdatedAuth) {
                            if (!empty($sCo['authVault']['code']) || !empty($sCo['authVault']['roles'])) {
                                $co['authVault'] = $sCo['authVault'];
                            } else {
                                unset($co['authVault']);
                            }
                            if (!empty($sCo['accessCode'])) $co['accessCode'] = $sCo['accessCode'];
                            else unset($co['accessCode']);
                            if (!empty($sCo['roles'])) $co['roles'] = $sCo['roles'];
                            else unset($co['roles']);
                            if (!empty($sCo['authUpdatedAt'])) $co['authUpdatedAt'] = $sCo['authUpdatedAt'];
                            else unset($co['authUpdatedAt']);
                        }
                        $clientResetNewer = $isCoord && ((int)($co['resetAt'] ?? 0) > (int)($sCo['resetAt'] ?? 0));
                        if (!$isCoord) {
                            foreach (['name', 'nameLocked', 'nameUpdatedAt', 'nameChangeRequest', 'logo', 'logoUpdatedAt', 'slogan', 'mission', 'valueProposition', 'brandStatus', 'brandApproval', 'brandUpdatedAt', 'auxRoleDept', 'classGroup', 'isTestCompany', 'sponsorAwarded', 'sponsorData', 'sponsorUpdatedAt', 'contracts', 'dividendHistory', 'duelWins', 'achievements', 'medalsCount', 'resetAt', 'initialBalance', 'orders', 'realCosts', 'bom', 'bomUpdatedAt', 'cart', 'cartUpdatedAt', 'medalsSeenByRole', 'votingMotions', 'executiveResolutions', 'meetingMinutes', 'specialItemRequests'] as $coordProtectedField) {
                                if (array_key_exists($coordProtectedField, $sCo)) {
                                    $co[$coordProtectedField] = $sCo[$coordProtectedField];
                                } else {
                                    unset($co[$coordProtectedField]);
                                }
                            }
                            // Licencia AESA solo modificable por FYQ, DOCENTE o COORD (con LWW)
                            if ($teacherRoleState !== 'FYQ' && $teacherRoleState !== 'DOCENTE') {
                                if (array_key_exists('launchLicense', $sCo)) {
                                    $co['launchLicense'] = $sCo['launchLicense'];
                                } else {
                                    unset($co['launchLicense']);
                                }
                            } elseif (!empty($sCo['launchLicense']) && is_array($sCo['launchLicense'])) {
                                $iLic = is_array($co['launchLicense'] ?? null) ? $co['launchLicense'] : null;
                                $sLicTs = max((int)($sCo['launchLicense']['updatedAt'] ?? 0), (int)($sCo['launchLicense']['approvedAt'] ?? 0), (int)($sCo['launchLicense']['rejectedAt'] ?? 0), (int)($sCo['launchLicense']['appliedAt'] ?? 0));
                                $iLicTs = $iLic ? max((int)($iLic['updatedAt'] ?? 0), (int)($iLic['approvedAt'] ?? 0), (int)($iLic['rejectedAt'] ?? 0), (int)($iLic['appliedAt'] ?? 0)) : 0;
                                if (!$iLic || $sLicTs > $iLicTs) {
                                    $co['launchLicense'] = $sCo['launchLicense'];
                                }
                            }
                            // Notas de prensa solo modificables por LEN, DOCENTE o COORD (con LWW)
                            if ($teacherRoleState !== 'LEN' && $teacherRoleState !== 'DOCENTE') {
                                if (array_key_exists('pressReleases', $sCo)) {
                                    $co['pressReleases'] = $sCo['pressReleases'];
                                } else {
                                    unset($co['pressReleases']);
                                }
                            } elseif (!empty($sCo['pressReleases']) && is_array($sCo['pressReleases'])) {
                                $co['pressReleases'] = is_array($co['pressReleases'] ?? null) ? $co['pressReleases'] : [];
                                $getPrTsT = function ($p): int {
                                    return is_array($p) ? max((int)($p['updatedAt'] ?? 0), (int)($p['returnedAt'] ?? 0), (int)($p['publishedAt'] ?? 0), (int)($p['ceoValidatedAt'] ?? 0)) : 0;
                                };
                                foreach ($sCo['pressReleases'] as $prPhT => $sPrT) {
                                    if (!is_array($sPrT)) continue;
                                    $iPrT = is_array($co['pressReleases'][$prPhT] ?? null) ? $co['pressReleases'][$prPhT] : null;
                                    if (!$iPrT || $getPrTsT($sPrT) > $getPrTsT($iPrT)) {
                                        $co['pressReleases'][$prPhT] = $sPrT;
                                    }
                                }
                            }
                            // Entregables: docentes de materia solo pueden mutar entregables de su propia asignatura (con LWW y unión history)
                            if ($teacherRoleState !== 'DOCENTE') {
                                $sDelivMap = is_array($sCo['deliverables'] ?? null) ? $sCo['deliverables'] : [];
                                $iDelivMap = is_array($co['deliverables'] ?? null) ? $co['deliverables'] : [];
                                $mergedDelivMap = $sDelivMap;
                                foreach ($iDelivMap as $dK => $dV) {
                                    $ownerSubj = strtoupper((string)($delivOwnerMapState[(string)$dK]['subject'] ?? ''));
                                    if ($ownerSubj === $teacherRoleState && is_array($dV)) {
                                        $sDMatch = is_array($sDelivMap[$dK] ?? null) ? $sDelivMap[$dK] : null;
                                        if (!$sDMatch) {
                                            $mergedDelivMap[$dK] = $dV;
                                        } else {
                                            $sDT = parseMsTimestamp($sDMatch['updatedAt'] ?? 0);
                                            $iDT = parseMsTimestamp($dV['updatedAt'] ?? 0);
                                            $winnerD = ($iDT >= $sDT) ? $dV : $sDMatch;
                                            $mHist = [];
                                            $seenH = [];
                                            foreach (array_merge(is_array($sDMatch['history'] ?? null) ? $sDMatch['history'] : [], is_array($dV['history'] ?? null) ? $dV['history'] : []) as $hIt) {
                                                if (!is_array($hIt)) continue;
                                                $sig = json_encode($hIt, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
                                                if ($sig !== false && !isset($seenH[$sig])) {
                                                    $seenH[$sig] = true;
                                                    $mHist[] = $hIt;
                                                }
                                            }
                                            if (!empty($mHist)) $winnerD['history'] = $mHist;
                                            $mergedDelivMap[$dK] = $winnerD;
                                        }
                                    }
                                }
                                $co['deliverables'] = $mergedDelivMap;
                            }
                            // Sanciones y Ledger existentes: inmutables para docentes no-COORD (se recalculan saldos)
                            $sSanctions = is_array($sCo['sanctions'] ?? null) ? $sCo['sanctions'] : [];
                            $iSanctions = is_array($co['sanctions'] ?? null) ? $co['sanctions'] : [];
                            $iSancById = [];
                            foreach ($iSanctions as $iSancMapIt) {
                                if (is_array($iSancMapIt) && !empty($iSancMapIt['id'])) {
                                    $iSancById[(string)$iSancMapIt['id']] = $iSancMapIt;
                                }
                            }
                            $sSancById = [];
                            foreach ($sSanctions as &$sSancItem) {
                                if (!is_array($sSancItem) || empty($sSancItem['id'])) continue;
                                $sid = (string)$sSancItem['id'];
                                $sSancById[$sid] = true;
                                $iMatch = $iSancById[$sid] ?? null;
                                if (is_array($iMatch)) {
                                    if (empty($sSancItem['revoked']) && is_array($iMatch['withdrawalRequest'] ?? null) && strtoupper((string)($iMatch['withdrawalRequest']['status'] ?? '')) === 'PENDIENTE') {
                                        $sSancItem['withdrawalRequest'] = [
                                            'status' => 'PENDIENTE',
                                            'requestedBy' => $teacherRoleState !== '' ? $teacherRoleState : 'DOCENTE',
                                            'reason' => trim((string)($iMatch['withdrawalRequest']['reason'] ?? '')),
                                            'requestedAt' => (int)($iMatch['withdrawalRequest']['requestedAt'] ?? round(microtime(true) * 1000))
                                        ];
                                        $sSancItem['updatedAt'] = max((int)($sSancItem['updatedAt'] ?? 0), (int)$sSancItem['withdrawalRequest']['requestedAt']);
                                    }
                                    if (!empty($iMatch['gradePenaltyApplied']) && strtoupper((string)($sSancItem['subject'] ?? '')) === $teacherRoleState) {
                                        $sSancItem['gradePenaltyApplied'] = true;
                                    }
                                }
                            }
                            unset($sSancItem);
                            $iSancNew = [];
                            foreach ($iSanctions as $iSancItem) {
                                if (is_array($iSancItem) && !empty($iSancItem['id']) && !isset($sSancById[(string)$iSancItem['id']])) {
                                    $iSancItem['revoked'] = false;
                                    $iSancItem['amount'] = -abs((float)($iSancItem['amount'] ?? 0));
                                    if ((float)($iSancItem['gradePenalty'] ?? 0) < 0 && strtoupper(trim((string)($iSancItem['subject'] ?? ''))) !== $teacherRoleState) {
                                        $iSancItem['gradePenalty'] = 0;
                                        unset($iSancItem['subject'], $iSancItem['critId'], $iSancItem['critName']);
                                    }
                                    $iSancNew[] = $iSancItem;
                                }
                            }
                            $co['sanctions'] = array_merge($iSancNew, $sSanctions);

                            $sLedger = is_array($sCo['ledger'] ?? null) ? $sCo['ledger'] : [];
                            $iLedger = is_array($co['ledger'] ?? null) ? $co['ledger'] : [];
                            $sTxById = [];
                            foreach ($sLedger as $sTxItem) {
                                if (is_array($sTxItem)) {
                                    $sTid = (string)($sTxItem['id'] ?? $sTxItem['tx_id'] ?? '');
                                    if ($sTid !== '') $sTxById[$sTid] = true;
                                }
                            }
                            $iTxNew = [];
                            foreach ($iLedger as $iTxItem) {
                                if (is_array($iTxItem)) {
                                    $iTid = (string)($iTxItem['id'] ?? $iTxItem['tx_id'] ?? '');
                                    $iDelta = (float)($iTxItem['delta'] ?? 0);
                                    $iDept = (string)($iTxItem['dept'] ?? '');
                                    if ($iTid !== '' && !isset($sTxById[$iTid]) && $iDelta <= 0 && $iDept === 'DOCENTE_AEE') {
                                        $iTxNew[] = $iTxItem;
                                    }
                                }
                            }
                            $co['ledger'] = array_merge($iTxNew, $sLedger);
                            $co['balance'] = recalculateCompanyBalanceServer($co);
                        } elseif (!$clientResetNewer) {
                            // Unión LWW de sanciones, ledger, patrocinio y operativa para Coordinación (evita pisar cambios entre COORD_* o alumnos)
                            $sSanctionsC = is_array($sCo['sanctions'] ?? null) ? $sCo['sanctions'] : [];
                            $iSanctionsC = is_array($co['sanctions'] ?? null) ? $co['sanctions'] : [];
                            if (!empty($sSanctionsC) || !empty($iSanctionsC)) {
                                $co['sanctions'] = mergeCompanyArraysLWWServer($sSanctionsC, $iSanctionsC, ['updatedAt', 'resolvedAt', 'timestamp'], true);
                            }
                            $sLedgerC = is_array($sCo['ledger'] ?? null) ? $sCo['ledger'] : [];
                            $iLedgerC = is_array($co['ledger'] ?? null) ? $co['ledger'] : [];
                            if (!empty($sLedgerC) || !empty($iLedgerC)) {
                                $co['ledger'] = mergeCompanyArraysLWWServer($sLedgerC, $iLedgerC, ['timestamp', 'updatedAt'], true);
                                $co['balance'] = recalculateCompanyBalanceServer($co);
                            }
                            $sSpTsC = (int)($sCo['sponsorUpdatedAt'] ?? ($sCo['sponsorData']['updatedAt'] ?? 0));
                            $iSpTsC = (int)($co['sponsorUpdatedAt'] ?? ($co['sponsorData']['updatedAt'] ?? 0));
                            if ($sSpTsC > $iSpTsC) {
                                $co['sponsorAwarded'] = $sCo['sponsorAwarded'] ?? null;
                                if (array_key_exists('sponsorData', $sCo)) $co['sponsorData'] = $sCo['sponsorData'];
                                $co['sponsorUpdatedAt'] = $sSpTsC;
                            }
                            if (!empty($sCo['launchLicense']) && is_array($sCo['launchLicense'])) {
                                $iLicC = is_array($co['launchLicense'] ?? null) ? $co['launchLicense'] : null;
                                $sLicTsC = max((int)($sCo['launchLicense']['updatedAt'] ?? 0), (int)($sCo['launchLicense']['approvedAt'] ?? 0), (int)($sCo['launchLicense']['rejectedAt'] ?? 0), (int)($sCo['launchLicense']['appliedAt'] ?? 0));
                                $iLicTsC = $iLicC ? max((int)($iLicC['updatedAt'] ?? 0), (int)($iLicC['approvedAt'] ?? 0), (int)($iLicC['rejectedAt'] ?? 0), (int)($iLicC['appliedAt'] ?? 0)) : 0;
                                if (!$iLicC || $sLicTsC > $iLicTsC) $co['launchLicense'] = $sCo['launchLicense'];
                            }
                            if (!empty($sCo['pressReleases']) && is_array($sCo['pressReleases'])) {
                                $co['pressReleases'] = is_array($co['pressReleases'] ?? null) ? $co['pressReleases'] : [];
                                $getPrTsC = function ($p): int {
                                    return is_array($p) ? max((int)($p['updatedAt'] ?? 0), (int)($p['returnedAt'] ?? 0), (int)($p['publishedAt'] ?? 0), (int)($p['ceoValidatedAt'] ?? 0)) : 0;
                                };
                                foreach ($sCo['pressReleases'] as $prPhC => $sPrC) {
                                    if (!is_array($sPrC)) continue;
                                    $iPrC = is_array($co['pressReleases'][$prPhC] ?? null) ? $co['pressReleases'][$prPhC] : null;
                                    if (!$iPrC || $getPrTsC($sPrC) > $getPrTsC($iPrC)) $co['pressReleases'][$prPhC] = $sPrC;
                                }
                            }
                            $sBrandTsC = max((int)($sCo['brandUpdatedAt'] ?? 0), (int)($sCo['brandApproval']['updatedAt'] ?? 0));
                            $iBrandTsC = max((int)($co['brandUpdatedAt'] ?? 0), (int)($co['brandApproval']['updatedAt'] ?? 0));
                            if ($sBrandTsC > $iBrandTsC) {
                                if (isset($sCo['brandApproval'])) $co['brandApproval'] = $sCo['brandApproval'];
                                if (isset($sCo['brandStatus'])) $co['brandStatus'] = $sCo['brandStatus'];
                                if (array_key_exists('slogan', $sCo)) $co['slogan'] = $sCo['slogan'];
                                $co['brandUpdatedAt'] = $sBrandTsC;
                            }
                            $sLogoTsC = (int)($sCo['logoUpdatedAt'] ?? 0);
                            $iLogoTsC = (int)($co['logoUpdatedAt'] ?? 0);
                            if ($sLogoTsC > $iLogoTsC) {
                                if (array_key_exists('logo', $sCo)) $co['logo'] = $sCo['logo'];
                                $co['logoUpdatedAt'] = $sLogoTsC;
                            } elseif ($sLogoTsC === 0 && $iLogoTsC === 0 && $sBrandTsC > $iBrandTsC) {
                                if (array_key_exists('logo', $sCo)) $co['logo'] = $sCo['logo'];
                            }
                            if (isset($sCo['nameChangeRequest']) && is_array($sCo['nameChangeRequest'])) {
                                $getNcrTsC = function ($r): int {
                                    return is_array($r) ? max((int)($r['resolvedAt'] ?? 0), (int)($r['updatedAt'] ?? 0), (int)($r['requestedAt'] ?? 0), (int)($r['rejectedAt'] ?? 0), (int)($r['dismissedAt'] ?? 0)) : 0;
                                };
                                if (!isset($co['nameChangeRequest']) || $getNcrTsC($sCo['nameChangeRequest']) > $getNcrTsC($co['nameChangeRequest'])) {
                                    $co['nameChangeRequest'] = $sCo['nameChangeRequest'];
                                }
                            }
                            if ((int)($sCo['nameUpdatedAt'] ?? 0) > (int)($co['nameUpdatedAt'] ?? 0)) {
                                if (!empty($sCo['name'])) $co['name'] = $sCo['name'];
                                if (isset($sCo['previousNames'])) $co['previousNames'] = $sCo['previousNames'];
                                $co['nameUpdatedAt'] = (int)$sCo['nameUpdatedAt'];
                            }
                            if (isset($sCo['auxRoleRequest']) && is_array($sCo['auxRoleRequest']) && (int)($sCo['auxRoleRequest']['updatedAt'] ?? 0) > (int)($co['auxRoleRequest']['updatedAt'] ?? 0)) {
                                $co['auxRoleRequest'] = $sCo['auxRoleRequest'];
                            }
                            foreach (['orders', 'realCosts', 'votingMotions', 'executiveResolutions', 'meetingMinutes', 'specialItemRequests', 'crisisAlerts', 'notifications'] as $cArrK) {
                                if (!empty($sCo[$cArrK]) && is_array($sCo[$cArrK])) {
                                    $co[$cArrK] = mergeCompanyArraysLWWServer(
                                        $sCo[$cArrK],
                                        is_array($co[$cArrK] ?? null) ? $co[$cArrK] : [],
                                        ['updatedAt', 'executedAt', 'lastPartialAt', 'resolvedAt', 'approvedAt', 'timestamp'],
                                        true
                                    );
                                }
                            }
                            if ((int)($sCo['bomUpdatedAt'] ?? 0) > (int)($co['bomUpdatedAt'] ?? 0) && isset($sCo['bom'])) {
                                $co['bom'] = $sCo['bom'];
                                $co['bomUpdatedAt'] = (int)$sCo['bomUpdatedAt'];
                            }
                            if ((int)($sCo['cartUpdatedAt'] ?? 0) > (int)($co['cartUpdatedAt'] ?? 0) && isset($sCo['cart'])) {
                                $co['cart'] = $sCo['cart'];
                                $co['cartUpdatedAt'] = (int)$sCo['cartUpdatedAt'];
                            }
                            $sSeenC = is_array($sCo['medalsSeenByRole'] ?? null) ? $sCo['medalsSeenByRole'] : [];
                            $iSeenC = is_array($co['medalsSeenByRole'] ?? null) ? $co['medalsSeenByRole'] : [];
                            if (!empty($sSeenC) || !empty($iSeenC)) {
                                $co['medalsSeenByRole'] = mergeMedalsSeenByRoleServer($sSeenC, $iSeenC);
                            }
                        }
                        // Unión LWW de inactivityReports (DOC_2) para no perder partes confidenciales en guardados docentes
                        if (!empty($sCo['inactivityReports']) && is_array($sCo['inactivityReports'])) {
                            $hrMapState = [];
                            foreach ((is_array($co['inactivityReports'] ?? null) ? $co['inactivityReports'] : []) as $hIt) {
                                if (is_array($hIt) && !empty($hIt['id'])) $hrMapState[(string)$hIt['id']] = $hIt;
                            }
                            foreach ($sCo['inactivityReports'] as $sHIt) {
                                if (is_array($sHIt) && !empty($sHIt['id'])) {
                                    $hid = (string)$sHIt['id'];
                                    if (!isset($hrMapState[$hid]) || (int)($sHIt['updatedAt'] ?? 0) >= (int)($hrMapState[$hid]['updatedAt'] ?? 0)) {
                                        $hrMapState[$hid] = $sHIt;
                                    }
                                }
                            }
                            $co['inactivityReports'] = array_values($hrMapState);
                        }
                        if (!$clientResetNewer && !empty($sCo['loginStats']) && is_array($sCo['loginStats'])) {
                            $co['loginStats'] = mergeLoginStatsArr($sCo['loginStats'], is_array($co['loginStats'] ?? null) ? $co['loginStats'] : []);
                        }
                        // Preservar contratos comerciales firmados o liquidados por LWW
                        if (!$clientResetNewer && !empty($sCo['contracts']) && is_array($sCo['contracts'])) {
                            $co['contracts'] = is_array($co['contracts'] ?? null) ? $co['contracts'] : [];
                            foreach ($sCo['contracts'] as $ph => $sC) {
                                if (!is_array($sC)) continue;
                                $iC = is_array($co['contracts'][$ph] ?? null) ? $co['contracts'][$ph] : null;
                                if (!empty($sC['settledAt']) && empty($iC['settledAt'])) {
                                    $co['contracts'][$ph] = $sC;
                                } elseif (!empty($sC['contractId'])) {
                                    $sCTime = max((int)($sC['updatedAt'] ?? 0), (int)($sC['signedAt'] ?? 0), (int)($sC['settledAt'] ?? 0));
                                    $iCTime = $iC ? max((int)($iC['updatedAt'] ?? 0), (int)($iC['signedAt'] ?? 0), (int)($iC['settledAt'] ?? 0)) : 0;
                                    if (!$iC || empty($iC['contractId']) || $sCTime > $iCTime) {
                                        $co['contracts'][$ph] = $sC;
                                    }
                                }
                            }
                        }
                        if (!$clientResetNewer && !empty($sCo['dividendHistory']['phase2']['distributedAt'])) {
                            $co['dividendHistory'] = is_array($co['dividendHistory'] ?? null) ? $co['dividendHistory'] : [];
                            $co['dividendHistory']['phase2'] = $sCo['dividendHistory']['phase2'];
                        }
                        if (!$clientResetNewer) {
                            $co['duelWins'] = max(0, (int)($sCo['duelWins'] ?? 0));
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
                        if ($isTeacher && !$isCoord) {
                            $teacherSubjUpper = strtoupper(trim((string)($auth['role'] ?? '')));
                            if ($teacherSubjUpper !== '' && $teacherSubjUpper !== 'DOCENTE') {
                                $co['grades'] = is_array($co['grades'] ?? null) ? $co['grades'] : [];
                                $sGradesMap = is_array($sCo['grades'] ?? null) ? $sCo['grades'] : [];
                                foreach (array_unique(array_merge(array_keys($co['grades']), array_keys($sGradesMap))) as $gSubjKey) {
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
                        // Protección LWW en rama docente/coordinación para medallas, vuelos verificados, entregables, IA y MKT
                        if (!$clientResetNewer) {
                            // Medallas: 100 % autoritativas del servidor en POST /api/state (evita forja no-COORD y resurrección tras RESET_TEST_DUELS)
                            $sAch = is_array($sCo['achievements'] ?? null) ? $sCo['achievements'] : [];
                            if (array_key_exists('achievements', $sCo)) {
                                $co['achievements'] = $sAch;
                            } else {
                                unset($co['achievements']);
                            }
                            $co['medalsCount'] = countActiveAchievementsForCompanyServer($currentState, $co, (string)$cid);
                            // Vuelos: solo FYQ, MAT o COORD_* pueden mutar flightTests en POST /api/state
                            if (!$isCoord && !in_array($teacherRoleState, ['FYQ', 'MAT'], true)) {
                                if (array_key_exists('flightTests', $sCo)) {
                                    $co['flightTests'] = $sCo['flightTests'];
                                } else {
                                    unset($co['flightTests']);
                                }
                                if (array_key_exists('deletedFlightTestIds', $sCo)) {
                                    $co['deletedFlightTestIds'] = $sCo['deletedFlightTestIds'];
                                } else {
                                    unset($co['deletedFlightTestIds']);
                                }
                            } elseif (!empty($sCo['flightTests']) && is_array($sCo['flightTests'])) {
                                $co['flightTests'] = is_array($co['flightTests'] ?? null) ? $co['flightTests'] : [];
                                $sFtByIdDoc = [];
                                foreach ($sCo['flightTests'] as $sFtD) {
                                    if (is_array($sFtD) && !empty($sFtD['id'])) $sFtByIdDoc[(string)$sFtD['id']] = $sFtD;
                                }
                                $seenDocFt = [];
                                foreach ($co['flightTests'] as &$iFtD) {
                                    if (!is_array($iFtD) || empty($iFtD['id'])) continue;
                                    $fidD = (string)$iFtD['id'];
                                    $seenDocFt[$fidD] = true;
                                    $sMatchD = $sFtByIdDoc[$fidD] ?? null;
                                    if (!$sMatchD) continue;
                                    $sFtUpd = parseMsTimestamp($sMatchD['updatedAt'] ?? $sMatchD['verifiedAt'] ?? 0);
                                    $iFtUpd = parseMsTimestamp($iFtD['updatedAt'] ?? $iFtD['verifiedAt'] ?? 0);
                                    if ($sFtUpd > $iFtUpd || (!empty($sMatchD['verified']) && empty($iFtD['verified']) && $sFtUpd >= $iFtUpd)) {
                                        $iFtD = $sMatchD;
                                    }
                                }
                                unset($iFtD);
                                foreach ($sFtByIdDoc as $sFidD => $sFtObjD) {
                                    if (!isset($seenDocFt[$sFidD])) {
                                        $co['flightTests'][] = $sFtObjD;
                                    }
                                }
                            }
                            // Entregables: preservar claves nuevas de $sCo, LWW por updatedAt, unir history, returnCount máximo y firstDeliveredAt más temprano
                            if (!empty($sCo['deliverables']) && is_array($sCo['deliverables'])) {
                                $co['deliverables'] = is_array($co['deliverables'] ?? null) ? $co['deliverables'] : [];
                                foreach ($sCo['deliverables'] as $dKeyD => $sDelD) {
                                    if (!is_array($sDelD)) continue;
                                    $iDelD = is_array($co['deliverables'][$dKeyD] ?? null) ? $co['deliverables'][$dKeyD] : null;
                                    if (!$iDelD) {
                                        $co['deliverables'][$dKeyD] = $sDelD;
                                        continue;
                                    }
                                    $sDT = parseMsTimestamp($sDelD['updatedAt'] ?? 0);
                                    $iDT = parseMsTimestamp($iDelD['updatedAt'] ?? 0);
                                    $winnerD = ($sDT > $iDT || (!empty($sDelD['returnByTeacher']) && $sDT >= $iDT) || (!empty($sDelD['autoEscalatedByDeadline']) && ($sDelD['status'] ?? '') === 'DELIVERED_TO_TEACHER' && empty($iDelD['returnByTeacher']) && !in_array(strtoupper(trim((string)($iDelD['status'] ?? ''))), ['DELIVERED_TO_TEACHER', 'REVIEWED', 'ACCEPTED', 'GRADED', 'APPROVED'], true))) ? $sDelD : $iDelD;
                                    $mergedHD = [];
                                    $seenHD = [];
                                    foreach (array_merge(is_array($iDelD['history'] ?? null) ? $iDelD['history'] : [], is_array($sDelD['history'] ?? null) ? $sDelD['history'] : []) as $hItD) {
                                        if (!is_array($hItD)) continue;
                                        $sigD = json_encode($hItD, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
                                        if ($sigD !== false && !isset($seenHD[$sigD])) {
                                            $seenHD[$sigD] = true;
                                            $mergedHD[] = $hItD;
                                        }
                                    }
                                    if (!empty($mergedHD)) $winnerD['history'] = $mergedHD;
                                    $winnerD['returnCount'] = max((int)($sDelD['returnCount'] ?? 0), (int)($iDelD['returnCount'] ?? 0));
                                    if (!empty($sDelD['firstDeliveredAt'])) {
                                        $sFd = parseMsTimestamp($sDelD['firstDeliveredAt']);
                                        $iFd = parseMsTimestamp($iDelD['firstDeliveredAt'] ?? 0);
                                        if ($iFd <= 0 || ($sFd > 0 && $sFd < $iFd)) {
                                            $winnerD['firstDeliveredAt'] = $sDelD['firstDeliveredAt'];
                                        }
                                    }
                                    $co['deliverables'][$dKeyD] = $winnerD;
                                }
                            }
                            // Bitácora IA: solo LYE o COORD_* pueden mutar aiPrompts en POST /api/state
                            if (!$isCoord && $teacherRoleState !== 'LYE') {
                                if (array_key_exists('aiPrompts', $sCo)) {
                                    $co['aiPrompts'] = $sCo['aiPrompts'];
                                } else {
                                    unset($co['aiPrompts']);
                                }
                            } elseif (!empty($sCo['aiPrompts']) && is_array($sCo['aiPrompts'])) {
                                $co['aiPrompts'] = mergeCompanyArraysLWWServer(
                                    $sCo['aiPrompts'],
                                    is_array($co['aiPrompts'] ?? null) ? $co['aiPrompts'] : [],
                                    ['updatedAt', 'reviewedAt', 'createdAt'],
                                    false
                                );
                                $sAiById = [];
                                foreach ($sCo['aiPrompts'] as $sAi) {
                                    if (is_array($sAi) && !empty($sAi['id'])) $sAiById[(string)$sAi['id']] = $sAi;
                                }
                                foreach ($co['aiPrompts'] as &$iAi) {
                                    if (!is_array($iAi) || empty($iAi['id'])) continue;
                                    $sAiM = $sAiById[(string)$iAi['id']] ?? null;
                                    if ($sAiM && ($sAiM['status'] ?? '') === 'ANULADO_DOCENTE' && (int)($sAiM['updatedAt'] ?? 0) >= (int)($iAi['updatedAt'] ?? 0)) {
                                        $iAi = $sAiM;
                                    }
                                }
                                unset($iAi);
                            }
                            // Campañas y Acciones MKT: solo LEN, LYE o COORD_* pueden mutar marketingCampaigns en POST /api/state
                            if (!$isCoord && !in_array($teacherRoleState, ['LEN', 'LYE'], true)) {
                                if (array_key_exists('marketingCampaigns', $sCo)) {
                                    $co['marketingCampaigns'] = $sCo['marketingCampaigns'];
                                } else {
                                    unset($co['marketingCampaigns']);
                                }
                            } elseif (!empty($sCo['marketingCampaigns']) && is_array($sCo['marketingCampaigns'])) {
                                $co['marketingCampaigns'] = is_array($co['marketingCampaigns'] ?? null) ? $co['marketingCampaigns'] : [];
                                $sCampMapDoc = [];
                                foreach ($sCo['marketingCampaigns'] as $sMcD) {
                                    if (is_array($sMcD) && !empty($sMcD['id'])) $sCampMapDoc[(string)$sMcD['id']] = $sMcD;
                                }
                                $seenCampDoc = [];
                                foreach ($co['marketingCampaigns'] as &$iMcD) {
                                    if (!is_array($iMcD) || empty($iMcD['id'])) continue;
                                    $mcIdD = (string)$iMcD['id'];
                                    $seenCampDoc[$mcIdD] = true;
                                    $sCampMatch = $sCampMapDoc[$mcIdD] ?? null;
                                    if (!$sCampMatch) continue;
                                    if ((int)($sCampMatch['updatedAt'] ?? 0) > (int)($iMcD['updatedAt'] ?? 0) && !empty($sCampMatch['status'])) {
                                        $iMcD['status'] = $sCampMatch['status'];
                                    }
                                    $sExList = is_array($sCampMatch['executedActions'] ?? null) ? $sCampMatch['executedActions'] : [];
                                    $iExList = is_array($iMcD['executedActions'] ?? null) ? $iMcD['executedActions'] : [];
                                    if (!empty($sExList) || !empty($iExList)) {
                                        $iMcD['executedActions'] = mergeCompanyArraysLWWServer(
                                            $sExList,
                                            $iExList,
                                            ['gradedAt', 'reviewedAt', 'updatedAt', 'resubmittedAt', 'timestamp'],
                                            true
                                        );
                                    }
                                }
                                unset($iMcD);
                                foreach ($sCampMapDoc as $sMcId => $sMcObj) {
                                    if (!isset($seenCampDoc[$sMcId])) {
                                        $co['marketingCampaigns'][] = $sMcObj;
                                    }
                                }
                            }
                        }
                        // Proteger unlockAllContracts, simulatedPhase y contractWindowOverrides (LWW por fase solo para Coordinación)
                        if (!$isCoord) {
                            if (array_key_exists('unlockAllContracts', $sCo)) {
                                $co['unlockAllContracts'] = $sCo['unlockAllContracts'];
                            } else {
                                unset($co['unlockAllContracts']);
                            }
                            if (array_key_exists('simulatedPhase', $sCo)) {
                                $co['simulatedPhase'] = $sCo['simulatedPhase'];
                            } else {
                                unset($co['simulatedPhase']);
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
                        $iDelTx = ($isCoord && is_array($co['deletedLedgerTxIds'] ?? null)) ? $co['deletedLedgerTxIds'] : [];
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
                    $canDelFt = $isCoord
                        || in_array($teacherRoleState, ['FYQ', 'DOCENTE'], true)
                        || (!$isTeacher && !empty($studentCoId) && (string)$cid === (string)$studentCoId);
                    $sDelFt = is_array($sCo['deletedFlightTestIds'] ?? null) ? $sCo['deletedFlightTestIds'] : [];
                    $iDelFt = ($canDelFt && is_array($co['deletedFlightTestIds'] ?? null)) ? $co['deletedFlightTestIds'] : [];
                    $verFtSetState = [];
                    foreach ((is_array($sCo['flightTests'] ?? null) ? $sCo['flightTests'] : []) as $vFtS) {
                        if (is_array($vFtS) && !empty($vFtS['id']) && !empty($vFtS['verified'])) {
                            $verFtSetState[(string)$vFtS['id']] = true;
                        }
                    }
                    $mergedDelFt = array_values(array_filter(array_unique(array_map('strval', array_merge($sDelFt, $iDelFt))), function ($dfId) use ($verFtSetState): bool {
                        return $dfId !== '' && !isset($verFtSetState[(string)$dfId]);
                    }));
                    if (!empty($mergedDelFt)) {
                        $co['deletedFlightTestIds'] = $mergedDelFt;
                        if (isset($co['flightTests']) && is_array($co['flightTests'])) {
                            $delFtSet = array_flip($mergedDelFt);
                            $co['flightTests'] = array_values(array_filter($co['flightTests'], function ($ft) use ($delFtSet, $verFtSetState) {
                                $fid = (string)($ft['id'] ?? '');
                                return is_array($ft) && (!isset($delFtSet[$fid]) || isset($verFtSetState[$fid]));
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
                    // En docentes no-COORD, fusionar notifications por ID (LWW) sin pisar avisos recientes del servidor
                    if (!$isCoord) {
                        $sNotifsDoc = is_array($sCo['notifications'] ?? null) ? $sCo['notifications'] : [];
                        $iNotifsDoc = is_array($co['notifications'] ?? null) ? $co['notifications'] : [];
                        if (!empty($sNotifsDoc) || !empty($iNotifsDoc)) {
                            $co['notifications'] = array_slice(
                                mergeCompanyArraysLWWServer($sNotifsDoc, $iNotifsDoc, ['timestamp', 'updatedAt'], true),
                                0,
                                120
                            );
                        }
                    }
                    // Filtrar notificaciones descartadas (dismissedNotificationIds)
                    if (!empty($payload['dismissedNotificationIds']) && isset($co['notifications']) && is_array($co['notifications'])) {
                        $dNotifSet = array_flip(array_map('strval', $payload['dismissedNotificationIds']));
                        $co['notifications'] = array_values(array_filter($co['notifications'], function ($nt) use ($dNotifSet) {
                            return is_array($nt) && !isset($dNotifSet[(string)($nt['id'] ?? '')]);
                        }));
                    }
                    syncCompanyLenDeliverablesServer($co, (string)$cid);
                    if (!$isCoord && in_array($teacherRoleState, ['FYQ', 'LYE', 'LEN', 'ECO', 'MAT', 'ING'], true)) {
                        recalculateSubjectFinalGradeServer($co, $teacherRoleState);
                        if (function_exists('autoSettleEligibleContractsServer')) {
                            $ctrCfgDoc = is_array($payload['config'] ?? null) ? $payload['config'] : (is_array($currentState['config'] ?? null) ? $currentState['config'] : []);
                            $nowDocMs = (int)round(microtime(true) * 1000);
                            autoSettleEligibleContractsServer($co, (string)$cid, $payload, $ctrCfgDoc, $nowDocMs, recalculateCompanyBalanceServer($co));
                        }
                    }
                }
                unset($co);
            }
        } elseif (isset($currentState['companies'])) {
                $payload['companies'] = $currentState['companies'];
            }
            $prevEnsureSnap = [];
            if (isset($payload['companies']) && is_array($payload['companies'])) {
                foreach ($payload['companies'] as $eCid => $eCo) {
                    $prevEnsureSnap[(string)$eCid] = json_encode($eCo, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
                }
            }
            ensureTestCompaniesInState($payload);
            if (!$isTeacher && !$isRestoreBackup && isset($payload['companies']) && is_array($payload['companies'])) {
                foreach ($payload['companies'] as $eCid => $eCo) {
                    $afterJson = json_encode($eCo, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
                    if (!isset($prevEnsureSnap[(string)$eCid]) || $prevEnsureSnap[(string)$eCid] !== $afterJson) {
                        $dirtyCompanyIds[(string)$eCid] = true;
                    }
                }
            }
            $syncUnlockedAchievements = [];
            if (!$isRestoreBackup) {
                if (!$isTeacher && !empty($studentCoId)) {
                    $prevCoSnap = is_array($currentState['companies'][$studentCoId] ?? null) ? $currentState['companies'][$studentCoId] : [];
                    $nextCoSnap = is_array($payload['companies'][$studentCoId] ?? null) ? $payload['companies'][$studentCoId] : [];
                    $hasProductive = count((array)($nextCoSnap['flightTests'] ?? [])) > count((array)($prevCoSnap['flightTests'] ?? []))
                        || count((array)($nextCoSnap['orders'] ?? [])) > count((array)($prevCoSnap['orders'] ?? []))
                        || count((array)($nextCoSnap['deliverables']['hoja_taller_fyq']['history'] ?? [])) > count((array)($prevCoSnap['deliverables']['hoja_taller_fyq']['history'] ?? []))
                        || count((array)($nextCoSnap['specialItemRequests'] ?? [])) > count((array)($prevCoSnap['specialItemRequests'] ?? []))
                        || count((array)($nextCoSnap['votingMotions'] ?? [])) > count((array)($prevCoSnap['votingMotions'] ?? []))
                        || count((array)($nextCoSnap['executiveResolutions'] ?? [])) > count((array)($prevCoSnap['executiveResolutions'] ?? []))
                        || count((array)($nextCoSnap['meetingMinutes'] ?? [])) > count((array)($prevCoSnap['meetingMinutes'] ?? []))
                        || count((array)($payload['b2bMarket'] ?? [])) > count((array)($currentState['b2bMarket'] ?? []))
                        || json_encode($nextCoSnap['cart'] ?? []) !== json_encode($prevCoSnap['cart'] ?? [])
                        || json_encode($nextCoSnap['bom'] ?? []) !== json_encode($prevCoSnap['bom'] ?? [])
                        || json_encode($nextCoSnap['brandApproval'] ?? []) !== json_encode($prevCoSnap['brandApproval'] ?? []);
                    if (!$hasProductive) {
                        $prevVidByFtId = [];
                        foreach (($prevCoSnap['flightTests'] ?? []) as $pFt) {
                            if (is_array($pFt) && !empty($pFt['id'])) {
                                $prevVidByFtId[(string)$pFt['id']] = trim((string)($pFt['videoUrl'] ?? ''));
                            }
                        }
                        foreach (($nextCoSnap['flightTests'] ?? []) as $nFt) {
                            if (!is_array($nFt) || empty($nFt['id'])) continue;
                            $nVid = trim((string)($nFt['videoUrl'] ?? ''));
                            if ($nVid !== '' && ($prevVidByFtId[(string)$nFt['id']] ?? '') === '') {
                                $hasProductive = true;
                                break;
                            }
                        }
                    }
                    if (!$hasProductive) {
                        foreach (($nextCoSnap['deliverables'] ?? []) as $dkProd => $dvProd) {
                            if (!is_array($dvProd)) continue;
                            $stProd = (string)($dvProd['status'] ?? '');
                            $prevDvProd = is_array($prevCoSnap['deliverables'][$dkProd] ?? null) ? $prevCoSnap['deliverables'][$dkProd] : [];
                            $prevStProd = (string)($prevDvProd['status'] ?? '');
                            $urlProd = trim((string)($dvProd['driveUrl'] ?? ''));
                            $prevUrlProd = trim((string)($prevDvProd['driveUrl'] ?? ''));
                            if ($stProd !== $prevStProd || ($urlProd !== '' && $urlProd !== $prevUrlProd)) {
                                $hasProductive = true;
                                break;
                            }
                        }
                    }
                    $evResSync = evaluateAchievementsServer($pdo, $payload, (string)$studentCoId, 'STATE_SYNC', [
                        'isStudentActor' => true,
                        'hasProductiveAction' => $hasProductive
                    ]);
                    $syncUnlockedAchievements = $evResSync['unlocked'] ?? [];
                    foreach (($evResSync['modifiedCompanyIds'] ?? []) as $mCidSync) {
                        $dirtyCompanyIds[(string)$mCidSync] = true;
                    }
                } elseif ($isTeacher && isset($payload['companies']) && is_array($payload['companies'])) {
                    $medalsFlagMode = strtolower(trim((string)($payload['config']['featureFlags']['medals'] ?? 'off')));
                    if ($medalsFlagMode !== 'off') {
                        foreach (array_keys($payload['companies']) as $tCid) {
                            evaluateAchievementsServer($pdo, $payload, (string)$tCid, 'STATE_SYNC', ['isStudentActor' => false]);
                        }
                    }
                }
            }

            // Control Optimista de Concurrencia: por empresa para alumnos (evita tormenta 409 entre 30 startups), global para docentes
            $serverVersion = isset($currentState['version']) ? (int)$currentState['version'] : 0;
            $incomingVersion = $payload['version'] ?? null;
            $incomingCompanyVersion = $payload['companyVersion'] ?? null;

            if (!$isRestoreBackup) {
                $hasConflict = false;
                if (!$isTeacher && !empty($studentCoId)) {
                    $coVerStmt = $pdo->prepare("SELECT version FROM company_state WHERE company_id = :cid");
                    $coVerStmt->execute([':cid' => (string)$studentCoId]);
                    $coVerRow = $coVerStmt->fetch();
                    $coVerStmt->closeCursor();
                    $serverCoVer = $coVerRow ? (int)$coVerRow['version'] : 0;
                    if ($serverCoVer > 0 && (!is_numeric($incomingCompanyVersion) || (int)$incomingCompanyVersion < $serverCoVer)) {
                        $hasConflict = true;
                    } elseif ($serverCoVer === 0 && (!is_numeric($incomingVersion) || (int)$incomingVersion <= $serverVersion)) {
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
                    ? ['config', 'catalog', 'news', 'printEditions', 'printAdLibrary', 'b2bMarket', 'b2bContracts', 'pendingCustom', 'suggestionsToAlex', 'securityIncidents', 'finalContest', 'realCompanyLogos', 'deletedSuggestionIds', 'deletedCatalogIds', 'deletedPendingCustomIds', 'deletedCompanyIds', 'deletedNewsIds', 'deletedPrintEditionIds', 'deletedPrintAdIds', 'dismissedNotificationIds', 'recordHistory', 'dividendHistory', 'duels', 'pressReleases']
                    : ['b2bMarket', 'b2bContracts', 'pendingCustom', 'suggestionsToAlex', 'securityIncidents', 'deletedSuggestionIds', 'deletedCatalogIds', 'deletedPendingCustomIds', 'deletedCompanyIds', 'deletedNewsIds', 'dismissedNotificationIds', 'pressReleases'];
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

            // Sincronizar la tabla company_state dentro de la misma transacción (solo empresas modificadas)
            if (!empty($payload['companies']) && is_array($payload['companies'])) {
                if ($isRestoreBackup) {
                    $pdo->exec("DELETE FROM company_state");
                }
                $existingCsCids = [];
                if (!$isRestoreBackup && $isTeacher) {
                    try {
                        $csListStmt = $pdo->query("SELECT company_id FROM company_state");
                        while ($csRow = $csListStmt ? $csListStmt->fetch() : null) {
                            if (!empty($csRow['company_id'])) $existingCsCids[(string)$csRow['company_id']] = true;
                        }
                        if ($csListStmt) $csListStmt->closeCursor();
                    } catch (\Throwable $e) {}
                }
                $coStmt = $pdo->prepare("
                    INSERT OR REPLACE INTO company_state (company_id, data, version, updated_at)
                    VALUES (:cid, :data, MAX(COALESCE((SELECT version FROM company_state WHERE company_id = :cid), 0) + 1, :version), :updated_at)
                ");
                $syncVer = (int)$payload['version'];
                $syncTargets = (!$isTeacher && !$isRestoreBackup && !empty($dirtyCompanyIds))
                    ? array_keys($dirtyCompanyIds)
                    : array_keys($payload['companies']);
                foreach ($syncTargets as $compCid) {
                    if (!isset($payload['companies'][$compCid]) || !is_array($payload['companies'][$compCid])) continue;
                    $compData = $payload['companies'][$compCid];
                    $compJson = json_encode($compData, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
                    if (!$isRestoreBackup && $isTeacher && isset($existingCsCids[(string)$compCid]) && isset($currentState['companies'][$compCid])) {
                        $prevCompJson = json_encode($currentState['companies'][$compCid], JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
                        if ($prevCompJson === $compJson) {
                            continue;
                        }
                    }
                    $coStmt->execute([
                        ':cid' => $compCid,
                        ':data' => $compJson,
                        ':version' => $syncVer,
                        ':updated_at' => (int)($compData['updatedAt'] ?? $payload['lastUpdated'] ?? $nowMs)
                    ]);
                }
            }
            if ($isRestoreBackup) {
                rebuildBitacoraIaUrlsTableServer($pdo, $payload);
            }
            commitTx($pdo);

            // Auto-backup diario lazy + retención de últimos 4 backups semanales
            if (!$isRestoreBackup) {
                try {
                    $bkCheckStmt = $pdo->query("SELECT updated_at FROM state WHERE id = 'backup_daily'");
                    $bkCheck = $bkCheckStmt ? $bkCheckStmt->fetch() : null;
                    if ($bkCheckStmt) $bkCheckStmt->closeCursor();
                    $bkAgeSec = $bkCheck && !empty($bkCheck['updated_at']) ? (time() - strtotime((string)$bkCheck['updated_at'])) : 999999;
                    if ($bkAgeSec >= 86400) {
                        $bkIns = $pdo->prepare("INSERT OR REPLACE INTO state (id, data, updated_at) VALUES (:id, :data, CURRENT_TIMESTAMP)");
                        $bkIns->execute([':id' => 'backup_daily', ':data' => $jsonString]);
                        $weeklyId = 'backup_weekly_' . date('Y-m-d', strtotime('monday this week'));
                        $hasWeekly = $pdo->prepare("SELECT 1 FROM state WHERE id = :id");
                        $hasWeekly->execute([':id' => $weeklyId]);
                        $hasWeeklyRow = $hasWeekly->fetch();
                        $hasWeekly->closeCursor();
                        if (!$hasWeeklyRow) {
                            $bkIns->execute([':id' => $weeklyId, ':data' => $jsonString]);
                            $pdo->exec("DELETE FROM state WHERE id LIKE 'backup_weekly_%' AND id NOT IN (SELECT id FROM state WHERE id LIKE 'backup_weekly_%' ORDER BY id DESC LIMIT 4)");
                        }
                    }
                } catch (\Exception $e) {}
            }

            $savedCfgUpdated = (int)($payload['config']['updatedAt'] ?? 0);
            $savedScope = $isCoord ? 'coord' : ($isTeacher ? 'teacher' : (!empty($studentCoId) ? ('student_' . $studentCoId) : 'pub'));
            $savedETag = 'W/"v-' . $payload['version'] . '-' . $savedCfgUpdated . '-s' . (int)($payload['sharedUpdatedAt'] ?? 0) . '-' . $savedScope . '"';
            $savedCompanyETag = null;
            $savedCoVer = null;
            if (!$isTeacher && !empty($studentCoId)) {
                $savedCoVer = (int)$payload['version'];
                try {
                    $cvPostStmt = $pdo->prepare("SELECT version FROM company_state WHERE company_id = :cid");
                    $cvPostStmt->execute([':cid' => (string)$studentCoId]);
                    $cvPostRow = $cvPostStmt->fetch();
                    $cvPostStmt->closeCursor();
                    if ($cvPostRow && (int)$cvPostRow['version'] > 0) {
                        $savedCoVer = (int)$cvPostRow['version'];
                    }
                } catch (\Throwable $e) {}
                $savedCoUpd = (int)($payload['companies'][$studentCoId]['updatedAt'] ?? $nowMs);
                $savedCompanyETag = 'W/"co-' . $studentCoId . '-' . $savedCoVer . '-' . $savedCoUpd . '-' . $savedCfgUpdated . '-s' . $payload['sharedUpdatedAt'] . '"';
            }
            header('ETag: ' . $savedETag);
            header('Cache-Control: private, no-cache');
            header('Vary: X-Marsket-Auth');
            echo json_encode([
                'success' => true,
                'version' => $payload['version'],
                'companyVersion' => $savedCoVer,
                'companyETag' => $savedCompanyETag,
                'configUpdatedAt' => $savedCfgUpdated,
                'sharedUpdatedAt' => $payload['sharedUpdatedAt'],
                'serverTimeMs' => $nowMs,
                'etag' => $savedETag,
                'unlockedAchievements' => $syncUnlockedAchievements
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
        $authVer = verifySession($pdo);
        $canReadCoVer = !empty($authVer['isCoordinator']) || !empty($authVer['isTeacher']) || !empty($authVer['isAdmin'])
            || (!empty($authVer['isStudent']) && (string)($authVer['coId'] ?? '') === (string)$cid);
        if (!$canReadCoVer) {
            http_response_code(403);
            echo json_encode(['error' => 'FORBIDDEN']);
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
            $stmtLegacy = $pdo->prepare("SELECT json_extract(data, '$.version') AS v, json_extract(data, '$.\"companies\".\"' || :cid || '\".updatedAt') AS u FROM state WHERE id = 'current'");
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
    // A2b. ENDPOINT: /api/b2b/action (Mutación Atómica Multi-Startup B2B - v2.0.122)
    // -------------------------------------------------------------------------
    if ($endpoint === 'b2b/action') {
        if ($method === 'OPTIONS') { http_response_code(200); exit; }
        if ($method !== 'POST') {
            http_response_code(405);
            echo json_encode(['error' => 'Method Not Allowed']);
            exit;
        }

        $auth = verifySession($pdo);
        $isCoord = !empty($auth['isCoordinator']);
        $isStudent = !empty($auth['isStudent']) && !empty($auth['coId']);
        if (!$isCoord && !$isStudent) {
            http_response_code(403);
            echo json_encode(['error' => 'UNAUTHORIZED_B2B_ACTION'], JSON_UNESCAPED_UNICODE);
            exit;
        }

        $payload = json_decode($rawInput, true);
        if (!is_array($payload) || empty($payload['action'])) {
            http_response_code(400);
            echo json_encode(['error' => 'INVALID_PAYLOAD']);
            exit;
        }
        $action = strtoupper(trim((string)$payload['action']));
        $inner = is_array($payload['payload'] ?? null) ? $payload['payload'] : $payload;

        beginImmediateTx($pdo);
        $stStmt = $pdo->query("SELECT data FROM state WHERE id = 'current'");
        $stRow = $stStmt ? $stStmt->fetch() : null;
        if ($stStmt) $stStmt->closeCursor();
        $b2bState = ($stRow && !empty($stRow['data'])) ? json_decode($stRow['data'], true) : [];
        if (!is_array($b2bState)) $b2bState = [];
        $b2bState['companies'] = is_array($b2bState['companies'] ?? null) ? $b2bState['companies'] : [];
        $b2bState['b2bMarket'] = is_array($b2bState['b2bMarket'] ?? null) ? $b2bState['b2bMarket'] : [];
        $b2bState['b2bContracts'] = is_array($b2bState['b2bContracts'] ?? null) ? $b2bState['b2bContracts'] : [];

        $coCache = [];
        $coVersions = [];
        $modifiedCids = [];
        $loadFreshCo = function (string $targetCid) use ($pdo, &$b2bState, &$coCache, &$coVersions) {
            if ($targetCid === '') return null;
            if (array_key_exists($targetCid, $coCache)) return $coCache[$targetCid];
            $cStmt = $pdo->prepare("SELECT data, version FROM company_state WHERE company_id = :cid");
            $cStmt->execute([':cid' => $targetCid]);
            $cRow = $cStmt->fetch();
            $cStmt->closeCursor();
            if ($cRow && !empty($cRow['data'])) {
                $decodedCo = json_decode($cRow['data'], true);
                if (is_array($decodedCo)) {
                    $sCoB2b = (isset($b2bState['companies'][$targetCid]) && is_array($b2bState['companies'][$targetCid])) ? $b2bState['companies'][$targetCid] : null;
                    if ($sCoB2b !== null) {
                        $decodedCo = reconcileCompanyFromStateToCompanyState(
                            $sCoB2b,
                            $decodedCo,
                            is_array($b2bState['dismissedNotificationIds'] ?? null) ? $b2bState['dismissedNotificationIds'] : [],
                            is_array($b2bState['recordHistory'] ?? null) ? $b2bState['recordHistory'] : [],
                            $targetCid,
                            false,
                            $b2bState
                        );
                    }
                    $coCache[$targetCid] = $decodedCo;
                    $coVersions[$targetCid] = (int)($cRow['version'] ?? 0);
                    return $coCache[$targetCid];
                }
            }
            if (isset($b2bState['companies'][$targetCid]) && is_array($b2bState['companies'][$targetCid])) {
                $coCache[$targetCid] = $b2bState['companies'][$targetCid];
                $coVersions[$targetCid] = (int)($b2bState['version'] ?? 0);
                return $coCache[$targetCid];
            }
            return null;
        };

        $recalcCoBal = function (array &$coRef): float {
            $initB = (isset($coRef['initialBalance']) && is_numeric($coRef['initialBalance'])) ? (float)$coRef['initialBalance'] : 2400.0;
            $delSet = array_flip(array_map('strval', is_array($coRef['deletedLedgerTxIds'] ?? null) ? $coRef['deletedLedgerTxIds'] : []));
            $seen = [];
            $sum = 0.0;
            foreach ((is_array($coRef['ledger'] ?? null) ? $coRef['ledger'] : []) as $tx) {
                if (!is_array($tx)) continue;
                $tid = (string)($tx['id'] ?? $tx['tx_id'] ?? '');
                if ($tid !== '' && (isset($delSet[$tid]) || isset($seen[$tid]))) continue;
                if ($tid !== '') $seen[$tid] = true;
                $sum += (float)($tx['delta'] ?? 0);
            }
            $coRef['balance'] = round($initB + $sum, 2);
            return $coRef['balance'];
        };

        $pushCoNotif = function (array &$coRef, string $role, string $msg, string $type, int $tsNow, array $target = []) {
            $coRef['notifications'] = is_array($coRef['notifications'] ?? null) ? $coRef['notifications'] : [];
            $n = [
                'id' => 'N-' . $tsNow . '-B2B-' . mt_rand(100, 999),
                'role' => $role,
                'message' => $msg,
                'type' => $type,
                'date' => date('H:i'),
                'timestamp' => $tsNow,
                'updatedAt' => $tsNow,
                'read' => false
            ];
            if (!empty($target)) $n['target'] = $target;
            array_unshift($coRef['notifications'], $n);
            $coRef['notifications'] = array_slice($coRef['notifications'], 0, 150);
        };

        $now = (int)round(microtime(true) * 1000);
        $respExtra = [];

        if ($action === 'CLAIM_B2B_OFFER') {
            if (!$isStudent) {
                rollbackQuietly($pdo);
                http_response_code(403);
                echo json_encode(['error' => 'STUDENT_ONLY', 'message' => 'Solo el departamento de Finanzas de una startup puede autorizar esta compra B2B.'], JSON_UNESCAPED_UNICODE);
                exit;
            }
            $buyerCoId = (string)$auth['coId'];
            $buyerCo = $loadFreshCo($buyerCoId);
            if (!is_array($buyerCo)) {
                rollbackQuietly($pdo);
                http_response_code(404);
                echo json_encode(['error' => 'COMPANY_NOT_FOUND'], JSON_UNESCAPED_UNICODE);
                exit;
            }
            $rawStuRole = strtoupper(trim((string)($auth['role'] ?? '')));
            $effStuRole = ($rawStuRole === 'AUXILIAR' && !empty($buyerCo['auxRoleDept']))
                ? strtoupper(trim((string)$buyerCo['auxRoleDept']))
                : $rawStuRole;
            if ($effStuRole !== 'FINANZAS') {
                rollbackQuietly($pdo);
                http_response_code(403);
                echo json_encode(['error' => 'FORBIDDEN_ROLE', 'message' => 'Solo el departamento de Finanzas puede autorizar compras B2B.'], JSON_UNESCAPED_UNICODE);
                exit;
            }

            $buyerBal = $recalcCoBal($buyerCo);
            if ($buyerBal <= 0) {
                rollbackQuietly($pdo);
                http_response_code(403);
                echo json_encode(['error' => 'BANKRUPTCY_LOCK', 'message' => 'Empresa en Números Rojos: gastos B2B bloqueados hasta recuperar liquidez.'], JSON_UNESCAPED_UNICODE);
                exit;
            }

            $orderId = trim((string)($inner['orderId'] ?? ''));
            $buyerCo['orders'] = is_array($buyerCo['orders'] ?? null) ? $buyerCo['orders'] : [];
            $bOrdIdx = null;
            foreach ($buyerCo['orders'] as $idx => $ordItem) {
                if (is_array($ordItem) && (string)($ordItem['id'] ?? '') === $orderId) {
                    $bOrdIdx = $idx;
                    break;
                }
            }
            if ($bOrdIdx === null || ($buyerCo['orders'][$bOrdIdx]['status'] ?? '') !== 'PENDIENTE_FINANZAS') {
                rollbackQuietly($pdo);
                http_response_code(409);
                echo json_encode(['error' => 'ORDER_NOT_PENDING', 'message' => 'La solicitud B2B no existe o ya no está pendiente de Finanzas.'], JSON_UNESCAPED_UNICODE);
                exit;
            }
            $ordRef = &$buyerCo['orders'][$bOrdIdx];
            if (empty($ordRef['offerId']) && ($ordRef['type'] ?? '') !== 'B2B_BUY_REQUEST') {
                rollbackQuietly($pdo);
                http_response_code(400);
                echo json_encode(['error' => 'INVALID_ORDER_TYPE'], JSON_UNESCAPED_UNICODE);
                exit;
            }
            $offerId = (string)($ordRef['offerId'] ?? '');
            $offerIdx = null;
            foreach ($b2bState['b2bMarket'] as $mIdx => $mItem) {
                if (is_array($mItem) && (string)($mItem['id'] ?? '') === $offerId) {
                    $offerIdx = $mIdx;
                    break;
                }
            }

            if ($offerIdx === null || ($b2bState['b2bMarket'][$offerIdx]['status'] ?? '') !== 'EN_VENTA') {
                $ordRef['status'] = 'CANCELADO_OTRA_EMPRESA';
                $ordRef['updatedAt'] = $now;
                $buyerCo['updatedAt'] = $now;
                $coCache[$buyerCoId] = $buyerCo;
                $b2bState['companies'][$buyerCoId] = $buyerCo;
                $b2bState['version'] = (int)($b2bState['version'] ?? 0) + 1;
                $b2bState['lastUpdated'] = $now;
                $b2bState['sharedUpdatedAt'] = $now;
                $pdo->prepare("INSERT OR REPLACE INTO company_state (company_id, data, version, updated_at) VALUES (:cid, :d, MAX(:v, :gv), :u)")
                    ->execute([':cid' => $buyerCoId, ':d' => json_encode($buyerCo, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES), ':v' => ($coVersions[$buyerCoId] ?? 0) + 1, ':gv' => (int)$b2bState['version'], ':u' => $now]);
                $pdo->prepare("INSERT OR REPLACE INTO state (id, data, updated_at) VALUES ('current', :d, CURRENT_TIMESTAMP)")
                    ->execute([':d' => json_encode($b2bState, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES)]);
                syncStateMeta($pdo, $b2bState);
                commitTx($pdo);
                http_response_code(409);
                echo json_encode(['error' => 'OFFER_NOT_AVAILABLE', 'message' => 'Otra empresa autorizó la compra antes y la pieza ya no está disponible.'], JSON_UNESCAPED_UNICODE);
                exit;
            }

            $offerRef = &$b2bState['b2bMarket'][$offerIdx];
            $sellerCoId = (string)($offerRef['sellerCoId'] ?? '');
            if ($sellerCoId === $buyerCoId) {
                rollbackQuietly($pdo);
                http_response_code(400);
                echo json_encode(['error' => 'SELF_DEALING_FORBIDDEN', 'message' => 'No puedes comprar tus propias ofertas B2B.'], JSON_UNESCAPED_UNICODE);
                exit;
            }
            $price = round(max(0.0, (float)($offerRef['price'] ?? 0)), 2);
            $freeBalBuyer = round($buyerBal - computeCommittedB2CServer($buyerCo), 2);
            if ($buyerBal < $price || $freeBalBuyer < $price) {
                rollbackQuietly($pdo);
                http_response_code(400);
                echo json_encode(['error' => 'INSUFFICIENT_FUNDS', 'message' => 'Saldo libre insuficiente (' . number_format($freeBalBuyer, 2, '.', '') . ' €v libres tras descontar pedidos de taller) para esta compra B2B.'], JSON_UNESCAPED_UNICODE);
                exit;
            }

            $offerRef['status'] = 'EN_ADUANA';
            $offerRef['buyerCoId'] = $buyerCoId;
            $offerRef['buyerName'] = (string)($buyerCo['name'] ?? $buyerCoId);
            $offerRef['updatedAt'] = $now;

            $contractId = 'B2BC-' . substr((string)$now, -4) . '-' . str_pad((string)random_int(0, 999), 3, '0', STR_PAD_LEFT);
            array_unshift($b2bState['b2bContracts'], [
                'id' => $contractId,
                'offerId' => $offerRef['id'],
                'sellerCoId' => $sellerCoId,
                'sellerName' => (string)($offerRef['sellerName'] ?? $sellerCoId),
                'buyerCoId' => $buyerCoId,
                'buyerName' => (string)($buyerCo['name'] ?? $buyerCoId),
                'itemId' => (string)($offerRef['itemId'] ?? ''),
                'itemName' => (string)($offerRef['itemName'] ?? 'Componente'),
                'qty' => max(1, (int)($offerRef['qty'] ?? 1)),
                'category' => (string)($offerRef['category'] ?? 'Componente'),
                'price' => $price,
                'sourceOrderKey' => (string)($offerRef['sourceOrderKey'] ?? ''),
                'sellReason' => (string)($offerRef['sellReason'] ?? $offerRef['obs'] ?? ''),
                'driveUrl' => (string)($offerRef['driveUrl'] ?? ''),
                'buyerDriveUrl' => (string)($ordRef['driveUrl'] ?? ''),
                'buyerOrderId' => $ordRef['id'],
                'status' => 'PENDIENTE_ADUANA',
                'date' => date('d/m/Y, H:i:s'),
                'timestamp' => $now,
                'updatedAt' => $now
            ]);

            $buyerCo['ledger'] = is_array($buyerCo['ledger'] ?? null) ? $buyerCo['ledger'] : [];
            $txId = 'TX-' . strtoupper(base_convert((string)$now, 10, 36)) . '-' . strtoupper(substr(md5(uniqid('', true)), 0, 5));
            array_unshift($buyerCo['ledger'], [
                'id' => $txId,
                'tx_id' => $txId,
                'date' => date('d/m/Y, H:i:s'),
                'concept' => '[RETENCIÓN B2B] Compra autorizada por Finanzas: ' . ($offerRef['itemName'] ?? 'Componente'),
                'dept' => 'ADUANA_B2B',
                'delta' => -$price,
                'timestamp' => $now,
                'final' => 0
            ]);
            $newBuyerBal = $recalcCoBal($buyerCo);
            $buyerCo['ledger'][0]['final'] = $newBuyerBal;

            $ordRef['status'] = 'PENDIENTE_DOCENTE';
            $ordRef['b2bContractId'] = $contractId;
            $ordRef['approvedByFinanzasAt'] = $now;
            $ordRef['updatedAt'] = $now;
            $buyerCo['updatedAt'] = $now;

            $pushCoNotif($buyerCo, 'TECNICO', '🎉 ¡Conseguido! Finanzas autorizó la compra B2B de "' . ($offerRef['itemName'] ?? 'Componente') . '". Bloqueado en Aduana Docente.', 'success', $now, ['view' => 'orders', 'filter' => 'EN_PROCESO', 'dept' => 'TECNICO']);
            $coCache[$buyerCoId] = $buyerCo;
            $modifiedCids[$buyerCoId] = true;

            if ($sellerCoId !== '') {
                $sellerCo = $loadFreshCo($sellerCoId);
                if (is_array($sellerCo)) {
                    $pushCoNotif($sellerCo, 'TECNICO', '🤝 ' . ($buyerCo['name'] ?? $buyerCoId) . ' ha formalizado la compra B2B de tu pieza "' . ($offerRef['itemName'] ?? 'Componente') . '". Esperando validación en Aduana.', 'info', $now, ['view' => 'orders', 'filter' => 'EN_PROCESO', 'dept' => 'TECNICO']);
                    $sellerCo['updatedAt'] = $now;
                    $coCache[$sellerCoId] = $sellerCo;
                    $modifiedCids[$sellerCoId] = true;
                }
            }

            // Cancelar solicitudes competidoras en otras empresas para la misma oferta
            $allCids = array_keys($b2bState['companies']);
            $csAllStmt = $pdo->query("SELECT company_id FROM company_state");
            if ($csAllStmt) {
                while ($r = $csAllStmt->fetch()) {
                    if (!empty($r['company_id']) && !in_array((string)$r['company_id'], $allCids, true)) {
                        $allCids[] = (string)$r['company_id'];
                    }
                }
                $csAllStmt->closeCursor();
            }
            foreach ($allCids as $otherCid) {
                if ((string)$otherCid === $buyerCoId) continue;
                $otherCo = $loadFreshCo((string)$otherCid);
                if (!is_array($otherCo) || empty($otherCo['orders']) || !is_array($otherCo['orders'])) continue;
                $otherChanged = false;
                foreach ($otherCo['orders'] as &$otherOrd) {
                    if (is_array($otherOrd) && (string)($otherOrd['offerId'] ?? '') === $offerId && ($otherOrd['status'] ?? '') === 'PENDIENTE_FINANZAS') {
                        $otherOrd['status'] = 'CANCELADO_OTRA_EMPRESA';
                        $otherOrd['updatedAt'] = $now;
                        $otherChanged = true;
                        $pushCoNotif($otherCo, 'TECNICO', '⚠️ La pieza B2B "' . ($offerRef['itemName'] ?? 'Componente') . '" ha sido adquirida por otra empresa. Tu solicitud se ha cancelado.', 'warning', $now, ['view' => 'orders', 'filter' => 'DENEGADAS', 'dept' => 'TECNICO']);
                        $pushCoNotif($otherCo, 'FINANZAS', '⚠️ La pieza B2B "' . ($offerRef['itemName'] ?? 'Componente') . '" ha sido adquirida por otra empresa. Solicitud cancelada.', 'info', $now, ['view' => 'orders', 'filter' => 'DENEGADAS', 'dept' => 'TECNICO']);
                    }
                }
                unset($otherOrd);
                if ($otherChanged) {
                    $otherCo['updatedAt'] = $now;
                    $coCache[(string)$otherCid] = $otherCo;
                    $modifiedCids[(string)$otherCid] = true;
                }
            }
            $respExtra['contractId'] = $contractId;
        } elseif ($action === 'RESOLVE_B2B_CUSTOMS') {
            if (!$isCoord) {
                rollbackQuietly($pdo);
                http_response_code(403);
                echo json_encode(['error' => 'COORDINATOR_ONLY', 'message' => 'Solo Coordinación puede operar la Aduana B2B.'], JSON_UNESCAPED_UNICODE);
                exit;
            }
            $contractId = trim((string)($inner['contractId'] ?? ''));
            $isApproved = !empty($inner['approved']);
            $customReason = trim((string)($inner['reason'] ?? ''));
            $B2B_CUSTOMS_DENIAL_REASONS_ALLOWED = [
                'Posible práctica antimonopolio o acaparamiento de mercado',
                'Precio desproporcionado o fuera de valor de mercado (especulación)',
                'Indicios de colusión o traspaso de fondos encubierto entre startups',
                'Material incompatible o inadecuado por criterios técnicos o de seguridad',
                'Operación irregular, duplicada o fuera del calendario operativo',
                'No se acredita disponibilidad real o buen estado físico de la pieza'
            ];
            if (!$isApproved && !in_array($customReason, $B2B_CUSTOMS_DENIAL_REASONS_ALLOWED, true)) {
                rollbackQuietly($pdo);
                http_response_code(400);
                echo json_encode(['error' => 'INVALID_CUSTOMS_REASON', 'message' => 'Debes seleccionar un motivo tipificado válido para rechazar el traspaso B2B.'], JSON_UNESCAPED_UNICODE);
                exit;
            }

            $cIdx = null;
            foreach ($b2bState['b2bContracts'] as $idx => $cItem) {
                if (is_array($cItem) && (string)($cItem['id'] ?? '') === $contractId) {
                    $cIdx = $idx;
                    break;
                }
            }
            if ($cIdx === null || ($b2bState['b2bContracts'][$cIdx]['status'] ?? '') !== 'PENDIENTE_ADUANA') {
                rollbackQuietly($pdo);
                http_response_code(409);
                echo json_encode(['error' => 'CONTRACT_NOT_PENDING', 'message' => 'Contrato no válido o ya procesado.'], JSON_UNESCAPED_UNICODE);
                exit;
            }

            $cRef = &$b2bState['b2bContracts'][$cIdx];
            $sellerCoId = (string)($cRef['sellerCoId'] ?? '');
            $buyerCoId = (string)($cRef['buyerCoId'] ?? '');
            $cOfferId = (string)($cRef['offerId'] ?? '');
            $cSourceKey = (string)($cRef['sourceOrderKey'] ?? '');
            $price = round(max(0.0, (float)($cRef['price'] ?? 0)), 2);
            $qty = max(1, (int)($cRef['qty'] ?? 1));
            $sellerCo = $sellerCoId !== '' ? $loadFreshCo($sellerCoId) : null;
            $buyerCo = $buyerCoId !== '' ? $loadFreshCo($buyerCoId) : null;
            $dupCount = 0;

            if ($isApproved) {
                $cRef['status'] = 'APROBADO';
                $cRef['updatedAt'] = $now;

                foreach ($b2bState['b2bMarket'] as &$mOff) {
                    if (!is_array($mOff)) continue;
                    $sameSellerKey = ($cSourceKey !== '' && $sellerCoId !== '' && (string)($mOff['sellerCoId'] ?? '') === $sellerCoId && (string)($mOff['sourceOrderKey'] ?? '') === $cSourceKey);
                    if (($cOfferId !== '' && (string)($mOff['id'] ?? '') === $cOfferId) || $sameSellerKey) {
                        $mOff['status'] = 'VENDIDO';
                        $mOff['updatedAt'] = $now;
                        $mOff['buyerCoId'] = $buyerCoId;
                        $mOff['buyerName'] = (string)($cRef['buyerName'] ?? $buyerCoId);
                        break;
                    }
                }
                unset($mOff);

                if (is_array($sellerCo)) {
                    $sellerCo['ledger'] = is_array($sellerCo['ledger'] ?? null) ? $sellerCo['ledger'] : [];
                    $sTxId = 'TX-' . strtoupper(base_convert((string)$now, 10, 36)) . '-' . strtoupper(substr(md5(uniqid('', true)), 0, 5));
                    array_unshift($sellerCo['ledger'], [
                        'id' => $sTxId,
                        'tx_id' => $sTxId,
                        'date' => date('d/m/Y, H:i:s'),
                        'concept' => '[VENTA B2B APROBADA] Traspaso de ' . ($cRef['itemName'] ?? 'Componente') . ' a ' . ($cRef['buyerName'] ?? $buyerCoId),
                        'dept' => 'ADUANA_B2B',
                        'delta' => $price,
                        'timestamp' => $now,
                        'final' => 0
                    ]);
                    $sNewBal = $recalcCoBal($sellerCo);
                    $sellerCo['ledger'][0]['final'] = $sNewBal;

                    if ($cSourceKey !== '' && !empty($sellerCo['orders']) && is_array($sellerCo['orders'])) {
                        $lastDash = strrpos($cSourceKey, '-');
                        $sOrdId = $lastDash !== false ? substr($cSourceKey, 0, $lastDash) : $cSourceKey;
                        $sItemIdx = $lastDash !== false ? (int)substr($cSourceKey, $lastDash + 1) : -1;
                        foreach ($sellerCo['orders'] as &$sOrd) {
                            if (is_array($sOrd) && (string)($sOrd['id'] ?? '') === $sOrdId && isset($sOrd['items'][$sItemIdx]) && is_array($sOrd['items'][$sItemIdx])) {
                                $sOrd['items'][$sItemIdx]['b2bStatus'] = 'VENDIDO';
                                $sOrd['updatedAt'] = $now;
                                break;
                            }
                        }
                        unset($sOrd);
                    }
                    $sellerCo['updatedAt'] = $now;
                    $pushCoNotif($sellerCo, 'TECNICO', 'Aduana B2B aprobó la venta de "' . ($cRef['itemName'] ?? 'Componente') . '". Ingreso: +' . number_format($price, 2, '.', '') . ' €v.', 'success', $now, ['view' => 'tech_workshop']);
                    $sellerCalcBal = function (array $lArr) use ($sellerCo): float {
                        $tmp = $sellerCo;
                        $tmp['ledger'] = $lArr;
                        $b = (isset($tmp['initialBalance']) && is_numeric($tmp['initialBalance'])) ? (float)$tmp['initialBalance'] : 2400.0;
                        $delSet = array_flip(is_array($tmp['deletedLedgerTxIds'] ?? null) ? array_map('strval', $tmp['deletedLedgerTxIds']) : []);
                        $seen = [];
                        foreach ($lArr as $tx) {
                            if (!is_array($tx)) continue;
                            $idK = (string)($tx['id'] ?? $tx['tx_id'] ?? '');
                            if ($idK !== '' && (isset($delSet[$idK]) || isset($seen[$idK]))) continue;
                            if ($idK !== '') $seen[$idK] = true;
                            $b += (float)($tx['delta'] ?? 0);
                        }
                        return round($b, 2);
                    };
                    autoSettleEligibleContractsServer($sellerCo, $sellerCoId, $b2bState, is_array($b2bState['config'] ?? null) ? $b2bState['config'] : [], $now, $sellerCalcBal);
                    $coCache[$sellerCoId] = $sellerCo;
                    $modifiedCids[$sellerCoId] = true;
                }

                if (is_array($buyerCo)) {
                    $buyerCo['orders'] = is_array($buyerCo['orders'] ?? null) ? $buyerCo['orders'] : [];
                    $unitPrice = round($price / $qty, 6);
                    $foundBuyerOrd = false;
                    foreach ($buyerCo['orders'] as &$bOrd) {
                        if (!is_array($bOrd)) continue;
                        if ((string)($bOrd['b2bContractId'] ?? '') === $contractId || (!empty($cRef['buyerOrderId']) && (string)($bOrd['id'] ?? '') === (string)$cRef['buyerOrderId']) || ($cOfferId !== '' && (string)($bOrd['offerId'] ?? '') === $cOfferId)) {
                            $bOrd['status'] = 'APROBADO_DOCENTE';
                            $bOrd['approvedByDocenteAt'] = $now;
                            $bOrd['updatedAt'] = $now;
                            $bOrd['b2bContractId'] = $contractId;
                            if (isset($bOrd['items'][0]) && is_array($bOrd['items'][0])) {
                                $bOrd['items'][0]['qty'] = $qty;
                                $bOrd['items'][0]['price'] = $unitPrice;
                                $bOrd['items'][0]['lineTotal'] = $price;
                                if (!empty($cRef['itemId']) && (string)($bOrd['items'][0]['catalogItemId'] ?? '') === '') {
                                    $bOrd['items'][0]['catalogItemId'] = (string)$cRef['itemId'];
                                }
                            }
                            $foundBuyerOrd = true;
                            break;
                        }
                    }
                    unset($bOrd);
                    if (!$foundBuyerOrd) {
                        $maxB2bNum = 0;
                        foreach ($buyerCo['orders'] as $exO) {
                            if (is_array($exO) && preg_match('/^B2B-(\d+)$/', (string)($exO['id'] ?? ''), $mB2b)) {
                                $maxB2bNum = max($maxB2bNum, (int)$mB2b[1]);
                            }
                        }
                        $nextOrdNum = 'B2B-' . str_pad((string)($maxB2bNum + 1), 3, '0', STR_PAD_LEFT);
                        array_unshift($buyerCo['orders'], [
                            'id' => $nextOrdNum,
                            'type' => 'B2B_BUY_REQUEST',
                            'offerId' => $cOfferId,
                            'b2bContractId' => $contractId,
                            'driveUrl' => (string)($cRef['buyerDriveUrl'] ?? ''),
                            'sellerDriveUrl' => (string)($cRef['driveUrl'] ?? ''),
                            'items' => [[
                                'id' => 'B2B-ITEM',
                                'catalogItemId' => (string)($cRef['itemId'] ?? ''),
                                'name' => '[B2B] ' . ($cRef['itemName'] ?? 'Componente'),
                                'qty' => $qty,
                                'price' => $unitPrice,
                                'lineTotal' => $price,
                                'category' => (string)($cRef['category'] ?? 'B2B'),
                                'realEur' => 0,
                                'realShop' => 'B2B (' . ($cRef['sellerName'] ?? $sellerCoId) . ')'
                            ]],
                            'total' => $price,
                            'justification' => 'Adquisición en Mercado Secundario B2B a ' . ($cRef['sellerName'] ?? $sellerCoId) . '.',
                            'status' => 'APROBADO_DOCENTE',
                            'date' => date('d/m/Y, H:i:s'),
                            'approvedByDocenteAt' => $now,
                            'updatedAt' => $now
                        ]);
                    }
                    $buyerCo['updatedAt'] = $now;
                    $pushCoNotif($buyerCo, 'OPERACIONES_IA', '🛃 Aduana B2B autorizó el traspaso de "' . ($cRef['itemName'] ?? 'Componente') . '". Registra la recepción física y ensamble en Taller.', 'success', $now, ['view' => 'cart']);
                    $pushCoNotif($buyerCo, 'TECNICO', '🛃 Aduana B2B autorizó tu compra de "' . ($cRef['itemName'] ?? 'Componente') . '". La orden pasa a Operaciones para su recepción física.', 'success', $now, ['view' => 'orders', 'filter' => 'EN_PROCESO', 'dept' => 'TECNICO']);
                    $coCache[$buyerCoId] = $buyerCo;
                    $modifiedCids[$buyerCoId] = true;
                }

                // Blindaje anti-duplicados: cancelar y reembolsar contratos competidores PENDIENTE_ADUANA
                foreach ($b2bState['b2bContracts'] as &$dup) {
                    if (!is_array($dup) || (string)($dup['id'] ?? '') === $contractId || ($dup['status'] ?? '') !== 'PENDIENTE_ADUANA') continue;
                    $sameSellerKeyDup = ($cSourceKey !== '' && $sellerCoId !== '' && (string)($dup['sellerCoId'] ?? '') === $sellerCoId && (string)($dup['sourceOrderKey'] ?? '') === $cSourceKey);
                    $sameOffer = ($cOfferId !== '' && (string)($dup['offerId'] ?? '') === $cOfferId) || $sameSellerKeyDup;
                    if (!$sameOffer) continue;

                    $dup['status'] = 'RECHAZADO_DUPLICADO';
                    $dup['updatedAt'] = $now;
                    $dupCount++;
                    $dupPrice = round(max(0.0, (float)($dup['price'] ?? 0)), 2);
                    $dupBuyerCid = (string)($dup['buyerCoId'] ?? '');
                    if ($dupBuyerCid !== '' && $dupPrice > 0) {
                        $dupCo = $loadFreshCo($dupBuyerCid);
                        if (is_array($dupCo)) {
                            $dupCo['ledger'] = is_array($dupCo['ledger'] ?? null) ? $dupCo['ledger'] : [];
                            $dTxId = 'TX-' . strtoupper(base_convert((string)$now, 10, 36)) . '-' . strtoupper(substr(md5(uniqid('', true)), 0, 5));
                            array_unshift($dupCo['ledger'], [
                                'id' => $dTxId,
                                'tx_id' => $dTxId,
                                'date' => date('d/m/Y, H:i:s'),
                                'concept' => '[REEMBOLSO ADUANA B2B] Oferta adjudicada a otra startup: ' . ($dup['itemName'] ?? 'Componente'),
                                'dept' => 'ADUANA_B2B',
                                'delta' => $dupPrice,
                                'timestamp' => $now,
                                'final' => 0
                            ]);
                            $dNewBal = $recalcCoBal($dupCo);
                            $dupCo['ledger'][0]['final'] = $dNewBal;

                            if (!empty($dupCo['orders']) && is_array($dupCo['orders'])) {
                                foreach ($dupCo['orders'] as &$dOrd) {
                                    if (!is_array($dOrd)) continue;
                                    if ((string)($dOrd['b2bContractId'] ?? '') === (string)$dup['id'] || (!empty($dup['buyerOrderId']) && (string)($dOrd['id'] ?? '') === (string)$dup['buyerOrderId']) || ($cOfferId !== '' && (string)($dOrd['offerId'] ?? '') === $cOfferId)) {
                                        $dOrd['status'] = 'CANCELADO_OTRA_EMPRESA';
                                        $dOrd['cancelledAt'] = $now;
                                        $dOrd['updatedAt'] = $now;
                                        break;
                                    }
                                }
                                unset($dOrd);
                            }
                            $dupCo['updatedAt'] = $now;
                            $pushCoNotif($dupCo, 'FINANZAS', 'Aduana B2B: El lote único de "' . ($dup['itemName'] ?? 'Componente') . '" ya fue adjudicado a ' . ($cRef['buyerName'] ?? $buyerCoId) . '. Importe de ' . number_format($dupPrice, 2, '.', '') . ' €v reembolsado íntegramente.', 'warning', $now, ['view' => 'finance']);
                            $pushCoNotif($dupCo, 'TECNICO', 'Aduana B2B: El lote de "' . ($dup['itemName'] ?? 'Componente') . '" fue adjudicado a ' . ($cRef['buyerName'] ?? $buyerCoId) . '. Orden cancelada y reembolsada.', 'warning', $now, ['view' => 'orders', 'filter' => 'DENEGADAS', 'dept' => 'TECNICO']);
                            $coCache[$dupBuyerCid] = $dupCo;
                            $modifiedCids[$dupBuyerCid] = true;
                        }
                    }
                }
                unset($dup);
            } else {
                $cRef['status'] = 'RECHAZADO';
                if ($customReason !== '') $cRef['rejectionReason'] = $customReason;
                $cRef['updatedAt'] = $now;

                if (is_array($buyerCo)) {
                    $buyerCo['ledger'] = is_array($buyerCo['ledger'] ?? null) ? $buyerCo['ledger'] : [];
                    $rTxId = 'TX-' . strtoupper(base_convert((string)$now, 10, 36)) . '-' . strtoupper(substr(md5(uniqid('', true)), 0, 5));
                    array_unshift($buyerCo['ledger'], [
                        'id' => $rTxId,
                        'tx_id' => $rTxId,
                        'date' => date('d/m/Y, H:i:s'),
                        'concept' => '[REEMBOLSO ADUANA B2B] Contrato rechazado por Aduana: ' . ($cRef['itemName'] ?? 'Componente'),
                        'dept' => 'ADUANA_B2B',
                        'delta' => $price,
                        'timestamp' => $now,
                        'final' => 0
                    ]);
                    $bNewBal = $recalcCoBal($buyerCo);
                    $buyerCo['ledger'][0]['final'] = $bNewBal;

                    if (!empty($buyerCo['orders']) && is_array($buyerCo['orders'])) {
                        foreach ($buyerCo['orders'] as &$bOrd) {
                            if (!is_array($bOrd)) continue;
                            if ((string)($bOrd['b2bContractId'] ?? '') === $contractId || (!empty($cRef['buyerOrderId']) && (string)($bOrd['id'] ?? '') === (string)$cRef['buyerOrderId']) || ($cOfferId !== '' && (string)($bOrd['offerId'] ?? '') === $cOfferId)) {
                                $bOrd['status'] = 'DENEGADO_DOCENTE';
                                if ($customReason !== '') $bOrd['rejectReason'] = $customReason;
                                $bOrd['rejectedByDocenteAt'] = $now;
                                $bOrd['updatedAt'] = $now;
                                break;
                            }
                        }
                        unset($bOrd);
                    }
                    $buyerCo['updatedAt'] = $now;
                    $reasonTxt = $customReason !== '' ? (' Motivo: ' . $customReason) : '';
                    $pushCoNotif($buyerCo, 'FINANZAS', 'Aduana B2B rechazó el contrato #' . $contractId . '. Reembolso: +' . number_format($price, 2, '.', '') . ' €v.' . $reasonTxt, 'warning', $now, ['view' => 'finance']);
                    $pushCoNotif($buyerCo, 'TECNICO', 'Aduana B2B rechazó el contrato #' . $contractId . '. Reembolso tramitado.' . $reasonTxt, 'warning', $now, ['view' => 'orders', 'filter' => 'DENEGADAS', 'dept' => 'TECNICO']);
                    $coCache[$buyerCoId] = $buyerCo;
                    $modifiedCids[$buyerCoId] = true;
                }

                $hasOtherPending = false;
                foreach ($b2bState['b2bContracts'] as $otherC) {
                    if (!is_array($otherC) || (string)($otherC['id'] ?? '') === $contractId || ($otherC['status'] ?? '') !== 'PENDIENTE_ADUANA') continue;
                    $sameSellerKeyOther = ($cSourceKey !== '' && $sellerCoId !== '' && (string)($otherC['sellerCoId'] ?? '') === $sellerCoId && (string)($otherC['sourceOrderKey'] ?? '') === $cSourceKey);
                    if (($cOfferId !== '' && (string)($otherC['offerId'] ?? '') === $cOfferId) || $sameSellerKeyOther) {
                        $hasOtherPending = true;
                        break;
                    }
                }
                if (!$hasOtherPending) {
                    if (is_array($sellerCo)) {
                        if ($cSourceKey !== '' && !empty($sellerCo['orders']) && is_array($sellerCo['orders'])) {
                            $lastDash = strrpos($cSourceKey, '-');
                            $sOrdId = $lastDash !== false ? substr($cSourceKey, 0, $lastDash) : $cSourceKey;
                            $sItemIdx = $lastDash !== false ? (int)substr($cSourceKey, $lastDash + 1) : -1;
                            foreach ($sellerCo['orders'] as &$sOrd) {
                                if (is_array($sOrd) && (string)($sOrd['id'] ?? '') === $sOrdId && isset($sOrd['items'][$sItemIdx]) && is_array($sOrd['items'][$sItemIdx])) {
                                    unset($sOrd['items'][$sItemIdx]['b2bStatus']);
                                    $sOrd['updatedAt'] = $now;
                                    break;
                                }
                            }
                            unset($sOrd);
                        }
                        $sellerCo['updatedAt'] = $now;
                        $reasonTxtSeller = $customReason !== '' ? (' Motivo: ' . $customReason) : '';
                        $pushCoNotif($sellerCo, 'TECNICO', 'Aduana B2B denegó la venta de "' . ($cRef['itemName'] ?? 'Componente') . '". El componente ha vuelto a tu inventario.' . $reasonTxtSeller, 'warning', $now, ['view' => 'tech_workshop']);
                        $coCache[$sellerCoId] = $sellerCo;
                        $modifiedCids[$sellerCoId] = true;
                    }
                    foreach ($b2bState['b2bMarket'] as &$mOff) {
                        if (!is_array($mOff)) continue;
                        $sameSellerKeyMkt = ($cSourceKey !== '' && $sellerCoId !== '' && (string)($mOff['sellerCoId'] ?? '') === $sellerCoId && (string)($mOff['sourceOrderKey'] ?? '') === $cSourceKey);
                        if (($cOfferId !== '' && (string)($mOff['id'] ?? '') === $cOfferId) || $sameSellerKeyMkt) {
                            $mOff['status'] = 'CANCELADO';
                            $mOff['updatedAt'] = $now;
                            break;
                        }
                    }
                    unset($mOff);
                }
            }
            $respExtra['duplicateCount'] = $dupCount;
        } elseif ($action === 'SPLIT_ORDER_ITEM') {
            $targetCid = $isCoord ? trim((string)($inner['coId'] ?? $inner['companyId'] ?? ($auth['coId'] ?? ''))) : (string)($auth['coId'] ?? '');
            $orderId = trim((string)($inner['orderId'] ?? ''));
            $itemIdx = isset($inner['itemIdx']) && is_numeric($inner['itemIdx']) ? (int)$inner['itemIdx'] : -1;
            $splitQty = isset($inner['splitQty']) && is_numeric($inner['splitQty']) ? (int)$inner['splitQty'] : 0;
            if ($targetCid === '' || !isValidCompanyId($targetCid) || !isValidEntityIdServer($orderId) || $itemIdx < 0) {
                rollbackQuietly($pdo);
                http_response_code(400);
                echo json_encode(['error' => 'INVALID_SPLIT_PARAMS', 'message' => 'Parámetros inválidos para dividir el lote.'], JSON_UNESCAPED_UNICODE);
                exit;
            }
            $sellerCo = $loadFreshCo($targetCid);
            if ($sellerCo === null) {
                rollbackQuietly($pdo);
                http_response_code(404);
                echo json_encode(['error' => 'COMPANY_NOT_FOUND'], JSON_UNESCAPED_UNICODE);
                exit;
            }
            $actorRawRoleB2b = strtoupper(trim((string)($auth['role'] ?? '')));
            $auxDeptB2b = strtoupper(trim((string)($sellerCo['auxRoleDept'] ?? '')));
            $effRoleB2b = ($actorRawRoleB2b === 'AUXILIAR' && $auxDeptB2b !== '') ? $auxDeptB2b : $actorRawRoleB2b;
            if (!$isCoord && (!$isStudent || $effRoleB2b !== 'TECNICO')) {
                rollbackQuietly($pdo);
                http_response_code(403);
                echo json_encode(['error' => 'FORBIDDEN_ROLE', 'message' => 'Solo el Departamento Técnico (I+D) puede dividir lotes del taller.'], JSON_UNESCAPED_UNICODE);
                exit;
            }
            $sellerCo['orders'] = is_array($sellerCo['orders'] ?? null) ? $sellerCo['orders'] : [];
            $ordIdxFound = null;
            foreach ($sellerCo['orders'] as $oI => $oR) {
                if (is_array($oR) && (string)($oR['id'] ?? '') === $orderId) {
                    $ordIdxFound = $oI;
                    break;
                }
            }
            if ($ordIdxFound === null || !isset($sellerCo['orders'][$ordIdxFound]['items'][$itemIdx]) || !is_array($sellerCo['orders'][$ordIdxFound]['items'][$itemIdx])) {
                rollbackQuietly($pdo);
                http_response_code(404);
                echo json_encode(['error' => 'ITEM_NOT_FOUND', 'message' => 'Componente no localizado en el inventario.'], JSON_UNESCAPED_UNICODE);
                exit;
            }
            $ordRef = &$sellerCo['orders'][$ordIdxFound];
            $itemRef = &$ordRef['items'][$itemIdx];
            $ordStatusSplit = strtoupper(trim((string)($ordRef['status'] ?? '')));
            if ($ordStatusSplit !== 'EJECUTADO' && empty($itemRef['executed'])) {
                unset($itemRef, $ordRef);
                rollbackQuietly($pdo);
                http_response_code(409);
                echo json_encode(['error' => 'ITEM_NOT_IN_WORKSHOP', 'message' => 'Solo puedes dividir lotes ya recepcionados en Taller.'], JSON_UNESCAPED_UNICODE);
                exit;
            }
            if (in_array((string)($itemRef['b2bStatus'] ?? ''), ['EN_VENTA', 'EN_ADUANA', 'VENDIDO', 'PENDIENTE_FINANZAS', 'RECHAZADO_FINANZAS'], true)) {
                unset($itemRef, $ordRef);
                rollbackQuietly($pdo);
                http_response_code(409);
                echo json_encode(['error' => 'ITEM_LOCKED_B2B', 'message' => 'No puedes dividir este lote porque tiene una operación B2B activa o rechazada. Devuélvelo a stock o reajusta la propuesta primero.'], JSON_UNESCAPED_UNICODE);
                exit;
            }
            $sourceKeySplit = $orderId . '-' . $itemIdx;
            foreach ($b2bState['b2bMarket'] as $mChkSplit) {
                if (is_array($mChkSplit) && (string)($mChkSplit['sellerCoId'] ?? '') === $targetCid && (string)($mChkSplit['sourceOrderKey'] ?? '') === $sourceKeySplit && in_array((string)($mChkSplit['status'] ?? ''), ['PENDIENTE_FINANZAS', 'EN_VENTA', 'EN_ADUANA', 'VENDIDO', 'RECHAZADO_FINANZAS'], true)) {
                    unset($itemRef, $ordRef);
                    rollbackQuietly($pdo);
                    http_response_code(409);
                    echo json_encode(['error' => 'ITEM_LOCKED_B2B', 'message' => 'Este lote tiene una oferta B2B activa o pendiente de devolución a stock.'], JSON_UNESCAPED_UNICODE);
                    exit;
                }
            }
            $totalQty = max(1, (int)($itemRef['qty'] ?? 1));
            if ($splitQty < 1 || $splitQty >= $totalQty) {
                unset($itemRef, $ordRef);
                rollbackQuietly($pdo);
                http_response_code(400);
                echo json_encode(['error' => 'INVALID_SPLIT_QTY', 'message' => 'Cantidad a separar inválida.'], JSON_UNESCAPED_UNICODE);
                exit;
            }
            $itemRef['qty'] = $totalQty - $splitQty;
            $cloned = $itemRef;
            $cloned['qty'] = $splitQty;
            if (isset($itemRef['lineTotal']) && is_numeric($itemRef['lineTotal']) && (float)$itemRef['lineTotal'] > 0) {
                $origLtSplit = round((float)$itemRef['lineTotal'], 2);
                $splitLt = round($origLtSplit * ($splitQty / $totalQty), 2);
                $remLt = round($origLtSplit - $splitLt, 2);
                $itemRef['lineTotal'] = $remLt;
                $cloned['lineTotal'] = $splitLt;
            }
            unset($cloned['b2bStatus'], $cloned['b2bProposedPrice'], $cloned['b2bSuggestedPrice'], $cloned['b2bRejectReason'], $cloned['b2bBuyerCoId'], $cloned['b2bBuyerName'], $cloned['b2bDriveUrl']);
            $ordRef['items'][] = $cloned;
            $ordRef['updatedAt'] = $now;
            $sellerCo['updatedAt'] = $now;
            unset($itemRef, $ordRef);
            $coCache[$targetCid] = $sellerCo;
            $modifiedCids[$targetCid] = true;
        } elseif ($action === 'PROPOSE_B2B_OFFER') {
            $targetCid = $isCoord ? trim((string)($inner['coId'] ?? $inner['companyId'] ?? ($auth['coId'] ?? ''))) : (string)($auth['coId'] ?? '');
            $orderId = trim((string)($inner['orderId'] ?? ''));
            $itemIdx = isset($inner['itemIdx']) && is_numeric($inner['itemIdx']) ? (int)$inner['itemIdx'] : -1;
            $sellQty = isset($inner['sellQty']) && is_numeric($inner['sellQty']) ? (int)$inner['sellQty'] : 0;
            $priceRaw = $inner['price'] ?? null;
            $sellReason = trim((string)($inner['sellReason'] ?? ''));
            $B2B_SELL_REASONS_ALLOWED = [
                'Cambio de diseño del prototipo (ya no lo necesitamos)',
                'Sobrante de unidades tras ajustar el BOM',
                'Necesitamos liquidez (€v) para otras piezas o trámites',
                'Sustituido por otro componente más eficiente',
                'Pedido duplicado o exceso de compra',
                'Material recuperado en buen estado tras pruebas'
            ];
            if ($targetCid === '' || !isValidCompanyId($targetCid) || !isValidEntityIdServer($orderId) || $itemIdx < 0 || !is_numeric($priceRaw) || !is_finite((float)$priceRaw)) {
                rollbackQuietly($pdo);
                http_response_code(400);
                echo json_encode(['error' => 'INVALID_B2B_PROPOSAL', 'message' => 'Datos inválidos para la propuesta B2B.'], JSON_UNESCAPED_UNICODE);
                exit;
            }
            $price = round((float)$priceRaw, 2);
            if ($price < 0.10 || $price > 999.99) {
                rollbackQuietly($pdo);
                http_response_code(400);
                echo json_encode(['error' => 'INVALID_PRICE', 'message' => 'El precio en €v debe estar entre 0,10 y 999,99 €v.'], JSON_UNESCAPED_UNICODE);
                exit;
            }
            if (!in_array($sellReason, $B2B_SELL_REASONS_ALLOWED, true)) {
                rollbackQuietly($pdo);
                http_response_code(400);
                echo json_encode(['error' => 'INVALID_SELL_REASON', 'message' => 'Debes seleccionar un motivo de venta tipificado válido.'], JSON_UNESCAPED_UNICODE);
                exit;
            }
            $driveUrl = '';
            $sellerCo = $loadFreshCo($targetCid);
            if ($sellerCo === null) {
                rollbackQuietly($pdo);
                http_response_code(404);
                echo json_encode(['error' => 'COMPANY_NOT_FOUND'], JSON_UNESCAPED_UNICODE);
                exit;
            }
            $actorRawRoleB2b = strtoupper(trim((string)($auth['role'] ?? '')));
            $auxDeptB2b = strtoupper(trim((string)($sellerCo['auxRoleDept'] ?? '')));
            $effRoleB2b = ($actorRawRoleB2b === 'AUXILIAR' && $auxDeptB2b !== '') ? $auxDeptB2b : $actorRawRoleB2b;
            if (!$isCoord && (!$isStudent || $effRoleB2b !== 'TECNICO')) {
                rollbackQuietly($pdo);
                http_response_code(403);
                echo json_encode(['error' => 'FORBIDDEN_ROLE', 'message' => 'Solo el Departamento Técnico (I+D) puede proponer ventas B2B.'], JSON_UNESCAPED_UNICODE);
                exit;
            }
            $sellerCo['orders'] = is_array($sellerCo['orders'] ?? null) ? $sellerCo['orders'] : [];
            $ordIdxFound = null;
            foreach ($sellerCo['orders'] as $oI => $oR) {
                if (is_array($oR) && (string)($oR['id'] ?? '') === $orderId) {
                    $ordIdxFound = $oI;
                    break;
                }
            }
            if ($ordIdxFound === null || !isset($sellerCo['orders'][$ordIdxFound]['items'][$itemIdx]) || !is_array($sellerCo['orders'][$ordIdxFound]['items'][$itemIdx])) {
                rollbackQuietly($pdo);
                http_response_code(404);
                echo json_encode(['error' => 'ITEM_NOT_FOUND', 'message' => 'Componente no localizado en el inventario.'], JSON_UNESCAPED_UNICODE);
                exit;
            }
            $ordRef = &$sellerCo['orders'][$ordIdxFound];
            $origItem = &$ordRef['items'][$itemIdx];
            $ordStatusUpper = strtoupper(trim((string)($ordRef['status'] ?? '')));
            if ($ordStatusUpper !== 'EJECUTADO' && empty($origItem['executed'])) {
                unset($origItem, $ordRef);
                rollbackQuietly($pdo);
                http_response_code(409);
                echo json_encode(['error' => 'ITEM_NOT_IN_WORKSHOP', 'message' => 'Solo puedes poner en venta B2B componentes ya recepcionados en Taller.'], JSON_UNESCAPED_UNICODE);
                exit;
            }
            if (in_array((string)($origItem['b2bStatus'] ?? ''), ['EN_VENTA', 'EN_ADUANA', 'VENDIDO', 'PENDIENTE_FINANZAS'], true)) {
                unset($origItem, $ordRef);
                rollbackQuietly($pdo);
                http_response_code(409);
                echo json_encode(['error' => 'ITEM_LOCKED_B2B', 'message' => 'Este lote ya tiene una operación B2B activa o vendida.'], JSON_UNESCAPED_UNICODE);
                exit;
            }
            $totalQty = max(1, (int)($origItem['qty'] ?? 1));
            if ($sellQty < 1 || $sellQty > $totalQty) {
                unset($origItem, $ordRef);
                rollbackQuietly($pdo);
                http_response_code(400);
                echo json_encode(['error' => 'INVALID_SELL_QTY', 'message' => 'Cantidad a vender inválida.'], JSON_UNESCAPED_UNICODE);
                exit;
            }
            $minLotPriceB2b = max(0.10, round(0.01 * $sellQty, 2));
            if ($price < $minLotPriceB2b) {
                unset($origItem, $ordRef);
                rollbackQuietly($pdo);
                http_response_code(400);
                echo json_encode(['error' => 'INVALID_PRICE', 'message' => 'El precio mínimo del lote debe ser de ' . number_format($minLotPriceB2b, 2, '.', '') . ' €v (al menos 0.01 €v por unidad).'], JSON_UNESCAPED_UNICODE);
                exit;
            }
            $wasRejectedFin = ((string)($origItem['b2bStatus'] ?? '') === 'RECHAZADO_FINANZAS');
            $origItemKey = $orderId . '-' . $itemIdx;
            $targetIdx = $itemIdx;
            if ($sellQty < $totalQty) {
                $origItem['qty'] = $totalQty - $sellQty;
                $splitItem = $origItem;
                $splitItem['qty'] = $sellQty;
                if (isset($origItem['lineTotal']) && is_numeric($origItem['lineTotal']) && (float)$origItem['lineTotal'] > 0) {
                    $origLtProp = round((float)$origItem['lineTotal'], 2);
                    $splitLtProp = round($origLtProp * ($sellQty / $totalQty), 2);
                    $remLtProp = round($origLtProp - $splitLtProp, 2);
                    $origItem['lineTotal'] = $remLtProp;
                    $splitItem['lineTotal'] = $splitLtProp;
                }
                if ($wasRejectedFin) {
                    unset($origItem['b2bStatus'], $origItem['b2bProposedPrice'], $origItem['b2bSuggestedPrice'], $origItem['b2bRejectReason'], $origItem['b2bBuyerCoId'], $origItem['b2bBuyerName']);
                }
                unset($splitItem['b2bStatus'], $splitItem['b2bProposedPrice'], $splitItem['b2bSuggestedPrice'], $splitItem['b2bRejectReason'], $splitItem['b2bBuyerCoId'], $splitItem['b2bBuyerName']);
                $ordRef['items'][] = $splitItem;
                $targetIdx = count($ordRef['items']) - 1;
            } else {
                $itemKeyBom = $orderId . '-' . $targetIdx;
                $sellerCo['bom'] = array_values(array_filter(is_array($sellerCo['bom'] ?? null) ? $sellerCo['bom'] : [], function ($k) use ($itemKeyBom) {
                    return (string)$k !== $itemKeyBom;
                }));
                $sellerCo['bomUpdatedAt'] = max($now, (int)($sellerCo['bomUpdatedAt'] ?? 0) + 1);
            }
            unset($origItem);
            $ordRef['items'][$targetIdx]['b2bStatus'] = 'PENDIENTE_FINANZAS';
            $ordRef['items'][$targetIdx]['b2bProposedPrice'] = $price;
            $ordRef['items'][$targetIdx]['b2bSellReason'] = $sellReason;
            $ordRef['items'][$targetIdx]['b2bDriveUrl'] = '';
            unset($ordRef['items'][$targetIdx]['b2bRejectReason']);
            $targetItemName = (string)($ordRef['items'][$targetIdx]['name'] ?? 'Componente');
            $targetItemCat = (string)($ordRef['items'][$targetIdx]['category'] ?? 'Componente');
            $rawTargetItemId = trim((string)($ordRef['items'][$targetIdx]['catalogItemId'] ?? ($ordRef['items'][$targetIdx]['id'] ?? '')));
            $targetItemId = ($rawTargetItemId !== '' && strtoupper($rawTargetItemId) !== 'B2B-ITEM') ? $rawTargetItemId : '';
            if ($targetItemId === '' && is_array($b2bState['catalog'] ?? null)) {
                $cleanNormB2b = preg_replace('/^(\[B2B\]\s*)+/i', '', trim($targetItemName));
                $cleanNormB2bLow = mb_strtolower((string)$cleanNormB2b, 'UTF-8');
                foreach ($b2bState['catalog'] as $catItB2b) {
                    if (!is_array($catItB2b)) continue;
                    $catNameLow = mb_strtolower(trim((string)($catItB2b['name'] ?? '')), 'UTF-8');
                    if ($catNameLow !== '' && $catNameLow === $cleanNormB2bLow) {
                        $targetItemId = (string)($catItB2b['id'] ?? '');
                        break;
                    }
                }
            }
            $ordRef['updatedAt'] = $now;
            unset($ordRef);

            $itemKey = $orderId . '-' . $targetIdx;
            $foundOfferIdx = -1;
            foreach ($b2bState['b2bMarket'] as $mIdx => $mOff) {
                if (is_array($mOff) && (string)($mOff['sellerCoId'] ?? '') === $targetCid && (string)($mOff['sourceOrderKey'] ?? '') === $itemKey) {
                    if (in_array((string)($mOff['status'] ?? ''), ['EN_ADUANA', 'VENDIDO'], true)) {
                        rollbackQuietly($pdo);
                        http_response_code(409);
                        echo json_encode(['error' => 'OFFER_LOCKED_IN_CUSTOMS', 'message' => 'Esta oferta ya está en Aduana o vendida.'], JSON_UNESCAPED_UNICODE);
                        exit;
                    }
                    $foundOfferIdx = $mIdx;
                    break;
                }
            }
            if ($foundOfferIdx < 0 && $wasRejectedFin && $sellQty < $totalQty) {
                foreach ($b2bState['b2bMarket'] as $mIdx => $mOff) {
                    if (is_array($mOff) && (string)($mOff['sellerCoId'] ?? '') === $targetCid && (string)($mOff['sourceOrderKey'] ?? '') === $origItemKey && (string)($mOff['status'] ?? '') === 'RECHAZADO_FINANZAS') {
                        $foundOfferIdx = $mIdx;
                        $b2bState['b2bMarket'][$foundOfferIdx]['sourceOrderKey'] = $itemKey;
                        break;
                    }
                }
            }
            if ($foundOfferIdx >= 0) {
                $b2bState['b2bMarket'][$foundOfferIdx]['itemId'] = $targetItemId;
                $b2bState['b2bMarket'][$foundOfferIdx]['qty'] = $sellQty;
                $b2bState['b2bMarket'][$foundOfferIdx]['price'] = $price;
                $b2bState['b2bMarket'][$foundOfferIdx]['driveUrl'] = '';
                $b2bState['b2bMarket'][$foundOfferIdx]['sellReason'] = $sellReason;
                $b2bState['b2bMarket'][$foundOfferIdx]['obs'] = $sellReason;
                $b2bState['b2bMarket'][$foundOfferIdx]['notes'] = $sellReason;
                $b2bState['b2bMarket'][$foundOfferIdx]['status'] = 'PENDIENTE_FINANZAS';
                $b2bState['b2bMarket'][$foundOfferIdx]['rejectReason'] = null;
                $b2bState['b2bMarket'][$foundOfferIdx]['updatedAt'] = $now;
                $offerIdOut = (string)($b2bState['b2bMarket'][$foundOfferIdx]['id'] ?? '');
            } else {
                $offerIdOut = 'LST-' . $now . '-' . mt_rand(10, 99);
                array_unshift($b2bState['b2bMarket'], [
                    'id' => $offerIdOut,
                    'sellerCoId' => $targetCid,
                    'sellerName' => (string)($sellerCo['name'] ?? $targetCid),
                    'itemId' => $targetItemId,
                    'itemName' => $targetItemName,
                    'category' => $targetItemCat,
                    'qty' => $sellQty,
                    'price' => $price,
                    'driveUrl' => '',
                    'sellReason' => $sellReason,
                    'obs' => $sellReason,
                    'notes' => $sellReason,
                    'status' => 'PENDIENTE_FINANZAS',
                    'sourceOrderKey' => $itemKey,
                    'date' => date('d/m/Y'),
                    'timestamp' => $now,
                    'updatedAt' => $now
                ]);
            }
            $pushCoNotif($sellerCo, 'FINANZAS', 'I+D propone venta B2B de "' . $targetItemName . '" (x' . $sellQty . ') por ' . number_format($price, 2, '.', '') . ' €v. Revisa la propuesta en Órdenes.', 'info', $now, ['view' => 'finance']);
            $sellerCo['updatedAt'] = $now;
            $coCache[$targetCid] = $sellerCo;
            $modifiedCids[$targetCid] = true;
            $respExtra['offerId'] = $offerIdOut;
        } elseif ($action === 'REVIEW_B2B_OFFER') {
            $offerId = trim((string)($inner['offerId'] ?? ''));
            $decision = strtoupper(trim((string)($inner['decision'] ?? '')));
            if (!isValidEntityIdServer($offerId) || !in_array($decision, ['APPROVE', 'REJECT'], true)) {
                rollbackQuietly($pdo);
                http_response_code(400);
                echo json_encode(['error' => 'INVALID_REVIEW_PARAMS'], JSON_UNESCAPED_UNICODE);
                exit;
            }
            $offerIdxFound = null;
            foreach ($b2bState['b2bMarket'] as $mIdx => $mOff) {
                if (is_array($mOff) && (string)($mOff['id'] ?? '') === $offerId) {
                    $offerIdxFound = $mIdx;
                    break;
                }
            }
            if ($offerIdxFound === null) {
                rollbackQuietly($pdo);
                http_response_code(404);
                echo json_encode(['error' => 'OFFER_NOT_FOUND', 'message' => 'Oferta B2B no localizada.'], JSON_UNESCAPED_UNICODE);
                exit;
            }
            $offerRef = &$b2bState['b2bMarket'][$offerIdxFound];
            $targetCid = (string)($offerRef['sellerCoId'] ?? '');
            $sellerCo = $loadFreshCo($targetCid);
            if ($sellerCo === null) {
                unset($offerRef);
                rollbackQuietly($pdo);
                http_response_code(404);
                echo json_encode(['error' => 'COMPANY_NOT_FOUND'], JSON_UNESCAPED_UNICODE);
                exit;
            }
            $actorRawRoleB2b = strtoupper(trim((string)($auth['role'] ?? '')));
            $auxDeptB2b = strtoupper(trim((string)($sellerCo['auxRoleDept'] ?? '')));
            $effRoleB2b = ($actorRawRoleB2b === 'AUXILIAR' && $auxDeptB2b !== '') ? $auxDeptB2b : $actorRawRoleB2b;
            if (!$isCoord && (!$isStudent || (string)($auth['coId'] ?? '') !== $targetCid || $effRoleB2b !== 'FINANZAS')) {
                unset($offerRef);
                rollbackQuietly($pdo);
                http_response_code(403);
                echo json_encode(['error' => 'FORBIDDEN_ROLE', 'message' => 'Solo el Departamento de Finanzas de la empresa vendedora puede revisar esta oferta B2B.'], JSON_UNESCAPED_UNICODE);
                exit;
            }
            if ((string)($offerRef['status'] ?? '') !== 'PENDIENTE_FINANZAS') {
                unset($offerRef);
                rollbackQuietly($pdo);
                http_response_code(409);
                echo json_encode(['error' => 'OFFER_ALREADY_REVIEWED', 'message' => 'Esta propuesta B2B ya ha sido tramitada.'], JSON_UNESCAPED_UNICODE);
                exit;
            }
            $allowedB2bSellRejectReasons = [
                'Precio propuesto no competitivo o alejado del mercado',
                'Margen de amortización insuficiente para la tesorería',
                'Estrategia de tesorería: conviene conservar la pieza en inventario',
                'Motivo de desinversión no justificado para esta fase'
            ];
            $newStatusB2b = ($decision === 'APPROVE') ? 'EN_VENTA' : 'RECHAZADO_FINANZAS';
            if ($decision === 'REJECT') {
                $rejReasonB2b = trim((string)($inner['reason'] ?? ''));
                if (!in_array($rejReasonB2b, $allowedB2bSellRejectReasons, true)) {
                    unset($offerRef);
                    rollbackQuietly($pdo);
                    http_response_code(400);
                    echo json_encode(['error' => 'INVALID_REASON', 'message' => 'Debes seleccionar un motivo tipificado válido.'], JSON_UNESCAPED_UNICODE);
                    exit;
                }
                $counterRaw = $inner['counterPrice'] ?? null;
                $offerQtyRej = max(1, (int)($offerRef['qty'] ?? 1));
                $minCounterPrice = max(0.10, round(0.01 * $offerQtyRej, 2));
                if (!is_numeric($counterRaw) || !is_finite((float)$counterRaw) || round((float)$counterRaw, 2) < $minCounterPrice || round((float)$counterRaw, 2) > 999.99) {
                    unset($offerRef);
                    rollbackQuietly($pdo);
                    http_response_code(400);
                    echo json_encode(['error' => 'INVALID_PRICE', 'message' => 'Introduce un precio sugerido válido entre ' . number_format($minCounterPrice, 2, ',', '') . ' y 999,99 €v.'], JSON_UNESCAPED_UNICODE);
                    exit;
                }
                $counterPrice = round((float)$counterRaw, 2);
                $offerRef['rejectReason'] = $rejReasonB2b;
                $offerRef['suggestedPrice'] = $counterPrice;
            }
            $offerRef['status'] = $newStatusB2b;
            $offerRef['updatedAt'] = $now;
            $srcKey = (string)($offerRef['sourceOrderKey'] ?? '');
            $itemNameNotif = (string)($offerRef['itemName'] ?? 'Componente');
            $offerPriceNotif = (float)($offerRef['price'] ?? 0);
            unset($offerRef);

            if ($srcKey !== '' && !empty($sellerCo['orders']) && is_array($sellerCo['orders'])) {
                $dashPos = strrpos($srcKey, '-');
                $ordIdLink = $dashPos !== false ? substr($srcKey, 0, $dashPos) : $srcKey;
                $itIdxLink = $dashPos !== false ? (int)substr($srcKey, $dashPos + 1) : -1;
                foreach ($sellerCo['orders'] as &$oL) {
                    if (is_array($oL) && (string)($oL['id'] ?? '') === $ordIdLink && $itIdxLink >= 0 && isset($oL['items'][$itIdxLink]) && is_array($oL['items'][$itIdxLink])) {
                        $oL['items'][$itIdxLink]['b2bStatus'] = $newStatusB2b;
                        if ($decision === 'REJECT') {
                            $oL['items'][$itIdxLink]['b2bRejectReason'] = $rejReasonB2b;
                            $oL['items'][$itIdxLink]['b2bSuggestedPrice'] = $counterPrice;
                        }
                        $oL['updatedAt'] = $now;
                        break;
                    }
                }
                unset($oL);
            }
            if ($decision === 'APPROVE') {
                $pushCoNotif($sellerCo, 'TECNICO', 'Finanzas ha aprobado y publicado en B2B: ' . $itemNameNotif . ' por ' . number_format($offerPriceNotif, 2, '.', '') . ' €v.', 'success', $now, ['view' => 'market']);
            } else {
                $pushCoNotif($sellerCo, 'TECNICO', 'Finanzas ha devuelto la propuesta B2B de "' . $itemNameNotif . '". Precio sugerido: ' . number_format($counterPrice, 2, '.', '') . ' €v.', 'warning', $now, ['view' => 'tech_workshop']);
            }
            $sellerCo['updatedAt'] = $now;
            $coCache[$targetCid] = $sellerCo;
            $modifiedCids[$targetCid] = true;
        } elseif ($action === 'WITHDRAW_B2B_OFFER') {
            $offerId = trim((string)($inner['offerId'] ?? ''));
            if (!isValidEntityIdServer($offerId)) {
                rollbackQuietly($pdo);
                http_response_code(400);
                echo json_encode(['error' => 'INVALID_OFFER_ID'], JSON_UNESCAPED_UNICODE);
                exit;
            }
            $offerIdxFound = null;
            foreach ($b2bState['b2bMarket'] as $mIdx => $mOff) {
                if (is_array($mOff) && (string)($mOff['id'] ?? '') === $offerId) {
                    $offerIdxFound = $mIdx;
                    break;
                }
            }
            if ($offerIdxFound === null) {
                rollbackQuietly($pdo);
                http_response_code(404);
                echo json_encode(['error' => 'OFFER_NOT_FOUND', 'message' => 'Oferta no localizada.'], JSON_UNESCAPED_UNICODE);
                exit;
            }
            $offerRef = &$b2bState['b2bMarket'][$offerIdxFound];
            $targetCid = (string)($offerRef['sellerCoId'] ?? '');
            $sellerCo = $loadFreshCo($targetCid);
            if ($sellerCo === null) {
                unset($offerRef);
                rollbackQuietly($pdo);
                http_response_code(404);
                echo json_encode(['error' => 'COMPANY_NOT_FOUND'], JSON_UNESCAPED_UNICODE);
                exit;
            }
            $curOfferSt = (string)($offerRef['status'] ?? '');
            $actorRawRoleB2b = strtoupper(trim((string)($auth['role'] ?? '')));
            $auxDeptB2b = strtoupper(trim((string)($sellerCo['auxRoleDept'] ?? '')));
            $effRoleB2b = ($actorRawRoleB2b === 'AUXILIAR' && $auxDeptB2b !== '') ? $auxDeptB2b : $actorRawRoleB2b;
            $canWithdrawOffer = $isCoord || (
                $isStudent &&
                (string)($auth['coId'] ?? '') === $targetCid &&
                ($effRoleB2b === 'FINANZAS' || ($effRoleB2b === 'TECNICO' && $curOfferSt === 'PENDIENTE_FINANZAS'))
            );
            if (!$canWithdrawOffer) {
                unset($offerRef);
                rollbackQuietly($pdo);
                http_response_code(403);
                echo json_encode(['error' => 'FORBIDDEN_ROLE', 'message' => 'Solo Finanzas (o I+D mientras esté pendiente de Finanzas) puede retirar esta propuesta B2B.'], JSON_UNESCAPED_UNICODE);
                exit;
            }
            $srcKey = (string)($offerRef['sourceOrderKey'] ?? '');
            $inCustoms = in_array($curOfferSt, ['EN_ADUANA', 'VENDIDO'], true);
            if (!$inCustoms) {
                foreach ($b2bState['b2bContracts'] as $bcChk) {
                    if (!is_array($bcChk)) continue;
                    $bcSt = (string)($bcChk['status'] ?? '');
                    if (!in_array($bcSt, ['PENDIENTE_ADUANA', 'APROBADO'], true)) continue;
                    $sameOffer = ((string)($bcChk['offerId'] ?? '') === $offerId);
                    $sameSellerKey = ($srcKey !== '' && (string)($bcChk['sellerCoId'] ?? '') === $targetCid && (string)($bcChk['sourceOrderKey'] ?? '') === $srcKey);
                    if ($sameOffer || $sameSellerKey) {
                        $inCustoms = true;
                        break;
                    }
                }
            }
            if ($inCustoms) {
                unset($offerRef);
                rollbackQuietly($pdo);
                http_response_code(409);
                echo json_encode(['error' => 'OFFER_LOCKED_IN_CUSTOMS', 'message' => 'No se puede retirar del mercado porque una startup ya ha adquirido este lote y está en trámite aduanero.'], JSON_UNESCAPED_UNICODE);
                exit;
            }
            if (!in_array($curOfferSt, ['', 'PENDIENTE_FINANZAS', 'EN_VENTA'], true)) {
                unset($offerRef);
                rollbackQuietly($pdo);
                http_response_code(409);
                echo json_encode(['error' => 'OFFER_NOT_WITHDRAWABLE', 'message' => 'Esta oferta B2B ya no puede retirarse en su estado actual.'], JSON_UNESCAPED_UNICODE);
                exit;
            }
            $offerRef['status'] = 'RETIRADO';
            $offerRef['updatedAt'] = $now;
            $itemNameW = (string)($offerRef['itemName'] ?? 'Componente');
            unset($offerRef);

            if ($srcKey !== '' && !empty($sellerCo['orders']) && is_array($sellerCo['orders'])) {
                $dashPos = strrpos($srcKey, '-');
                $ordIdLink = $dashPos !== false ? substr($srcKey, 0, $dashPos) : $srcKey;
                $itIdxLink = $dashPos !== false ? (int)substr($srcKey, $dashPos + 1) : -1;
                foreach ($sellerCo['orders'] as &$oL) {
                    if (is_array($oL) && (string)($oL['id'] ?? '') === $ordIdLink && $itIdxLink >= 0 && isset($oL['items'][$itIdxLink]) && is_array($oL['items'][$itIdxLink])) {
                        unset($oL['items'][$itIdxLink]['b2bStatus'], $oL['items'][$itIdxLink]['b2bProposedPrice'], $oL['items'][$itIdxLink]['b2bSuggestedPrice'], $oL['items'][$itIdxLink]['b2bRejectReason']);
                        $oL['updatedAt'] = $now;
                        break;
                    }
                }
                unset($oL);
            }
            if ($effRoleB2b === 'TECNICO') {
                $pushCoNotif($sellerCo, 'FINANZAS', 'I+D ha cancelado su propuesta B2B pendiente: ' . $itemNameW . '. Pieza devuelta al inventario de taller.', 'info', $now, ['view' => 'orders']);
            } else {
                $pushCoNotif($sellerCo, 'TECNICO', 'Finanzas ha retirado del mercado B2B: ' . $itemNameW . '. Devuelto al inventario de taller.', 'info', $now, ['view' => 'tech_workshop']);
            }
            $sellerCo['updatedAt'] = $now;
            $coCache[$targetCid] = $sellerCo;
            $modifiedCids[$targetCid] = true;
        } elseif ($action === 'CANCEL_REJECTED_B2B_OFFER') {
            $targetCid = $isCoord ? trim((string)($inner['coId'] ?? $inner['companyId'] ?? ($auth['coId'] ?? ''))) : (string)($auth['coId'] ?? '');
            $orderId = trim((string)($inner['orderId'] ?? ''));
            $itemIdx = isset($inner['itemIdx']) && is_numeric($inner['itemIdx']) ? (int)$inner['itemIdx'] : -1;
            if ($targetCid === '' || !isValidCompanyId($targetCid) || !isValidEntityIdServer($orderId) || $itemIdx < 0) {
                rollbackQuietly($pdo);
                http_response_code(400);
                echo json_encode(['error' => 'INVALID_CANCEL_PARAMS', 'message' => 'Parámetros inválidos para devolver el lote a stock.'], JSON_UNESCAPED_UNICODE);
                exit;
            }
            $sellerCo = $loadFreshCo($targetCid);
            if ($sellerCo === null) {
                rollbackQuietly($pdo);
                http_response_code(404);
                echo json_encode(['error' => 'COMPANY_NOT_FOUND'], JSON_UNESCAPED_UNICODE);
                exit;
            }
            $actorRawRoleB2b = strtoupper(trim((string)($auth['role'] ?? '')));
            $auxDeptB2b = strtoupper(trim((string)($sellerCo['auxRoleDept'] ?? '')));
            $effRoleB2b = ($actorRawRoleB2b === 'AUXILIAR' && $auxDeptB2b !== '') ? $auxDeptB2b : $actorRawRoleB2b;
            if (!$isCoord && (!$isStudent || $effRoleB2b !== 'TECNICO')) {
                rollbackQuietly($pdo);
                http_response_code(403);
                echo json_encode(['error' => 'FORBIDDEN_ROLE', 'message' => 'Solo el Departamento Técnico (I+D) puede devolver piezas rechazadas a stock.'], JSON_UNESCAPED_UNICODE);
                exit;
            }
            $sellerCo['orders'] = is_array($sellerCo['orders'] ?? null) ? $sellerCo['orders'] : [];
            $ordIdxFound = null;
            foreach ($sellerCo['orders'] as $oI => $oR) {
                if (is_array($oR) && (string)($oR['id'] ?? '') === $orderId) {
                    $ordIdxFound = $oI;
                    break;
                }
            }
            if ($ordIdxFound === null || !isset($sellerCo['orders'][$ordIdxFound]['items'][$itemIdx]) || !is_array($sellerCo['orders'][$ordIdxFound]['items'][$itemIdx])) {
                rollbackQuietly($pdo);
                http_response_code(404);
                echo json_encode(['error' => 'ITEM_NOT_FOUND', 'message' => 'Componente no localizado en el inventario.'], JSON_UNESCAPED_UNICODE);
                exit;
            }
            $ordRef = &$sellerCo['orders'][$ordIdxFound];
            $itemRef = &$ordRef['items'][$itemIdx];
            if ((string)($itemRef['b2bStatus'] ?? '') !== 'RECHAZADO_FINANZAS') {
                unset($itemRef, $ordRef);
                rollbackQuietly($pdo);
                http_response_code(409);
                echo json_encode(['error' => 'ITEM_NOT_REJECTED', 'message' => 'Esta partida no se encuentra en estado devuelto por Finanzas.'], JSON_UNESCAPED_UNICODE);
                exit;
            }
            $srcKeyCancel = $orderId . '-' . $itemIdx;
            foreach ($b2bState['b2bMarket'] as $mChkCan) {
                if (is_array($mChkCan) && (string)($mChkCan['sellerCoId'] ?? '') === $targetCid && (string)($mChkCan['sourceOrderKey'] ?? '') === $srcKeyCancel && in_array((string)($mChkCan['status'] ?? ''), ['EN_ADUANA', 'VENDIDO'], true)) {
                    unset($itemRef, $ordRef);
                    rollbackQuietly($pdo);
                    http_response_code(409);
                    echo json_encode(['error' => 'OFFER_LOCKED_IN_CUSTOMS', 'message' => 'Esta oferta ya está en Aduana o vendida.'], JSON_UNESCAPED_UNICODE);
                    exit;
                }
            }
            unset($itemRef['b2bStatus'], $itemRef['b2bProposedPrice'], $itemRef['b2bSuggestedPrice'], $itemRef['b2bRejectReason'], $itemRef['b2bBuyerCoId'], $itemRef['b2bBuyerName']);
            $ordRef['updatedAt'] = $now;
            unset($itemRef, $ordRef);
            foreach ($b2bState['b2bMarket'] as &$mOffCan) {
                if (is_array($mOffCan) && (string)($mOffCan['sellerCoId'] ?? '') === $targetCid && (string)($mOffCan['sourceOrderKey'] ?? '') === $srcKeyCancel && (string)($mOffCan['status'] ?? '') === 'RECHAZADO_FINANZAS') {
                    $mOffCan['status'] = 'RETIRADO';
                    $mOffCan['updatedAt'] = $now;
                }
            }
            unset($mOffCan);
            $sellerCo['updatedAt'] = $now;
            $coCache[$targetCid] = $sellerCo;
            $modifiedCids[$targetCid] = true;
        } elseif ($action === 'REQUEST_B2B_PURCHASE') {
            $buyerCoId = $isCoord ? trim((string)($inner['coId'] ?? $inner['companyId'] ?? ($auth['coId'] ?? ''))) : (string)($auth['coId'] ?? '');
            $offerId = trim((string)($inner['offerId'] ?? ''));
            $driveUrl = '';
            if ($buyerCoId === '' || !isValidCompanyId($buyerCoId) || !isValidEntityIdServer($offerId)) {
                rollbackQuietly($pdo);
                http_response_code(400);
                echo json_encode(['error' => 'INVALID_B2B_PURCHASE_PARAMS', 'message' => 'Datos inválidos para solicitar la compra B2B.'], JSON_UNESCAPED_UNICODE);
                exit;
            }
            $buyerCo = $loadFreshCo($buyerCoId);
            if ($buyerCo === null) {
                rollbackQuietly($pdo);
                http_response_code(404);
                echo json_encode(['error' => 'COMPANY_NOT_FOUND'], JSON_UNESCAPED_UNICODE);
                exit;
            }
            $actorRawRoleB2b = strtoupper(trim((string)($auth['role'] ?? '')));
            $auxDeptB2b = strtoupper(trim((string)($buyerCo['auxRoleDept'] ?? '')));
            $effRoleB2b = ($actorRawRoleB2b === 'AUXILIAR' && $auxDeptB2b !== '') ? $auxDeptB2b : $actorRawRoleB2b;
            if (!$isCoord && (!$isStudent || $effRoleB2b !== 'TECNICO')) {
                rollbackQuietly($pdo);
                http_response_code(403);
                echo json_encode(['error' => 'FORBIDDEN_ROLE', 'message' => 'Solo el Departamento Técnico (I+D) puede solicitar compras B2B.'], JSON_UNESCAPED_UNICODE);
                exit;
            }
            $offerFound = null;
            foreach ($b2bState['b2bMarket'] as $mIt) {
                if (is_array($mIt) && (string)($mIt['id'] ?? '') === $offerId) {
                    $offerFound = $mIt;
                    break;
                }
            }
            if (!$offerFound || (string)($offerFound['status'] ?? '') !== 'EN_VENTA') {
                rollbackQuietly($pdo);
                http_response_code(409);
                echo json_encode(['error' => 'OFFER_NOT_AVAILABLE', 'message' => 'Esta oferta B2B ya no está disponible en el mercado.'], JSON_UNESCAPED_UNICODE);
                exit;
            }
            $sellerCoId = (string)($offerFound['sellerCoId'] ?? '');
            if ($sellerCoId === $buyerCoId) {
                rollbackQuietly($pdo);
                http_response_code(400);
                echo json_encode(['error' => 'SELF_DEALING_FORBIDDEN', 'message' => 'No puedes comprar tus propias ofertas B2B.'], JSON_UNESCAPED_UNICODE);
                exit;
            }
            $buyerBal = $recalcCoBal($buyerCo);
            if ($buyerBal <= 0.0) {
                rollbackQuietly($pdo);
                http_response_code(409);
                echo json_encode(['error' => 'BANKRUPT_LOCK', 'message' => 'Empresa en números rojos: recupera liquidez antes de solicitar compras B2B.'], JSON_UNESCAPED_UNICODE);
                exit;
            }
            $offerPrice = round(max(0.0, (float)($offerFound['price'] ?? 0)), 2);
            $offerQty = max(1, (int)($offerFound['qty'] ?? 1));
            $freeBalBuyer = round($buyerBal - computeCommittedB2CServer($buyerCo), 2);
            if ($buyerBal < $offerPrice || $freeBalBuyer < $offerPrice) {
                rollbackQuietly($pdo);
                http_response_code(409);
                echo json_encode(['error' => 'INSUFFICIENT_FUNDS', 'message' => 'Saldo libre insuficiente (' . number_format($freeBalBuyer, 2, '.', '') . ' €v libres) para esta compra B2B de ' . number_format($offerPrice, 2, '.', '') . ' €v.'], JSON_UNESCAPED_UNICODE);
                exit;
            }
            $buyerCo['orders'] = is_array($buyerCo['orders'] ?? null) ? $buyerCo['orders'] : [];
            $maxB2bOrdNum = 0;
            $existingOrderIds = [];
            foreach ($buyerCo['orders'] as $exO) {
                if (!is_array($exO)) continue;
                $exOid = (string)($exO['id'] ?? '');
                if ($exOid !== '') $existingOrderIds[$exOid] = true;
                if ((string)($exO['offerId'] ?? '') === $offerId && in_array((string)($exO['status'] ?? ''), ['PENDIENTE_FINANZAS', 'PENDIENTE_DOCENTE'], true)) {
                    rollbackQuietly($pdo);
                    http_response_code(409);
                    echo json_encode(['error' => 'DUPLICATE_B2B_REQUEST', 'message' => 'Ya existe una solicitud pendiente para esta pieza B2B.'], JSON_UNESCAPED_UNICODE);
                    exit;
                }
                if (preg_match('/^B2B-(\d+)$/', $exOid, $mB2b)) {
                    $maxB2bOrdNum = max($maxB2bOrdNum, (int)$mB2b[1]);
                }
            }
            $seqB2b = $maxB2bOrdNum + 1;
            $newB2bOrderId = 'B2B-' . str_pad((string)$seqB2b, 3, '0', STR_PAD_LEFT);
            while (isset($existingOrderIds[$newB2bOrderId])) {
                $seqB2b++;
                $newB2bOrderId = 'B2B-' . str_pad((string)$seqB2b, 3, '0', STR_PAD_LEFT);
            }
            $unitPriceB2b = round($offerPrice / $offerQty, 6);
            $newB2bReq = [
                'id' => $newB2bOrderId,
                'type' => 'B2B_BUY_REQUEST',
                'offerId' => $offerId,
                'itemId' => (string)($offerFound['itemId'] ?? ''),
                'sellReason' => (string)($offerFound['sellReason'] ?? $offerFound['obs'] ?? ''),
                'sellerCoId' => $sellerCoId,
                'sellerName' => (string)($offerFound['sellerName'] ?? $sellerCoId),
                'sellerDriveUrl' => (string)($offerFound['driveUrl'] ?? ''),
                'driveUrl' => $driveUrl,
                'items' => [[
                    'id' => 'B2B-ITEM',
                    'catalogItemId' => (string)($offerFound['itemId'] ?? ''),
                    'name' => '[B2B] ' . ($offerFound['itemName'] ?? 'Componente'),
                    'qty' => $offerQty,
                    'price' => $unitPriceB2b,
                    'lineTotal' => $offerPrice,
                    'category' => (string)($offerFound['category'] ?? 'Componente')
                ]],
                'total' => $offerPrice,
                'status' => 'PENDIENTE_FINANZAS',
                'date' => date('d/m/Y, H:i:s'),
                'timestamp' => $now,
                'updatedAt' => $now
            ];
            array_unshift($buyerCo['orders'], $newB2bReq);
            $pushCoNotif($buyerCo, 'FINANZAS', '🤝 Técnico ha solicitado adquirir la pieza B2B "' . ($offerFound['itemName'] ?? 'Componente') . '" (' . number_format($offerPrice, 2, '.', '') . ' €v, Orden #' . $newB2bOrderId . '). Autoriza antes de que otra empresa la compre.', 'warning', $now, ['view' => 'finance']);
            $buyerCo['updatedAt'] = $now;
            $coCache[$buyerCoId] = $buyerCo;
            $modifiedCids[$buyerCoId] = true;
            $respExtra['orderId'] = $newB2bOrderId;
        } else {
            rollbackQuietly($pdo);
            http_response_code(400);
            echo json_encode(['error' => 'UNKNOWN_B2B_ACTION', 'action' => $action]);
            exit;
        }

        $b2bState['version'] = (int)($b2bState['version'] ?? 0) + 1;
        $b2bState['lastUpdated'] = $now;
        $b2bState['sharedUpdatedAt'] = $now;
        foreach (array_keys($modifiedCids) as $mCidPre) {
            if (isset($coCache[$mCidPre]) && is_array($coCache[$mCidPre])) {
                $b2bState['companies'][$mCidPre] = $coCache[$mCidPre];
            }
        }
        if ($action === 'CLAIM_B2B_OFFER' && !empty($buyerCoId) && !empty($isStudent)) {
            $evClaim = evaluateAchievementsServer($pdo, $b2bState, (string)$buyerCoId, 'CLAIM_B2B_OFFER', ['isStudentActor' => true]);
            foreach (($evClaim['modifiedCompanyIds'] ?? []) as $evMCid) {
                $evMCidStr = (string)$evMCid;
                if (isset($b2bState['companies'][$evMCidStr]) && is_array($b2bState['companies'][$evMCidStr])) {
                    $coCache[$evMCidStr] = $b2bState['companies'][$evMCidStr];
                    $modifiedCids[$evMCidStr] = true;
                }
            }
        } elseif ($action === 'RESOLVE_B2B_CUSTOMS' && !empty($isApproved)) {
            foreach (array_filter([(string)($sellerCoId ?? ''), (string)($buyerCoId ?? '')]) as $achB2bCid) {
                $evB2b = evaluateAchievementsServer($pdo, $b2bState, $achB2bCid, 'RESOLVE_B2B_CUSTOMS', []);
                foreach (($evB2b['modifiedCompanyIds'] ?? []) as $evMCid) {
                    $evMCidStr = (string)$evMCid;
                    if (isset($b2bState['companies'][$evMCidStr]) && is_array($b2bState['companies'][$evMCidStr])) {
                        $coCache[$evMCidStr] = $b2bState['companies'][$evMCidStr];
                        $modifiedCids[$evMCidStr] = true;
                    }
                }
            }
        }

        $csSaveStmt = $pdo->prepare("INSERT OR REPLACE INTO company_state (company_id, data, version, updated_at) VALUES (:cid, :data, MAX(COALESCE((SELECT version FROM company_state WHERE company_id = :cid), 0) + 1, :ver), :upd)");
        foreach (array_keys($modifiedCids) as $mCid) {
            if (!isset($coCache[$mCid]) || !is_array($coCache[$mCid])) continue;
            stripDangerousUrlsRecursive($coCache[$mCid]);
            $b2bState['companies'][$mCid] = $coCache[$mCid];
            $csSaveStmt->execute([
                ':cid' => $mCid,
                ':data' => json_encode($coCache[$mCid], JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES),
                ':ver' => (int)$b2bState['version'],
                ':upd' => $now
            ]);
        }

        stripDangerousUrlsRecursive($b2bState);
        $pdo->prepare("INSERT OR REPLACE INTO state (id, data, updated_at) VALUES ('current', :data, CURRENT_TIMESTAMP)")
            ->execute([':data' => json_encode($b2bState, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES)]);
        syncStateMeta($pdo, $b2bState);
        commitTx($pdo);

        echo json_encode(array_merge([
            'ok' => true,
            'success' => true,
            'action' => $action,
            'version' => $b2bState['version'],
            'updatedAt' => $now
        ], $respExtra), JSON_UNESCAPED_UNICODE);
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
        $stmt->closeCursor();

        $co = null;
        $version = 1;
        if ($row && !empty($row['data'])) {
            $co = json_decode($row['data'], true);
            $version = (int)$row['version'];
        }

        if (!$co) {
            $stmtLegacy = $pdo->query("SELECT data FROM state WHERE id = 'current'");
            $sRow = $stmtLegacy ? $stmtLegacy->fetch() : null;
            if ($stmtLegacy) $stmtLegacy->closeCursor();
            if ($sRow && !empty($sRow['data'])) {
                $legacyData = json_decode($sRow['data'], true);
                if (!empty($legacyData['companies'][$cid])) {
                    $co = $legacyData['companies'][$cid];
                    $version = (int)($legacyData['version'] ?? 1);
                }
            }
        }

        if (!$co && isBuiltinSandboxCid($cid)) {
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
                    json_extract(data, '$.\"companies\".\"' || :cid || '\"') AS state_co,
                    json_extract(data, '$.\"companies\".\"' || :cid || '\".authVault') AS vlt,
                    json_extract(data, '$.\"companies\".\"' || :cid || '\".authUpdatedAt') AS au,
                    json_extract(data, '$.\"companies\".\"' || :cid || '\".accessCode') AS ac,
                    json_extract(data, '$.config') AS st_cfg,
                    json_extract(data, '$.recordHistory') AS rec_hist,
                    json_extract(data, '$.dismissedNotificationIds') AS dism_notif
                FROM state WHERE id = 'current'
            ");
            $stmtAuth->execute([':cid' => $cid]);
            $aRow = $stmtAuth->fetch();
            $stmtAuth->closeCursor();
            $parsedCfgAct = (!empty($aRow['st_cfg']) && is_string($aRow['st_cfg'])) ? json_decode($aRow['st_cfg'], true) : ($aRow['st_cfg'] ?? []);
            $parsedRecHistAct = (!empty($aRow['rec_hist']) && is_string($aRow['rec_hist'])) ? json_decode($aRow['rec_hist'], true) : ($aRow['rec_hist'] ?? []);
            $parsedDismNotifAct = (!empty($aRow['dism_notif']) && is_string($aRow['dism_notif'])) ? json_decode($aRow['dism_notif'], true) : ($aRow['dism_notif'] ?? []);
            $actionStateCtx = [
                'config' => is_array($parsedCfgAct) ? $parsedCfgAct : [],
                'recordHistory' => is_array($parsedRecHistAct) ? $parsedRecHistAct : []
            ];
            if ($aRow) {
                if (!empty($aRow['state_co'])) {
                    $sCo = json_decode($aRow['state_co'], true);
                    if (is_array($sCo)) {
                        $co = reconcileCompanyFromStateToCompanyState(
                            $sCo,
                            $co,
                            is_array($parsedDismNotifAct) ? $parsedDismNotifAct : [],
                            $actionStateCtx['recordHistory'],
                            (string)$cid,
                            $isCoord,
                            $actionStateCtx
                        );
                        if ($isTeacherAdmin && !$isCoord) {
                            $teacherSubjUpper = strtoupper(trim((string)($auth['role'] ?? '')));
                            if ($teacherSubjUpper !== '' && $teacherSubjUpper !== 'DOCENTE') {
                                $co['grades'] = is_array($co['grades'] ?? null) ? $co['grades'] : [];
                                $sGradesMap = is_array($sCo['grades'] ?? null) ? $sCo['grades'] : [];
                                foreach (array_unique(array_merge(array_keys($co['grades']), array_keys($sGradesMap))) as $gSubjKey) {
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
        } catch(\Throwable $e) {
            error_log('[MARS-KET] company_state state merge error: ' . $e->getMessage());
        }

        $now = (int)round(microtime(true) * 1000);
        $co['ledger'] = is_array($co['ledger'] ?? null) ? $co['ledger'] : [];
        $co['cart'] = is_array($co['cart'] ?? null) ? $co['cart'] : [];
        $co['orders'] = is_array($co['orders'] ?? null) ? $co['orders'] : [];

        $calcBalance = function(array $ledger) use (&$co): float {
            $tmpCo = $co;
            $tmpCo['ledger'] = $ledger;
            return recalculateCompanyBalanceServer($tmpCo);
        };

        $rawRole = (string)($auth['role'] ?? '');
        $auxDept = trim((string)($co['auxRoleDept'] ?? ''));
        $effectiveRole = ($rawRole === 'AUXILIAR' && $auxDept !== '') ? $auxDept : $rawRole;
        if ($effectiveRole === 'OPERACIONES') $effectiveRole = 'OPERACIONES_IA';

        switch ($action) {
            case 'ADD_LEDGER_TX':
                if (empty($auth['isCoordinator'])) {
                    rollbackQuietly($pdo);
                    http_response_code(403);
                    echo json_encode(['error' => 'COORD_ONLY_LEDGER_TX', 'message' => 'Solo Coordinación puede registrar ajustes manuales en el Libro Mayor.'], JSON_UNESCAPED_UNICODE);
                    exit;
                }
                if (!isset($inner['delta']) || !is_numeric($inner['delta']) || !is_finite((float)$inner['delta'])) {
                    rollbackQuietly($pdo);
                    http_response_code(400);
                    echo json_encode(['error' => 'INVALID_LEDGER_DELTA', 'message' => 'Importe contable inválido.'], JSON_UNESCAPED_UNICODE);
                    exit;
                }
                $delta = round((float)$inner['delta'], 2);
                if ($delta == 0.0) {
                    rollbackQuietly($pdo);
                    http_response_code(400);
                    echo json_encode(['error' => 'ZERO_LEDGER_DELTA', 'message' => 'El ajuste contable no puede ser 0 €v.'], JSON_UNESCAPED_UNICODE);
                    exit;
                }
                $txConcept = trim((string)($inner['concept'] ?? 'Ajuste financiero'));
                $txDept = strtoupper(trim((string)($inner['dept'] ?? 'FINANZAS')));
                if ($txConcept === '' || mb_strlen($txConcept, 'UTF-8') > 240 || $txDept === '' || strlen($txDept) > 40) {
                    rollbackQuietly($pdo);
                    http_response_code(400);
                    echo json_encode(['error' => 'INVALID_LEDGER_METADATA', 'message' => 'Concepto o departamento inválido.'], JSON_UNESCAPED_UNICODE);
                    exit;
                }
                $txId = (string)($inner['txId'] ?? ('TX-' . strtoupper(base_convert((string)$now, 10, 36)) . '-' . strtoupper(substr(md5(uniqid()), 0, 4))));
                if (!isValidEntityIdServer($txId)) {
                    $txId = 'TX-' . strtoupper(base_convert((string)$now, 10, 36)) . '-' . strtoupper(substr(md5(uniqid()), 0, 4));
                }
                array_unshift($co['ledger'], [
                    'id' => $txId,
                    'tx_id' => $txId,
                    'date' => date('d/m/Y, H:i:s'),
                    'concept' => $txConcept,
                    'dept' => $txDept,
                    'delta' => $delta,
                    'timestamp' => $now
                ]);
                break;

            case 'CREATE_B2C_ORDER':
                if ($effectiveRole !== 'TECNICO' && empty($auth['isCoordinator'])) {
                    rollbackQuietly($pdo);
                    http_response_code(403);
                    echo json_encode(['error' => 'FORBIDDEN_ROLE', 'message' => 'Solo el Departamento Técnico (I+D) puede enviar pedidos al carrito.'], JSON_UNESCAPED_UNICODE);
                    exit;
                }
                $curBalCreate = $calcBalance($co['ledger'] ?? []);
                if ($curBalCreate <= 0) {
                    rollbackQuietly($pdo);
                    http_response_code(400);
                    echo json_encode(['error' => 'BANKRUPT', 'message' => 'Empresa bloqueada en números rojos (saldo <= 0 €v).'], JSON_UNESCAPED_UNICODE);
                    exit;
                }
                $rawItems = is_array($inner['items'] ?? null) ? $inner['items'] : [];
                $driveUrlOrd = trim((string)($inner['driveUrl'] ?? ''));
                if (count($rawItems) === 0 || ($driveUrlOrd !== '' && !isValidDriveUrlServer($driveUrlOrd))) {
                    rollbackQuietly($pdo);
                    http_response_code(400);
                    echo json_encode(['error' => 'INVALID_B2C_ORDER', 'message' => 'El pedido requiere partidas válidas (y enlace válido de Google Drive si se adjunta).'], JSON_UNESCAPED_UNICODE);
                    exit;
                }
                $stRowB2c = $pdo->query("SELECT data FROM state WHERE id = 'current'")->fetch();
                $stateB2c = ($stRowB2c && !empty($stRowB2c['data'])) ? json_decode($stRowB2c['data'], true) : [];
                if (!is_array($stateB2c)) $stateB2c = [];
                $brentInfoCreate = getEffectiveBrentMultiplierServer($stateB2c, $co, $cid);
                if (!empty($brentInfoCreate['active'])) {
                    $activeLocks = 0;
                    foreach (($co['orders'] ?? []) as $exOrd) {
                        if (!is_array($exOrd)) continue;
                        if (($exOrd['status'] ?? '') === 'PENDIENTE_FINANZAS' && (int)($exOrd['priceLockUntil'] ?? 0) > $now) {
                            $activeLocks++;
                        }
                    }
                    if ($activeLocks >= 2) {
                        rollbackQuietly($pdo);
                        http_response_code(409);
                        echo json_encode(['error' => 'MAX_LOCKED_ORDERS', 'message' => 'Máximo 2 pedidos pendientes con precio Brent bloqueado (72h) simultáneamente.'], JSON_UNESCAPED_UNICODE);
                        exit;
                    }
                }
                $catalogById = [];
                foreach (($stateB2c['catalog'] ?? []) as $catIt) {
                    if (is_array($catIt) && isset($catIt['id'])) {
                        $catalogById[(string)$catIt['id']] = $catIt;
                    }
                }
                $verifiedItems = [];
                $computedTotal = 0.0;
                $hasBrentIndexedItem = false;
                foreach ($rawItems as $rIt) {
                    if (!is_array($rIt) || empty($rIt['id'])) continue;
                    $itId = (string)$rIt['id'];
                    $catDef = $catalogById[$itId] ?? null;
                    if (!$catDef) {
                        rollbackQuietly($pdo);
                        http_response_code(400);
                        echo json_encode(['error' => 'CATALOG_ITEM_NOT_FOUND', 'message' => 'Artículo no encontrado en catálogo oficial: ' . $itId], JSON_UNESCAPED_UNICODE);
                        exit;
                    }
                    if (!empty($catDef['exclusiveFor']) && (string)$catDef['exclusiveFor'] !== $cid) {
                        rollbackQuietly($pdo);
                        http_response_code(403);
                        echo json_encode(['error' => 'FORBIDDEN_EXCLUSIVE_ITEM', 'message' => 'Material exclusivo de otra startup: ' . $itId], JSON_UNESCAPED_UNICODE);
                        exit;
                    }
                    if (!isCustomOrIdCatalogItemServer($catDef)) {
                        $hasBrentIndexedItem = true;
                    }
                    $rawQtyOrd = $rIt['qty'] ?? 1;
                    if (!is_numeric($rawQtyOrd) || (float)$rawQtyOrd != (int)$rawQtyOrd || (int)$rawQtyOrd < 1 || (int)$rawQtyOrd > 100) {
                        rollbackQuietly($pdo);
                        http_response_code(400);
                        echo json_encode(['error' => 'INVALID_ITEM_QTY', 'message' => 'La cantidad de cada artículo debe ser un entero entre 1 y 100.'], JSON_UNESCAPED_UNICODE);
                        exit;
                    }
                    $qtyOrd = (int)$rawQtyOrd;
                    $unitPrice = getEffectiveCatalogPriceServer($catDef, $brentInfoCreate);
                    $itCopy = $catDef;
                    $itCopy['qty'] = $qtyOrd;
                    $itCopy['basePrice'] = (float)($catDef['price'] ?? $unitPrice);
                    $itCopy['price'] = $unitPrice;
                    $verifiedItems[] = $itCopy;
                    $computedTotal += ($unitPrice * $qtyOrd);
                }
                if (count($verifiedItems) === 0) {
                    rollbackQuietly($pdo);
                    http_response_code(400);
                    echo json_encode(['error' => 'EMPTY_ITEMS', 'message' => 'No hay artículos válidos en el pedido.'], JSON_UNESCAPED_UNICODE);
                    exit;
                }
                $co['orders'] = is_array($co['orders'] ?? null) ? $co['orders'] : [];
                $maxOrdNum = 0;
                $usedB2cIds = [];
                foreach ($co['orders'] as $eo) {
                    if (!is_array($eo)) continue;
                    $eoId = (string)($eo['id'] ?? '');
                    if ($eoId !== '') $usedB2cIds[$eoId] = true;
                    if (preg_match('/^(\d+)$/', $eoId, $mOrd)) {
                        $maxOrdNum = max($maxOrdNum, (int)$mOrd[1]);
                    }
                }
                $ordId = trim((string)($inner['orderId'] ?? ''));
                if ($ordId === '' || isset($usedB2cIds[$ordId])) {
                    $seqB2c = $maxOrdNum + 1;
                    $ordId = str_pad((string)$seqB2c, 3, '0', STR_PAD_LEFT);
                    while (isset($usedB2cIds[$ordId])) {
                        $seqB2c++;
                        $ordId = str_pad((string)$seqB2c, 3, '0', STR_PAD_LEFT);
                    }
                }
                $lockUntil = !empty($brentInfoCreate['active']) ? ($now + (72 * 3600 * 1000)) : 0;
                $newB2cOrder = [
                    'id' => $ordId,
                    'type' => 'B2C_ORDER',
                    'items' => $verifiedItems,
                    'total' => round($computedTotal, 2),
                    'lockedPriceEv' => round($computedTotal, 2),
                    'priceLockUntil' => $lockUntil,
                    'brentSessionKey' => $brentInfoCreate['sessionKey'] ?? null,
                    'brentUsd' => $brentInfoCreate['currentUsd'] ?? null,
                    'brentDeltaPct' => $brentInfoCreate['deltaPct'] ?? 0,
                    'brentMode' => $brentInfoCreate['mode'] ?? 'capped15',
                    'brentEligible' => $hasBrentIndexedItem,
                    'brentAtPhaseMin' => ($hasBrentIndexedItem && !empty($brentInfoCreate['isAtPhaseMin'])),
                    'brentSavingsVsMaxPct' => $hasBrentIndexedItem ? (float)($brentInfoCreate['savingsVsMaxPct'] ?? 0) : 0.0,
                    'brentHistoryCount' => (int)($brentInfoCreate['historyCount'] ?? 0),
                    'driveUrl' => $driveUrlOrd,
                    'status' => 'PENDIENTE_FINANZAS',
                    'date' => date('d/m/Y, H:i:s'),
                    'timestamp' => $now,
                    'updatedAt' => $now
                ];
                array_unshift($co['orders'], $newB2cOrder);
                $co['cart'] = [];
                $co['cartUpdatedAt'] = $now;
                $co['notifications'] = is_array($co['notifications'] ?? null) ? $co['notifications'] : [];
                array_unshift($co['notifications'], [
                    'id' => 'N-' . $now . '-' . mt_rand(100, 999),
                    'role' => 'FINANZAS',
                    'message' => 'Nueva orden #' . $ordId . ' (' . number_format($computedTotal, 2, '.', '') . ' €v) recibida de I+D. Requiere validación urgente.',
                    'type' => 'warning',
                    'date' => date('H:i'),
                    'read' => false,
                    'target' => ['view' => 'orders', 'filter' => 'EN_PROCESO', 'dept' => 'TECNICO']
                ]);
                break;

            case 'APPROVE_B2C_ORDER':
                if ($effectiveRole !== 'FINANZAS' && empty($auth['isCoordinator'])) {
                    rollbackQuietly($pdo);
                    http_response_code(403);
                    echo json_encode(['error' => 'FORBIDDEN_ROLE', 'message' => 'Solo Finanzas puede aprobar órdenes.'], JSON_UNESCAPED_UNICODE);
                    exit;
                }
                $curBalApp = $calcBalance($co['ledger'] ?? []);
                if ($curBalApp <= 0) {
                    rollbackQuietly($pdo);
                    http_response_code(400);
                    echo json_encode(['error' => 'BANKRUPT', 'message' => 'Empresa bloqueada en números rojos (saldo <= 0 €v).'], JSON_UNESCAPED_UNICODE);
                    exit;
                }
                $targetOid = trim((string)($inner['orderId'] ?? ''));
                $co['orders'] = is_array($co['orders'] ?? null) ? $co['orders'] : [];
                $ordIdx = null;
                foreach ($co['orders'] as $idxO => $oItem) {
                    if (is_array($oItem) && (string)($oItem['id'] ?? '') === $targetOid) {
                        $ordIdx = $idxO;
                        break;
                    }
                }
                if ($ordIdx === null || ($co['orders'][$ordIdx]['status'] ?? '') !== 'PENDIENTE_FINANZAS') {
                    rollbackQuietly($pdo);
                    http_response_code(409);
                    echo json_encode(['error' => 'ORDER_NOT_PENDING', 'message' => 'La orden no existe o ya no está pendiente de Finanzas.'], JSON_UNESCAPED_UNICODE);
                    exit;
                }
                if (($co['orders'][$ordIdx]['type'] ?? '') !== 'B2C_ORDER') {
                    rollbackQuietly($pdo);
                    http_response_code(400);
                    echo json_encode(['error' => 'INVALID_ORDER_TYPE', 'message' => 'Solo los pedidos de catálogo B2C pueden aprobarse por esta vía.'], JSON_UNESCAPED_UNICODE);
                    exit;
                }
                $ordRef = &$co['orders'][$ordIdx];
                $origItems = is_array($ordRef['items'] ?? null) ? $ordRef['items'] : [];
                $approvedIndicesRaw = $inner['approvedIndices'] ?? null;
                if (array_key_exists('approvedIndices', $inner) && (!is_array($approvedIndicesRaw) || count($approvedIndicesRaw) === 0)) {
                    rollbackQuietly($pdo);
                    http_response_code(400);
                    echo json_encode(['error' => 'EMPTY_APPROVED_INDICES', 'message' => 'Debes seleccionar al menos una partida para aprobar o usar la acción de rechazo.'], JSON_UNESCAPED_UNICODE);
                    exit;
                }
                if (is_array($approvedIndicesRaw) && count($approvedIndicesRaw) > 0) {
                    $idxSet = [];
                    foreach ($approvedIndicesRaw as $ai) {
                        if (is_numeric($ai)) $idxSet[(int)$ai] = true;
                    }
                    $keptItems = [];
                    $rejItems = [];
                    foreach ($origItems as $oIdx => $oIt) {
                        if (isset($idxSet[$oIdx])) $keptItems[] = $oIt;
                        else $rejItems[] = $oIt;
                    }
                    if (count($keptItems) === 0) {
                        rollbackQuietly($pdo);
                        http_response_code(400);
                        echo json_encode(['error' => 'NO_APPROVED_ITEMS', 'message' => 'Debes seleccionar al menos una partida para aprobar.'], JSON_UNESCAPED_UNICODE);
                        exit;
                    }
                    $ordRef['items'] = $keptItems;
                    if (count($rejItems) > 0) {
                        $ordRef['rejectedItems'] = $rejItems;
                        $ordRef['partialApproval'] = true;
                        $allowedPartialReasons = [
                            'Ajuste de presupuesto disponible o prioridad de tesorería',
                            'Materiales cubiertos con stock existente en taller o B2B',
                            'Partidas no prioritarias en esta fase del prototipo',
                            'Conviene fraccionar el gasto en compras posteriores'
                        ];
                        $pReason = trim((string)($inner['partialReason'] ?? ''));
                        if ($pReason === '') {
                            $pReason = $allowedPartialReasons[0];
                        } elseif (!$isCoord && !in_array($pReason, $allowedPartialReasons, true)) {
                            unset($ordRef);
                            rollbackQuietly($pdo);
                            http_response_code(400);
                            echo json_encode(['error' => 'INVALID_PARTIAL_REASON', 'message' => 'Debes seleccionar un motivo tipificado válido para la aprobación parcial.'], JSON_UNESCAPED_UNICODE);
                            exit;
                        }
                        $ordRef['partialReason'] = mb_substr($pReason, 0, 200, 'UTF-8');
                        $pUrl = trim((string)($inner['partialDriveUrl'] ?? ''));
                        if ($pUrl !== '' && isValidDriveUrlServer($pUrl)) {
                            $ordRef['responseDriveUrl'] = $pUrl;
                        }
                    }
                }
                $stRowApp = $pdo->query("SELECT data FROM state WHERE id = 'current'")->fetch();
                $stateApp = ($stRowApp && !empty($stRowApp['data'])) ? json_decode($stRowApp['data'], true) : [];
                if (!is_array($stateApp)) $stateApp = [];
                $brentInfoApp = getEffectiveBrentMultiplierServer($stateApp, $co, $cid);
                $lockUntilApp = (int)($ordRef['priceLockUntil'] ?? 0);
                if (!empty($brentInfoApp['active']) && ($lockUntilApp === 0 || $now > $lockUntilApp)) {
                    $catMapApp = [];
                    foreach (($stateApp['catalog'] ?? []) as $catIt) {
                        if (is_array($catIt) && isset($catIt['id'])) $catMapApp[(string)$catIt['id']] = $catIt;
                    }
                    $newTot = 0.0;
                    $hasBrentIndexedItemApp = false;
                    foreach (($ordRef['items'] ?? []) as &$oIt) {
                        if (!is_array($oIt)) continue;
                        $catMatch = isset($oIt['id']) ? ($catMapApp[(string)$oIt['id']] ?? $oIt) : $oIt;
                        if (!isCustomOrIdCatalogItemServer($catMatch)) {
                            $hasBrentIndexedItemApp = true;
                        }
                        $uPr = getEffectiveCatalogPriceServer($catMatch, $brentInfoApp);
                        $oIt['price'] = $uPr;
                        $newTot += $uPr * max(1, (int)($oIt['qty'] ?? 1));
                    }
                    unset($oIt);
                    $ordRef['total'] = round($newTot, 2);
                    $ordRef['lockedPriceEv'] = round($newTot, 2);
                    $ordRef['repricedOnExpiry'] = ($lockUntilApp > 0);
                    $ordRef['brentSessionKey'] = $brentInfoApp['sessionKey'] ?? null;
                    $ordRef['brentUsd'] = $brentInfoApp['currentUsd'] ?? null;
                    $ordRef['brentDeltaPct'] = $brentInfoApp['deltaPct'] ?? 0;
                    $ordRef['brentMode'] = $brentInfoApp['mode'] ?? 'capped15';
                    $ordRef['brentEligible'] = $hasBrentIndexedItemApp;
                    $ordRef['brentAtPhaseMin'] = ($hasBrentIndexedItemApp && !empty($brentInfoApp['isAtPhaseMin']));
                    $ordRef['brentSavingsVsMaxPct'] = $hasBrentIndexedItemApp ? (float)($brentInfoApp['savingsVsMaxPct'] ?? 0) : 0.0;
                    $ordRef['brentHistoryCount'] = (int)($brentInfoApp['historyCount'] ?? 0);
                } else {
                    // Recalcular total y elegibilidad Brent de las partidas aprobadas (ej. aprobación parcial)
                    $sumApproved = 0.0;
                    $hasBrentIndexedItemKeep = false;
                    $catMapKeep = [];
                    foreach (($stateApp['catalog'] ?? []) as $catItK) {
                        if (is_array($catItK) && isset($catItK['id'])) $catMapKeep[(string)$catItK['id']] = $catItK;
                    }
                    foreach (($ordRef['items'] ?? []) as $aIt) {
                        if (is_array($aIt)) {
                            $catMatchK = isset($aIt['id']) ? ($catMapKeep[(string)$aIt['id']] ?? $aIt) : $aIt;
                            if (!isCustomOrIdCatalogItemServer($catMatchK)) {
                                $hasBrentIndexedItemKeep = true;
                            }
                            $sumApproved += ((float)($aIt['price'] ?? 0)) * max(1, (int)($aIt['qty'] ?? 1));
                        }
                    }
                    $ordRef['total'] = round($sumApproved, 2);
                    if (!$hasBrentIndexedItemKeep) {
                        $ordRef['brentEligible'] = false;
                        $ordRef['brentAtPhaseMin'] = false;
                        $ordRef['brentSavingsVsMaxPct'] = 0.0;
                    }
                }
                $ordTotalFinal = (float)($ordRef['total'] ?? 0);
                $committedB2C = 0.0;
                foreach ($co['orders'] as $cIdx => $cOrd) {
                    if ($cIdx === $ordIdx || !is_array($cOrd)) continue;
                    if (($cOrd['type'] ?? '') !== 'B2C_ORDER') continue;
                    if (!in_array((string)($cOrd['status'] ?? ''), ['APROBADO_FINANZAS', 'PARCIAL_EJECUTADO'], true)) continue;
                    foreach (($cOrd['items'] ?? []) as $cIt) {
                        if (!is_array($cIt) || !empty($cIt['executed'])) continue;
                        $committedB2C += ((float)($cIt['price'] ?? 0)) * max(1, (int)($cIt['qty'] ?? 1));
                    }
                }
                $freeBalApp = round($curBalApp - $committedB2C, 2);
                if ($curBalApp < $ordTotalFinal || $freeBalApp < $ordTotalFinal) {
                    rollbackQuietly($pdo);
                    http_response_code(400);
                    echo json_encode(['error' => 'INSUFFICIENT_FUNDS', 'message' => 'Saldo libre insuficiente (' . number_format($freeBalApp, 2, '.', '') . ' €v libres tras descontar pedidos ya aprobados pendientes de Taller).'], JSON_UNESCAPED_UNICODE);
                    exit;
                }
                $ordRef['status'] = 'APROBADO_FINANZAS';
                $ordRef['approvedAt'] = $now;
                $ordRef['updatedAt'] = $now;
                $partialReasonNotif = (string)($ordRef['partialReason'] ?? '');
                unset($ordRef);
                $co['notifications'] = is_array($co['notifications'] ?? null) ? $co['notifications'] : [];
                array_unshift($co['notifications'], [
                    'id' => 'N-' . $now . '-T' . mt_rand(10, 99),
                    'role' => 'TECNICO',
                    'message' => 'Finanzas ha APROBADO la orden #' . $targetOid . ' (' . number_format($ordTotalFinal, 2, '.', '') . ' €v).' . ($partialReasonNotif !== '' ? ' Aprobación parcial: "' . $partialReasonNotif . '".' : '') . ' Ya está en Logística.',
                    'type' => 'success',
                    'date' => date('H:i'),
                    'read' => false,
                    'target' => ['view' => 'orders', 'filter' => 'EN_PROCESO', 'dept' => 'TECNICO']
                ]);
                array_unshift($co['notifications'], [
                    'id' => 'N-' . $now . '-O' . mt_rand(10, 99),
                    'role' => 'OPERACIONES_IA',
                    'message' => 'Nueva orden #' . $targetOid . ' aprobada lista para ensamblaje físico.',
                    'type' => 'info',
                    'date' => date('H:i'),
                    'read' => false,
                    'target' => ['view' => 'cart', 'anchorId' => 'ops-orders-tracking-panel']
                ]);
                break;

            case 'EXECUTE_PHYSICAL_ORDER':
                if ($effectiveRole !== 'OPERACIONES_IA' && !$isCoord) {
                    rollbackQuietly($pdo);
                    http_response_code(403);
                    echo json_encode(['error' => 'FORBIDDEN_ROLE', 'message' => 'Acceso restringido: Solo Operaciones o Coordinación puede registrar compras físicas reales.'], JSON_UNESCAPED_UNICODE);
                    exit;
                }
                $targetExecOid = trim((string)($inner['orderId'] ?? ''));
                if ($targetExecOid === '') {
                    rollbackQuietly($pdo);
                    http_response_code(400);
                    echo json_encode(['error' => 'MISSING_ORDER_ID', 'message' => 'Falta el identificador de la orden.'], JSON_UNESCAPED_UNICODE);
                    exit;
                }
                $co['orders'] = is_array($co['orders'] ?? null) ? $co['orders'] : [];
                $execOrdIdx = null;
                foreach ($co['orders'] as $oIdx => $oRow) {
                    if (is_array($oRow) && (string)($oRow['id'] ?? '') === $targetExecOid) {
                        $execOrdIdx = $oIdx;
                        break;
                    }
                }
                if ($execOrdIdx === null) {
                    rollbackQuietly($pdo);
                    http_response_code(404);
                    echo json_encode(['error' => 'ORDER_NOT_FOUND', 'message' => 'Orden no encontrada en la empresa.'], JSON_UNESCAPED_UNICODE);
                    exit;
                }
                $ord = &$co['orders'][$execOrdIdx];
                $ordStCheck = strtoupper((string)($ord['status'] ?? ''));
                if (!in_array($ordStCheck, ['APROBADO_FINANZAS', 'APROBADO_DOCENTE', 'PARCIAL_EJECUTADO'], true)) {
                    rollbackQuietly($pdo);
                    http_response_code(409);
                    echo json_encode(['error' => 'ORDER_NOT_APPROVED', 'message' => 'La orden ya fue ejecutada o requiere aprobación previa antes de recepcionarse.'], JSON_UNESCAPED_UNICODE);
                    exit;
                }
                $isB2BOrd = (($ord['type'] ?? '') === 'B2B_BUY_REQUEST' || !empty($ord['offerId']));
                $executedIndices = is_array($inner['executedIndices'] ?? null) ? array_map('intval', $inner['executedIndices']) : null;
                $itemDetailsMap = [];
                if (!empty($inner['itemDetails']) && is_array($inner['itemDetails'])) {
                    foreach ($inner['itemDetails'] as $det) {
                        if (is_array($det) && isset($det['idx']) && is_numeric($det['idx'])) {
                            $itemDetailsMap[(int)$det['idx']] = $det;
                        }
                    }
                }
                $itemsArr = is_array($ord['items'] ?? null) ? $ord['items'] : [];
                $chargeEurV = 0.0;
                $executedCount = 0;
                $remainingPendingAfter = 0;
                $newRealCosts = [];
                foreach ($itemsArr as $idx => &$it) {
                    if (!is_array($it)) continue;
                    if (!empty($it['executed'])) continue;
                    if ($executedIndices === null || in_array((int)$idx, $executedIndices, true)) {
                        $det = $itemDetailsMap[(int)$idx] ?? [];
                        $valEur = $isB2BOrd ? 0.0 : (isset($det['valEur']) && is_numeric($det['valEur']) ? round((float)$det['valEur'], 2) : -1.0);
                        $valShopRaw = $isB2BOrd ? 'Mercado B2B' : trim((string)($det['valShop'] ?? ''));
                        $allowedShopsMap = [
                            'mercadona' => 'Mercadona',
                            'carrefour' => 'Carrefour',
                            'eroski' => 'Eroski',
                            'dia' => 'Dia',
                            'ferreteria' => 'Ferretería',
                            'bazar' => 'Bazar',
                            'comercio_generico' => 'Comercio genérico',
                            'casa_reciclado' => 'Material de casa / Reciclado'
                        ];
                        $valShop = $valShopRaw;
                        if (!$isB2BOrd) {
                            if (isset($allowedShopsMap[$valShopRaw])) {
                                $valShop = $allowedShopsMap[$valShopRaw];
                            }
                            if ($valEur < 0.01 || $valEur > 10000 || !in_array($valShop, array_values($allowedShopsMap), true)) {
                                unset($it, $ord);
                                rollbackQuietly($pdo);
                                http_response_code(400);
                                echo json_encode(['error' => 'INVALID_REAL_COST', 'message' => 'Cada partida B2C debe indicar coste real (> 0.00 €) y comercio oficial de la lista cerrada.'], JSON_UNESCAPED_UNICODE);
                                exit;
                            }
                        }
                        $it['_markExecNow'] = true;
                        $it['_realEurTmp'] = $valEur;
                        $it['_realShopTmp'] = $valShop;
                        $itemQty = max(1.0, (float)($it['qty'] ?? 1));
                        $chargeEurV += ((float)($it['price'] ?? 0)) * $itemQty;
                        $executedCount++;
                        $newRealCosts[] = [
                            'id' => 'RC-' . $now . '-' . $idx,
                            'date' => date('d/m/Y'),
                            'item' => (string)($it['name'] ?? 'Material'),
                            'eur' => $valEur,
                            'shop' => $valShop,
                            'ticketUrl' => null,
                            'qty' => (int)$itemQty
                        ];
                    } else {
                        $remainingPendingAfter++;
                    }
                }
                unset($it);
                if ($executedCount === 0) {
                    unset($ord);
                    rollbackQuietly($pdo);
                    http_response_code(400);
                    echo json_encode(['error' => 'NO_ITEMS_SELECTED', 'message' => 'Debes seleccionar al menos una partida pendiente para recepcionar.'], JSON_UNESCAPED_UNICODE);
                    exit;
                }
                $chargeRounded = round($chargeEurV, 2);
                if (!$isB2BOrd && (!$isCoord || empty($inner['skipLedger']))) {
                    $curBalExec = $calcBalance($co['ledger'] ?? []);
                    if ($curBalExec <= 0) {
                        unset($ord);
                        rollbackQuietly($pdo);
                        http_response_code(400);
                        echo json_encode(['error' => 'BANKRUPT', 'message' => 'Empresa bloqueada en números rojos (saldo <= 0 €v).'], JSON_UNESCAPED_UNICODE);
                        exit;
                    }
                    if ($curBalExec < $chargeRounded) {
                        unset($ord);
                        rollbackQuietly($pdo);
                        http_response_code(400);
                        echo json_encode(['error' => 'INSUFFICIENT_FUNDS', 'message' => 'Fondos virtuales insuficientes en la cuenta de la empresa.'], JSON_UNESCAPED_UNICODE);
                        exit;
                    }
                }
                foreach ($itemsArr as &$itFin) {
                    if (!is_array($itFin) || empty($itFin['_markExecNow'])) continue;
                    $itFin['executed'] = true;
                    $itFin['realEur'] = $itFin['_realEurTmp'];
                    $itFin['realShop'] = $itFin['_realShopTmp'];
                    $itFin['ticketUrl'] = null;
                    $itFin['executedAt'] = $now;
                    unset($itFin['_markExecNow'], $itFin['_realEurTmp'], $itFin['_realShopTmp']);
                }
                unset($itFin);
                $wasPartialBefore = !empty($ord['partialExecuted']);
                $ord['items'] = $itemsArr;
                if ($remainingPendingAfter === 0) {
                    $ord['status'] = 'EJECUTADO';
                    $ord['executedAt'] = $now;
                } else {
                    $ord['partialExecuted'] = true;
                    $ord['lastPartialAt'] = $now;
                }
                $ord['updatedAt'] = $now;
                unset($ord);

                $co['realCosts'] = is_array($co['realCosts'] ?? null) ? $co['realCosts'] : [];
                foreach ($newRealCosts as $rcNew) {
                    $co['realCosts'][] = $rcNew;
                }
                if (!$isB2BOrd && $chargeRounded > 0 && (!$isCoord || empty($inner['skipLedger']))) {
                    $co['ledger'] = is_array($co['ledger'] ?? null) ? $co['ledger'] : [];
                    $curBalBeforeExec = $calcBalance($co['ledger']);
                    $txId = 'TX-' . $now . '-' . substr(md5($targetExecOid . $now), 0, 5);
                    $ledgerDesc = $remainingPendingAfter === 0
                        ? ($wasPartialBefore ? 'Liquidación Final Logística Orden #' . $targetExecOid : 'Ejecución Logística Orden #' . $targetExecOid)
                        : 'Recepción Parcial Logística Orden #' . $targetExecOid . ' (' . $executedCount . ' part.)';
                    array_unshift($co['ledger'], [
                        'id' => $txId,
                        'tx_id' => $txId,
                        'date' => date('d/m/Y, H:i:s'),
                        'concept' => $ledgerDesc,
                        'dept' => 'OPERACIONES_IA',
                        'delta' => -$chargeRounded,
                        'final' => round($curBalBeforeExec - $chargeRounded, 2),
                        'timestamp' => $now
                    ]);
                }
                $co['notifications'] = is_array($co['notifications'] ?? null) ? $co['notifications'] : [];
                if ($remainingPendingAfter === 0) {
                    array_unshift($co['notifications'], [
                        'id' => 'N-' . $now . '-EXCT-' . mt_rand(10, 99),
                        'role' => 'TECNICO',
                        'message' => '📦 Orden #' . $targetExecOid . ' (' . ($isB2BOrd ? 'Pieza B2B' : 'Material') . ') completada y disponible en Taller & BOM.',
                        'type' => 'success',
                        'date' => date('H:i'),
                        'timestamp' => $now,
                        'updatedAt' => $now,
                        'read' => false,
                        'target' => ['view' => 'orders', 'filter' => 'COMPLETADAS', 'dept' => 'TECNICO']
                    ]);
                    if (!$isB2BOrd) {
                        array_unshift($co['notifications'], [
                            'id' => 'N-' . $now . '-EXCF-' . mt_rand(10, 99),
                            'role' => 'FINANZAS',
                            'message' => '📦 Orden #' . $targetExecOid . ' completada en Taller: ' . number_format($chargeRounded, 2, '.', '') . ' €v descontados en el Libro Mayor.',
                            'type' => 'info',
                            'date' => date('H:i'),
                            'timestamp' => $now,
                            'updatedAt' => $now,
                            'read' => false,
                            'target' => ['view' => 'finance']
                        ]);
                    }
                } else {
                    array_unshift($co['notifications'], [
                        'id' => 'N-' . $now . '-EXPT-' . mt_rand(10, 99),
                        'role' => 'TECNICO',
                        'message' => '📦 Recepción parcial en Orden #' . $targetExecOid . ': ' . $executedCount . ' partida(s) ya disponibles en Taller & BOM (' . $remainingPendingAfter . ' quedan pendientes de compra).',
                        'type' => 'info',
                        'date' => date('H:i'),
                        'timestamp' => $now,
                        'updatedAt' => $now,
                        'read' => false,
                        'target' => ['view' => 'tech_workshop']
                    ]);
                    if (!$isB2BOrd) {
                        array_unshift($co['notifications'], [
                            'id' => 'N-' . $now . '-EXPF-' . mt_rand(10, 99),
                            'role' => 'FINANZAS',
                            'message' => '📦 Recepción parcial en Orden #' . $targetExecOid . ': descontados ' . number_format($chargeRounded, 2, '.', '') . ' €v de las piezas compradas (' . $remainingPendingAfter . ' quedan pendientes en Taller sin nueva autorización).',
                            'type' => 'info',
                            'date' => date('H:i'),
                            'timestamp' => $now,
                            'updatedAt' => $now,
                            'read' => false,
                            'target' => ['view' => 'finance']
                        ]);
                    }
                }
                $co['notifications'] = array_slice($co['notifications'], 0, 150);
                break;

            case 'REJECT_B2C_ORDER':
                if ($effectiveRole !== 'FINANZAS' && !$isCoord) {
                    rollbackQuietly($pdo);
                    http_response_code(403);
                    echo json_encode(['error' => 'FORBIDDEN_ROLE', 'message' => 'Solo Finanzas puede denegar órdenes.'], JSON_UNESCAPED_UNICODE);
                    exit;
                }
                $targetRejOid = trim((string)($inner['orderId'] ?? ''));
                $co['orders'] = is_array($co['orders'] ?? null) ? $co['orders'] : [];
                $rejIdx = null;
                foreach ($co['orders'] as $idxR => $oItemR) {
                    if (is_array($oItemR) && (string)($oItemR['id'] ?? '') === $targetRejOid) {
                        $rejIdx = $idxR;
                        break;
                    }
                }
                if ($rejIdx === null || ($co['orders'][$rejIdx]['status'] ?? '') !== 'PENDIENTE_FINANZAS') {
                    rollbackQuietly($pdo);
                    http_response_code(409);
                    echo json_encode(['error' => 'ORDER_NOT_PENDING', 'message' => 'La orden no existe o ya no está pendiente de Finanzas.'], JSON_UNESCAPED_UNICODE);
                    exit;
                }
                $rejType = (string)($co['orders'][$rejIdx]['type'] ?? '');
                if (!in_array($rejType, ['B2C_ORDER', 'B2B_BUY_REQUEST'], true)) {
                    rollbackQuietly($pdo);
                    http_response_code(400);
                    echo json_encode(['error' => 'INVALID_ORDER_TYPE', 'message' => 'Tipo de orden no válido para denegación financiera.'], JSON_UNESCAPED_UNICODE);
                    exit;
                }
                $rejDrive = trim((string)($inner['responseDriveUrl'] ?? ''));
                if ($rejDrive !== '' && !isValidDriveUrlServer($rejDrive)) {
                    rollbackQuietly($pdo);
                    http_response_code(400);
                    echo json_encode(['error' => 'INVALID_DRIVE_URL', 'message' => 'El enlace de justificación debe ser un Google Drive válido.'], JSON_UNESCAPED_UNICODE);
                    exit;
                }
                $allowedRejectOrderReasons = [
                    'Supera el presupuesto disponible o prioridad de tesorería',
                    'Partidas no prioritarias en esta fase del prototipo',
                    'Falta justificación técnica suficiente en la ficha de compra',
                    'Materiales sustituibles por piezas ya existentes o B2B',
                    'Conviene ajustar cantidades antes de autorizar el gasto',
                    'Justificación presupuestaria'
                ];
                $rejReason = trim((string)($inner['reason'] ?? 'Justificación presupuestaria'));
                if ($rejReason === '') $rejReason = 'Justificación presupuestaria';
                if (!$isCoord && !in_array($rejReason, $allowedRejectOrderReasons, true)) {
                    rollbackQuietly($pdo);
                    http_response_code(400);
                    echo json_encode(['error' => 'INVALID_REJECT_REASON', 'message' => 'Debes seleccionar un motivo tipificado válido para denegar la orden.'], JSON_UNESCAPED_UNICODE);
                    exit;
                }
                $co['orders'][$rejIdx]['status'] = 'RECHAZADO';
                $co['orders'][$rejIdx]['rejectReason'] = $rejReason;
                if ($rejDrive !== '') {
                    $co['orders'][$rejIdx]['responseDriveUrl'] = $rejDrive;
                }
                $co['orders'][$rejIdx]['rejectedAt'] = $now;
                $co['orders'][$rejIdx]['updatedAt'] = $now;
                $co['notifications'] = is_array($co['notifications'] ?? null) ? $co['notifications'] : [];
                array_unshift($co['notifications'], [
                    'id' => 'N-' . $now . '-REJ-' . mt_rand(10, 99),
                    'role' => 'TECNICO',
                    'message' => '❌ Finanzas ha DENEGADO la orden #' . $targetRejOid . ' ("' . $rejReason . '").' . ($rejDrive !== '' ? ' Consulta el informe en Google Docs.' : ''),
                    'type' => 'error',
                    'date' => date('H:i'),
                    'timestamp' => $now,
                    'updatedAt' => $now,
                    'read' => false,
                    'target' => ['view' => 'orders', 'filter' => 'DENEGADAS', 'dept' => 'TECNICO']
                ]);
                $co['notifications'] = array_slice($co['notifications'], 0, 150);
                break;

            case 'SIGN_CONTRACT':
                if ($effectiveRole !== 'CEO' && !$isCoord) {
                    rollbackQuietly($pdo);
                    http_response_code(403);
                    echo json_encode(['error' => 'FORBIDDEN_ROLE', 'message' => 'Solo el CEO tiene potestad legal para firmar contratos comerciales.'], JSON_UNESCAPED_UNICODE);
                    exit;
                }
                $contractId = trim((string)($inner['contractId'] ?? ''));
                $catalogContracts = getContractsCatalogServer();
                $contractDef = $catalogContracts[$contractId] ?? null;
                if (!$contractDef) {
                    rollbackQuietly($pdo);
                    http_response_code(400);
                    echo json_encode(['error' => 'INVALID_CONTRACT_ID', 'message' => 'Contrato comercial no registrado en el catálogo oficial.'], JSON_UNESCAPED_UNICODE);
                    exit;
                }
                $cPhase = (string)$contractDef['phase'];
                $co['contracts'] = is_array($co['contracts'] ?? null) ? $co['contracts'] : [];
                if (!empty($co['contracts'][$cPhase]['contractId'])) {
                    rollbackQuietly($pdo);
                    http_response_code(409);
                    echo json_encode(['error' => 'CONTRACT_ALREADY_SIGNED', 'message' => "La startup ya ha suscrito un contrato en la Fase {$cPhase}."], JSON_UNESCAPED_UNICODE);
                    exit;
                }
                if (!$isCoord) {
                    $winCheck = checkContractSignWindowServer($cPhase, $co, $actionStateCtx['config'] ?? [], $now);
                    if (empty($winCheck['ok'])) {
                        rollbackQuietly($pdo);
                        http_response_code(403);
                        echo json_encode(['error' => $winCheck['code'] ?? 'WINDOW_CLOSED', 'message' => $winCheck['message'] ?? 'Ventana de contratos cerrada.'], JSON_UNESCAPED_UNICODE);
                        exit;
                    }
                }
                $signedByLabel = ($rawRole !== '' && $rawRole !== $effectiveRole) ? ($rawRole . ' (' . $effectiveRole . ')') : ($rawRole ?: 'CEO');
                $co['contracts'][$cPhase] = [
                    'contractId' => $contractDef['id'],
                    'phase' => $cPhase,
                    'company' => $contractDef['company'],
                    'title' => $contractDef['title'],
                    'requirements' => function_exists('getContractRequirementsTextServer')
                        ? getContractRequirementsTextServer((string)$contractDef['id'], (string)$contractDef['requirements'], $actionStateCtx['config'] ?? [])
                        : $contractDef['requirements'],
                    'reward' => (float)$contractDef['reward'],
                    'penalty' => (float)$contractDef['penalty'],
                    'verification' => $contractDef['verification'],
                    'dept' => $contractDef['dept'],
                    'signedAt' => $now,
                    'updatedAt' => $now,
                    'signedDate' => date('d/m/Y, H:i:s'),
                    'signedBy' => $signedByLabel,
                    'status' => 'EN_CURSO',
                    'settledAt' => null,
                    'settledBy' => null,
                    'settlementNote' => null,
                    'ledgerTxId' => null
                ];
                break;

            case 'APPROVE_MKT_CAMPAIGN':
                if ($effectiveRole !== 'FINANZAS' && !$isCoord) {
                    rollbackQuietly($pdo);
                    http_response_code(403);
                    echo json_encode(['error' => 'FORBIDDEN_ROLE', 'message' => 'Solo Finanzas puede aprobar paquetes de marketing.'], JSON_UNESCAPED_UNICODE);
                    exit;
                }
                $campIdApp = trim((string)($inner['campaignId'] ?? $inner['campId'] ?? ''));
                $co['marketingCampaigns'] = is_array($co['marketingCampaigns'] ?? null) ? $co['marketingCampaigns'] : [];
                $mktIdx = null;
                foreach ($co['marketingCampaigns'] as $idxM => $mcItem) {
                    if (is_array($mcItem) && (string)($mcItem['id'] ?? '') === $campIdApp) {
                        $mktIdx = $idxM;
                        break;
                    }
                }
                if ($mktIdx === null || ($co['marketingCampaigns'][$mktIdx]['status'] ?? '') !== 'PENDIENTE_FINANZAS') {
                    rollbackQuietly($pdo);
                    http_response_code(409);
                    echo json_encode(['error' => 'CAMPAIGN_NOT_PENDING', 'message' => 'La campaña no existe o ya no está pendiente de Finanzas.'], JSON_UNESCAPED_UNICODE);
                    exit;
                }
                $mktPacksApp = [
                    'MK-SAT' => ['name' => 'Pack Satélite', 'price' => 200, 'actions' => 3],
                    'MK-TRA' => ['name' => 'Prensa Tradicional', 'price' => 300, 'actions' => 3],
                    'MK-HYB' => ['name' => 'Despegue Híbrido', 'price' => 375, 'actions' => 4],
                    'MK-SUP' => ['name' => 'Cobertura Supernova', 'price' => 550, 'actions' => 6]
                ];
                $pkgKey = (string)($co['marketingCampaigns'][$mktIdx]['packageId'] ?? '');
                if (!isset($mktPacksApp[$pkgKey])) {
                    rollbackQuietly($pdo);
                    http_response_code(400);
                    echo json_encode(['error' => 'INVALID_MARKETING_PACKAGE', 'message' => 'Paquete de marketing no reconocido.'], JSON_UNESCAPED_UNICODE);
                    exit;
                }
                $mktPrice = (float)$mktPacksApp[$pkgKey]['price'];
                $mktActions = (int)$mktPacksApp[$pkgKey]['actions'];
                $curBalMkt = $calcBalance($co['ledger'] ?? []);
                if ($curBalMkt <= 0) {
                    rollbackQuietly($pdo);
                    http_response_code(400);
                    echo json_encode(['error' => 'BANKRUPT', 'message' => 'Empresa bloqueada en números rojos (saldo <= 0 €v).'], JSON_UNESCAPED_UNICODE);
                    exit;
                }
                $freeBalMkt = round($curBalMkt - computeCommittedB2CServer($co), 2);
                if ($curBalMkt < $mktPrice || $freeBalMkt < $mktPrice) {
                    rollbackQuietly($pdo);
                    http_response_code(400);
                    echo json_encode(['error' => 'INSUFFICIENT_FUNDS', 'message' => 'Saldo libre insuficiente (' . number_format($freeBalMkt, 2, '.', '') . ' €v libres tras descontar pedidos de taller).'], JSON_UNESCAPED_UNICODE);
                    exit;
                }
                $co['marketingCampaigns'][$mktIdx]['price'] = $mktPrice;
                $co['marketingCampaigns'][$mktIdx]['totalActions'] = $mktActions;
                $co['marketingCampaigns'][$mktIdx]['status'] = 'ACTIVO';
                $co['marketingCampaigns'][$mktIdx]['approvedAt'] = $now;
                $co['marketingCampaigns'][$mktIdx]['updatedAt'] = $now;
                $mktTxId = 'TX-MKT-' . preg_replace('/[^A-Za-z0-9_-]/', '', $campIdApp);
                $hasMktTx = false;
                foreach (($co['ledger'] ?? []) as $lTx) {
                    if (is_array($lTx) && (((string)($lTx['id'] ?? '') === $mktTxId) || ((string)($lTx['tx_id'] ?? '') === $mktTxId))) {
                        $hasMktTx = true;
                        break;
                    }
                }
                $pkgNameLbl = $mktPacksApp[$pkgKey]['name'];
                if (!$hasMktTx) {
                    array_unshift($co['ledger'], [
                        'id' => $mktTxId,
                        'tx_id' => $mktTxId,
                        'date' => date('d/m/Y, H:i:s'),
                        'concept' => '[PUBLICIDAD] Contratación de ' . $pkgNameLbl,
                        'dept' => 'MARKETING',
                        'delta' => -$mktPrice,
                        'final' => round($curBalMkt - $mktPrice, 2),
                        'timestamp' => $now
                    ]);
                }
                $co['notifications'] = is_array($co['notifications'] ?? null) ? $co['notifications'] : [];
                array_unshift($co['notifications'], [
                    'id' => 'N-' . $now . '-MKTA-' . mt_rand(10, 99),
                    'role' => 'MARKETING',
                    'message' => 'Finanzas autorizó el paquete "' . $pkgNameLbl . '". Ya puedes publicar tus ' . $mktActions . ' acciones.',
                    'type' => 'success',
                    'date' => date('d/m/Y, H:i:s'),
                    'timestamp' => $now,
                    'updatedAt' => $now,
                    'read' => false,
                    'target' => ['view' => 'campaigns', 'anchorId' => 'mkt-campaigns-section']
                ]);
                $co['notifications'] = array_slice($co['notifications'], 0, 150);
                break;

            case 'REJECT_MKT_CAMPAIGN':
                if ($effectiveRole !== 'FINANZAS' && !$isCoord) {
                    rollbackQuietly($pdo);
                    http_response_code(403);
                    echo json_encode(['error' => 'FORBIDDEN_ROLE', 'message' => 'Solo Finanzas puede denegar paquetes de marketing.'], JSON_UNESCAPED_UNICODE);
                    exit;
                }
                $campIdRej = trim((string)($inner['campaignId'] ?? $inner['campId'] ?? ''));
                $co['marketingCampaigns'] = is_array($co['marketingCampaigns'] ?? null) ? $co['marketingCampaigns'] : [];
                $mktRejIdx = null;
                foreach ($co['marketingCampaigns'] as $idxM => $mcItem) {
                    if (is_array($mcItem) && (string)($mcItem['id'] ?? '') === $campIdRej) {
                        $mktRejIdx = $idxM;
                        break;
                    }
                }
                if ($mktRejIdx === null || ($co['marketingCampaigns'][$mktRejIdx]['status'] ?? '') !== 'PENDIENTE_FINANZAS') {
                    rollbackQuietly($pdo);
                    http_response_code(409);
                    echo json_encode(['error' => 'CAMPAIGN_NOT_PENDING', 'message' => 'La campaña no existe o ya fue tramitada.'], JSON_UNESCAPED_UNICODE);
                    exit;
                }
                $MKT_REJECT_REASONS_ALLOWED = [
                    'Saldo insuficiente o reservado para materiales críticos de I+D',
                    'El paquete supera el límite recomendable para esta fase',
                    'El motivo o tipo de pack elegido no encaja ahora con el plan',
                    'Conviene esperar a ingresar contrato comercial o patrocinio'
                ];
                $rejMktReason = trim((string)($inner['reason'] ?? ''));
                if (!$isCoord) {
                    if (!in_array($rejMktReason, $MKT_REJECT_REASONS_ALLOWED, true)) {
                        rollbackQuietly($pdo);
                        http_response_code(400);
                        echo json_encode(['error' => 'INVALID_REJECT_REASON', 'message' => 'Debes seleccionar un motivo de denegación tipificado válido.'], JSON_UNESCAPED_UNICODE);
                        exit;
                    }
                } else {
                    if ($rejMktReason === '') $rejMktReason = $MKT_REJECT_REASONS_ALLOWED[0];
                    $rejMktReason = mb_substr($rejMktReason, 0, 240, 'UTF-8');
                }
                $co['marketingCampaigns'][$mktRejIdx]['status'] = 'DENEGADO';
                $co['marketingCampaigns'][$mktRejIdx]['rejectReason'] = $rejMktReason;
                $co['marketingCampaigns'][$mktRejIdx]['rejectedAt'] = $now;
                $co['marketingCampaigns'][$mktRejIdx]['updatedAt'] = $now;
                $mktRejNames = [
                    'MK-SAT' => 'Pack Satélite',
                    'MK-TRA' => 'Prensa Tradicional',
                    'MK-HYB' => 'Despegue Híbrido',
                    'MK-SUP' => 'Cobertura Supernova'
                ];
                $rejPkgKey = (string)($co['marketingCampaigns'][$mktRejIdx]['packageId'] ?? '');
                $pkgNameRej = $mktRejNames[$rejPkgKey] ?? 'Marketing';
                $co['notifications'] = is_array($co['notifications'] ?? null) ? $co['notifications'] : [];
                array_unshift($co['notifications'], [
                    'id' => 'N-' . $now . '-MKTR-' . mt_rand(10, 99),
                    'role' => 'MARKETING',
                    'message' => 'Finanzas denegó el paquete "' . $pkgNameRej . '". Motivo: ' . $rejMktReason,
                    'type' => 'error',
                    'date' => date('d/m/Y, H:i:s'),
                    'timestamp' => $now,
                    'updatedAt' => $now,
                    'read' => false,
                    'target' => ['view' => 'campaigns', 'anchorId' => 'mkt-campaigns-section']
                ]);
                $co['notifications'] = array_slice($co['notifications'], 0, 150);
                break;

            case 'UPDATE_MARKETING':
                $co['marketingCampaigns'] = is_array($co['marketingCampaigns'] ?? null) ? $co['marketingCampaigns'] : [];
                $actorMkt = strtoupper(trim((string)($auth['role'] ?? '')));
                $isMktTeacher = $isCoord || in_array($actorMkt, ['LEN', 'LYE'], true);
                $mktPackages = [
                    'MK-SAT' => ['name' => 'Pack Satélite', 'tier' => '100% Online', 'price' => 200, 'actions' => 3],
                    'MK-TRA' => ['name' => 'Prensa Tradicional', 'tier' => '100% Físico', 'price' => 300, 'actions' => 3],
                    'MK-HYB' => ['name' => 'Despegue Híbrido', 'tier' => 'Mixto Básico', 'price' => 375, 'actions' => 4],
                    'MK-SUP' => ['name' => 'Cobertura Supernova', 'tier' => 'Premium', 'price' => 550, 'actions' => 6]
                ];
                $mktPrintOnlyReason = 'Publicar un anuncio en la edición impresa de «Órbita.»';
                $MKT_PACK_REASONS_ALLOWED = [
                    'Dar a conocer nuestra marca y producto en MARS-KET',
                    'Cumplir un contrato comercial o patrocinio',
                    $mktPrintOnlyReason,
                    'Subir puntuación en Marca y Comunicación (IGE)',
                    'Lanzar nuestra primera campaña y sumar acciones',
                    'Optimizar el precio por acción (€v/acción) del pack',
                    'Reforzar la visibilidad antes de cerrar fase o la final',
                    'Promocionar la startup tras el prototipo o los vuelos'
                ];
                if (!empty($inner['campaign'])) {
                    if ($effectiveRole !== 'MARKETING' && !$isCoord) {
                        rollbackQuietly($pdo); http_response_code(403);
                        echo json_encode(['error' => 'FORBIDDEN_ROLE', 'message' => 'Solo Marketing puede solicitar paquetes publicitarios.'], JSON_UNESCAPED_UNICODE); exit;
                    }
                    if (!is_array($inner['campaign'])) {
                        rollbackQuietly($pdo); http_response_code(400);
                        echo json_encode(['error' => 'INVALID_CAMPAIGN_PAYLOAD', 'message' => 'Datos de campaña no válidos.'], JSON_UNESCAPED_UNICODE); exit;
                    }
                    $curBal = $calcBalance($co['ledger']);
                    if ($curBal <= 0) {
                        rollbackQuietly($pdo); http_response_code(400);
                        echo json_encode(['error' => 'INSUFFICIENT_FUNDS', 'message' => 'Empresa bloqueada en números rojos (saldo <= 0 €v).', 'currentBalance' => $curBal]); exit;
                    }
                    $camp = $inner['campaign'];
                    $pkgIdIn = (string)($camp['packageId'] ?? '');
                    if (!isset($mktPackages[$pkgIdIn])) {
                        rollbackQuietly($pdo); http_response_code(400);
                        echo json_encode(['error' => 'INVALID_MARKETING_PACKAGE', 'message' => 'Paquete de marketing no válido.'], JSON_UNESCAPED_UNICODE); exit;
                    }
                    $pkgMeta = $mktPackages[$pkgIdIn];
                    $campIdStr = trim((string)($camp['id'] ?? ''));
                    if ($campIdStr !== '' && !isValidEntityIdServer($campIdStr)) {
                        rollbackQuietly($pdo); http_response_code(400);
                        echo json_encode(['error' => 'INVALID_CAMPAIGN_ID', 'message' => 'Identificador de campaña no válido.'], JSON_UNESCAPED_UNICODE); exit;
                    }
                    $foundCampIdx = -1;
                    if ($campIdStr !== '') {
                        foreach ($co['marketingCampaigns'] as $cIdx => $exC) {
                            if ((string)($exC['id'] ?? '') === $campIdStr) { $foundCampIdx = $cIdx; break; }
                        }
                    }
                    if ($foundCampIdx >= 0) {
                        if (!$isCoord) {
                            rollbackQuietly($pdo); http_response_code(409);
                            echo json_encode(['error' => 'CAMPAIGN_IMMUTABLE', 'message' => 'Una solicitud ya enviada no se puede modificar.'], JSON_UNESCAPED_UNICODE); exit;
                        }
                        $prevC = $co['marketingCampaigns'][$foundCampIdx];
                        $camp['price'] = $pkgMeta['price'];
                        $camp['totalActions'] = $pkgMeta['actions'];
                        if (!array_key_exists('driveUrl', $camp) && array_key_exists('driveUrl', $prevC)) $camp['driveUrl'] = $prevC['driveUrl'];
                        if (!array_key_exists('requestReason', $camp) && array_key_exists('requestReason', $prevC)) $camp['requestReason'] = $prevC['requestReason'];
                        $co['marketingCampaigns'][$foundCampIdx] = array_merge($prevC, $camp);
                    } elseif (!$isCoord) {
                        $reqReason = trim((string)($inner['requestReason'] ?? ($camp['requestReason'] ?? '')));
                        if (!in_array($reqReason, $MKT_PACK_REASONS_ALLOWED, true) || ($pkgIdIn === 'MK-SAT' && $reqReason === $mktPrintOnlyReason)) {
                            rollbackQuietly($pdo); http_response_code(400);
                            echo json_encode(['error' => 'INVALID_MARKETING_REASON', 'message' => 'Motivo principal no válido para este paquete.'], JSON_UNESCAPED_UNICODE); exit;
                        }
                        $pendingMktCount = 0;
                        foreach ($co['marketingCampaigns'] as $exCPend) {
                            if (is_array($exCPend) && ($exCPend['status'] ?? '') === 'PENDIENTE_FINANZAS') $pendingMktCount++;
                        }
                        if ($pendingMktCount >= 1) {
                            rollbackQuietly($pdo); http_response_code(409);
                            echo json_encode(['error' => 'MAX_PENDING_CAMPAIGNS', 'message' => 'Ya tenéis un paquete pendiente en Finanzas.'], JSON_UNESCAPED_UNICODE); exit;
                        }
                        $freeBalCreateMkt = round($curBal - computeCommittedB2CServer($co), 2);
                        if ($curBal < (float)$pkgMeta['price'] || $freeBalCreateMkt < (float)$pkgMeta['price']) {
                            rollbackQuietly($pdo); http_response_code(400);
                            echo json_encode(['error' => 'INSUFFICIENT_FUNDS', 'message' => 'Saldo libre insuficiente (' . number_format($freeBalCreateMkt, 2, '.', '') . ' €v libres).'], JSON_UNESCAPED_UNICODE); exit;
                        }
                        if ($campIdStr === '') $campIdStr = 'MKT-' . $now . '-' . mt_rand(10, 99);
                        array_unshift($co['marketingCampaigns'], [
                            'id' => $campIdStr, 'packageId' => $pkgIdIn, 'packageName' => $pkgMeta['name'], 'packageTier' => $pkgMeta['tier'],
                            'price' => (float)$pkgMeta['price'], 'totalActions' => (int)$pkgMeta['actions'], 'executedActions' => [],
                            'title' => 'Campaña ' . $pkgMeta['name'] . ' (' . $pkgMeta['tier'] . ')', 'requestReason' => $reqReason,
                            'driveUrl' => '', 'status' => 'PENDIENTE_FINANZAS', 'date' => date('d/m/Y, H:i:s'), 'timestamp' => $now, 'updatedAt' => $now
                        ]);
                    } else {
                        if ($campIdStr === '') $camp['id'] = 'MKT-' . $now . '-' . mt_rand(10, 99);
                        $camp['packageName'] = $pkgMeta['name']; $camp['packageTier'] = $pkgMeta['tier'];
                        $camp['price'] = (float)$pkgMeta['price']; $camp['totalActions'] = (int)$pkgMeta['actions'];
                        $coordDriveIn = trim((string)($camp['driveUrl'] ?? ($inner['driveUrl'] ?? '')));
                        $camp['driveUrl'] = ($coordDriveIn !== '' && isValidDriveUrlServer($coordDriveIn)) ? $coordDriveIn : '';
                        $coordReasonIn = trim((string)($inner['requestReason'] ?? ($camp['requestReason'] ?? '')));
                        $camp['requestReason'] = $coordReasonIn !== '' ? mb_substr($coordReasonIn, 0, 240, 'UTF-8') : '';
                        array_unshift($co['marketingCampaigns'], $camp);
                    }
                }
                if (!empty($inner['actionItem']) && !empty($inner['campaignId'])) {
                    if ($effectiveRole !== 'MARKETING' && !$isMktTeacher) {
                        rollbackQuietly($pdo);
                        http_response_code(403);
                        echo json_encode(['error' => 'FORBIDDEN_ROLE', 'message' => 'Solo Marketing o el profesorado de Lengua/LYE/Coordinación puede gestionar acciones publicitarias.'], JSON_UNESCAPED_UNICODE);
                        exit;
                    }
                    $incomingItem = $inner['actionItem'];
                    $actDriveIn = trim((string)($incomingItem['driveUrl'] ?? $incomingItem['url'] ?? ''));
                    if ($actDriveIn === '' || !isValidDriveUrlServer($actDriveIn)) {
                        rollbackQuietly($pdo);
                        http_response_code(400);
                        echo json_encode(['error' => 'INVALID_DRIVE_URL', 'message' => 'La acción publicitaria requiere un enlace válido de Google Drive.'], JSON_UNESCAPED_UNICODE);
                        exit;
                    }
                    $incomingItem['driveUrl'] = $actDriveIn;
                    $incomingItem['url'] = $actDriveIn;
                    unset($incomingItem['href'], $incomingItem['link'], $incomingItem['sourceUrl']);
                    $incomingId = (string)($incomingItem['id'] ?? '');
                    if ($incomingId !== '' && !isValidEntityIdServer($incomingId)) {
                        rollbackQuietly($pdo);
                        http_response_code(400);
                        echo json_encode(['error' => 'INVALID_ACTION_ID', 'message' => 'Identificador de acción publicitaria no válido.'], JSON_UNESCAPED_UNICODE);
                        exit;
                    }
                    if (!$isMktTeacher) {
                        $incomingItem['status'] = 'PENDIENTE_CEO';
                        unset($incomingItem['teacherScore'], $incomingItem['gradedBy'], $incomingItem['gradedAt'], $incomingItem['approvedByCoordAt'], $incomingItem['publishedInOrbita'], $incomingItem['orbitaArticleId']);
                    }
                    $campFoundForAct = false;
                    foreach ($co['marketingCampaigns'] as &$c) {
                        if ((string)($c['id'] ?? '') === (string)($inner['campaignId'])) {
                            $campFoundForAct = true;
                            if (($c['status'] ?? '') !== 'ACTIVO' && !$isCoord) {
                                rollbackQuietly($pdo);
                                http_response_code(400);
                                echo json_encode(['error' => 'CAMPAIGN_NOT_ACTIVE', 'message' => 'La campaña debe estar ACTIVA para entregar acciones.'], JSON_UNESCAPED_UNICODE);
                                exit;
                            }
                            $c['executedActions'] = is_array($c['executedActions'] ?? null) ? $c['executedActions'] : [];
                            $totalAllowedMkt = (int)($c['totalActions'] ?? 3);
                            $updated = false;
                            if ($incomingId !== '') {
                                foreach ($c['executedActions'] as &$exAct) {
                                    if ((string)($exAct['id'] ?? '') === $incomingId) {
                                        if (!$isCoord && (($exAct['status'] ?? '') === 'APROBADO_DOCENTE' || !empty($exAct['publishedInOrbita']))) {
                                            rollbackQuietly($pdo);
                                            http_response_code(409);
                                            echo json_encode(['error' => 'MKT_ACTION_LOCKED', 'message' => 'Esta acción ya fue aprobada por Coordinación o publicada en Órbita.'], JSON_UNESCAPED_UNICODE);
                                            exit;
                                        }
                                        $exTs = max((int)($exAct['resubmittedAt'] ?? 0), (int)($exAct['reviewedAt'] ?? 0), (int)($exAct['updatedAt'] ?? 0));
                                        $inTs = max((int)($incomingItem['resubmittedAt'] ?? 0), (int)($incomingItem['reviewedAt'] ?? 0), (int)($incomingItem['updatedAt'] ?? 0));
                                        if ($inTs === 0 || $inTs >= $exTs) {
                                            $savedTeacherMeta = [];
                                            foreach (['teacherScore', 'gradedBy', 'gradedAt', 'approvedByCoordAt', 'publishedInOrbita', 'orbitaArticleId'] as $tmK) {
                                                if (array_key_exists($tmK, $exAct)) $savedTeacherMeta[$tmK] = $exAct[$tmK];
                                            }
                                            $exAct = array_merge($exAct, $incomingItem);
                                            if (!$isMktTeacher) {
                                                foreach ($savedTeacherMeta as $tmK => $tmV) {
                                                    $exAct[$tmK] = $tmV;
                                                }
                                            }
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
                    if (!$campFoundForAct) {
                        rollbackQuietly($pdo);
                        http_response_code(404);
                        echo json_encode(['error' => 'CAMPAIGN_NOT_FOUND', 'message' => 'Campaña no encontrada.'], JSON_UNESCAPED_UNICODE);
                        exit;
                    }
                }
                if (!empty($inner['decideAction']) && is_array($inner['decideAction'])) {
                    if ($effectiveRole !== 'CEO' && !$isCoord) {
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
                                    if (!$isCoord && (($exAct['status'] ?? '') === 'APROBADO_DOCENTE' || !empty($exAct['publishedInOrbita']))) {
                                        rollbackQuietly($pdo);
                                        http_response_code(409);
                                        echo json_encode(['error' => 'MKT_ACTION_LOCKED', 'message' => 'Esta acción ya fue aprobada por Coordinación o publicada en Órbita.'], JSON_UNESCAPED_UNICODE);
                                        exit;
                                    }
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
                $ownerMapSub = getDeliverableOwnerMapServer();
                $defSub = $ownerMapSub[$rawKey] ?? null;
                $isAdminOverride = $isCoord;
                if ($rawKey === '' || !$defSub) {
                    rollbackQuietly($pdo);
                    http_response_code(400);
                    echo json_encode(['error' => 'INVALID_DELIVERABLE_KEY', 'message' => 'Clave de entregable no reconocida.'], JSON_UNESCAPED_UNICODE);
                    exit;
                }
                $driveUrl = trim((string)($inner['driveUrl'] ?? $inner['url'] ?? ''));
                if ($driveUrl === '' && $rawKey === 'hoja_taller_fyq' && is_array($co['deliverables']['hoja_taller_fyq'] ?? null)) {
                    $driveUrl = trim((string)($co['deliverables']['hoja_taller_fyq']['driveUrl'] ?? $co['deliverables']['hoja_taller_fyq']['url'] ?? ''));
                }
                if ($driveUrl === '' || !isValidDriveUrlServer($driveUrl)) {
                    rollbackQuietly($pdo);
                    http_response_code(400);
                    echo json_encode(['error' => 'INVALID_DRIVE_URL', 'message' => 'Se requiere un enlace válido de Google Drive.'], JSON_UNESCAPED_UNICODE);
                    exit;
                }
                if (!$isAdminOverride) {
                    $ownerRole = (string)$defSub['role'];
                    $isDeptMatch = ($effectiveRole === $ownerRole)
                        || ($rawKey === 'hoja_taller_fyq' && in_array($effectiveRole, ['OPERACIONES_IA', 'TECNICO'], true));
                    if (($effectiveRole === 'CEO' && $ownerRole !== 'CEO') || !$isDeptMatch) {
                        rollbackQuietly($pdo);
                        http_response_code(403);
                        echo json_encode(['error' => 'FORBIDDEN_ROLE', 'message' => 'Solo el departamento propietario puede entregar este documento.'], JSON_UNESCAPED_UNICODE);
                        exit;
                    }
                }
                $reqDelivStatus = trim((string)($inner['status'] ?? ''));
                if ($rawKey === 'hoja_taller_fyq') {
                    $validWorkshop = ['DRAFT_TECNICO', 'EN_TALLER_OPERARIO', 'DEVUELTO_A_TECNICO', 'CEO_REVISION', 'SUBMITTED_TO_CEO', 'DELIVERED_TO_TEACHER'];
                    if (in_array($reqDelivStatus, $validWorkshop, true)) {
                        $status = $reqDelivStatus;
                    } elseif ($isAdminOverride) {
                        $status = 'DELIVERED_TO_TEACHER';
                    } else {
                        $status = 'EN_TALLER_OPERARIO';
                    }
                    if (!$isAdminOverride && in_array($status, ['SUBMITTED_TO_CEO', 'DELIVERED_TO_TEACHER'], true)) {
                        if (!isDeliverableUnlockedServer($rawKey, $co, $actionStateCtx['config'] ?? [], $now)) {
                            rollbackQuietly($pdo);
                            http_response_code(403);
                            echo json_encode(['error' => 'DELIVERABLE_LOCKED', 'message' => 'La elevación curricular de la Hoja de Taller está bloqueada hasta Fase III.'], JSON_UNESCAPED_UNICODE);
                            exit;
                        }
                    }
                    if (!$isAdminOverride && $status === 'DELIVERED_TO_TEACHER' && $effectiveRole !== 'CEO') {
                        $status = 'SUBMITTED_TO_CEO';
                    }
                } else {
                    if (!$isAdminOverride && !isDeliverableUnlockedServer($rawKey, $co, $actionStateCtx['config'] ?? [], $now)) {
                        rollbackQuietly($pdo);
                        http_response_code(403);
                        echo json_encode(['error' => 'DELIVERABLE_LOCKED', 'message' => 'Este entregable aún no ha alcanzado su fecha de apertura.'], JSON_UNESCAPED_UNICODE);
                        exit;
                    }
                    if ($isAdminOverride) {
                        $status = 'DELIVERED_TO_TEACHER';
                    } elseif ($effectiveRole === 'CEO' && (string)$defSub['role'] === 'CEO' && $reqDelivStatus === 'DELIVERED_TO_TEACHER') {
                        $status = 'DELIVERED_TO_TEACHER';
                    } else {
                        $status = 'SUBMITTED_TO_CEO';
                    }
                }
                $returnReasonId = null;
                $returnReason = null;

                $existingDoc = is_array($co['deliverables'][$rawKey] ?? null) ? $co['deliverables'][$rawKey] : [];
                $existingStUpper = strtoupper(trim((string)($existingDoc['status'] ?? '')));
                if (!$isAdminOverride && in_array($existingStUpper, ['DELIVERED_TO_TEACHER', 'REVIEWED', 'ACCEPTED', 'GRADED', 'APPROVED'], true) && empty($existingDoc['returnByTeacher'])) {
                    rollbackQuietly($pdo);
                    http_response_code(409);
                    echo json_encode(['error' => 'DELIVERABLE_ALREADY_DELIVERED', 'message' => 'Este entregable ya fue elevado al profesorado y no puede degradarse salvo que el docente solicite subsanación.'], JSON_UNESCAPED_UNICODE);
                    exit;
                }
                if (!$isAdminOverride && $rawKey === 'hoja_taller_fyq' && $existingStUpper === 'SUBMITTED_TO_CEO') {
                    rollbackQuietly($pdo);
                    http_response_code(409);
                    echo json_encode(['error' => 'DELIVERABLE_PENDING_CEO', 'message' => 'La Hoja de Taller está en revisión del CEO y no puede modificarse hasta que el CEO la devuelva.'], JSON_UNESCAPED_UNICODE);
                    exit;
                }
                $existingHistory = is_array($existingDoc['history'] ?? null) ? $existingDoc['history'] : [];
                $lastWorkshopCheckAt = $existingDoc['lastWorkshopCheckAt'] ?? null;
                $prevTeacherReturned = !empty($existingDoc['returnByTeacher']) || !empty($existingDoc['wasTeacherReturned']);
                $prevTeacherRole = $existingDoc['returnByTeacherRole'] ?? null;

                if ($rawKey === 'hoja_taller_fyq') {
                    $returnReasonId = $inner['returnReasonId'] ?? null;
                    $returnReason = $inner['returnReason'] ?? null;
                    $prevUrlClean = trim((string)($existingDoc['driveUrl'] ?? ''));
                    if ($status !== $existingStUpper || $driveUrl !== $prevUrlClean || empty($existingHistory)) {
                        $existingHistory[] = [
                            'id' => 'hoja_' . $now . '_' . count($existingHistory),
                            'by' => $isAdminOverride ? 'ADMIN' : $effectiveRole,
                            'status' => $status,
                            'driveUrl' => $driveUrl,
                            'at' => $now
                        ];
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
                    'returnByTeacher' => false,
                    'returnCount' => (int)($existingDoc['returnCount'] ?? 0),
                    'updatedAt' => $monoDelivIso
                ];
                if (!empty($existingDoc['firstDeliveredAt'])) {
                    $newDelivObj['firstDeliveredAt'] = $existingDoc['firstDeliveredAt'];
                } elseif ($status === 'DELIVERED_TO_TEACHER') {
                    $newDelivObj['firstDeliveredAt'] = $monoDelivIso;
                }
                if ($status === 'SUBMITTED_TO_CEO') {
                    if ($existingStUpper === 'SUBMITTED_TO_CEO' && !empty($existingDoc['submittedToCeoAt'])) {
                        $newDelivObj['submittedToCeoAt'] = $existingDoc['submittedToCeoAt'];
                    } else {
                        $newDelivObj['submittedToCeoAt'] = $monoDelivIso;
                    }
                }
                if ($status === 'DELIVERED_TO_TEACHER' && (!empty($inner['resubmittedAfterTeacherReturn']) || $prevTeacherReturned)) {
                    $newDelivObj['resubmittedAfterTeacherReturn'] = true;
                    $newDelivObj['resubmittedAt'] = !empty($inner['resubmittedAt']) ? (string)$inner['resubmittedAt'] : $monoDelivIso;
                } elseif (in_array($status, ['SUBMITTED_TO_CEO', 'EN_TALLER_OPERARIO', 'DEVUELTO_A_TECNICO', 'DRAFT_TECNICO'], true) && (!empty($inner['wasTeacherReturned']) || $prevTeacherReturned)) {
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
                if ($rawKey === 'brandIdentity_dec' || $rawKey === 'brandIdentity_apr') {
                    $targetBrandSt = ($status === 'DELIVERED_TO_TEACHER') ? 'PENDIENTE' : 'PENDIENTE_CEO';
                    syncBrandApprovalFromDeliverableServer($co, (string)$cid, $rawKey, $driveUrl, $targetBrandSt, $now);
                }
                syncCompanyLenDeliverablesServer($co, (string)$cid);
                break;

            case 'CEO_REVIEW_DELIVERABLE':
                if ($effectiveRole !== 'CEO' && !$isCoord) {
                    rollbackQuietly($pdo);
                    http_response_code(403);
                    echo json_encode(['error' => 'UNAUTHORIZED_ROLE', 'message' => 'Solo el CEO o Coordinación puede supervisar entregables.']);
                    exit;
                }
                $rawKey = trim((string)($inner['key'] ?? $inner['docKey'] ?? $inner['docType'] ?? ''));
                $ownerMapCeo = getDeliverableOwnerMapServer();
                if ($rawKey === '' || !isset($ownerMapCeo[$rawKey])) {
                    rollbackQuietly($pdo);
                    http_response_code(400);
                    echo json_encode(['error' => 'INVALID_DELIVERABLE_KEY']);
                    exit;
                }
                $co['deliverables'] = is_array($co['deliverables'] ?? null) ? $co['deliverables'] : [];
                if (!isset($co['deliverables'][$rawKey])) {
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
                $isAdminCeo = $isCoord;
                if (!$isAdminCeo && $rawKey === 'hoja_taller_fyq' && in_array($subAction, ['APPROVE', 'RESUBMIT_TO_TEACHER'], true)) {
                    if (!isDeliverableUnlockedServer($rawKey, $co, $actionStateCtx['config'] ?? [], $now)) {
                        rollbackQuietly($pdo);
                        http_response_code(403);
                        echo json_encode(['error' => 'DELIVERABLE_LOCKED', 'message' => 'La elevación de la Hoja de Taller a FyQ se abre en Fase III.'], JSON_UNESCAPED_UNICODE);
                        exit;
                    }
                }
                if ($subAction === 'RESUBMIT_TO_TEACHER') {
                    $chkNewUrl = trim((string)($inner['driveUrl'] ?? ''));
                    if ($chkNewUrl !== '' && !isValidDriveUrlServer($chkNewUrl)) {
                        rollbackQuietly($pdo);
                        http_response_code(400);
                        echo json_encode(['error' => 'INVALID_DRIVE_URL', 'message' => 'Enlace de Google Drive no válido.'], JSON_UNESCAPED_UNICODE);
                        exit;
                    }
                }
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
                        unset($currentDoc['returnReasonId'], $currentDoc['returnReason'], $currentDoc['returnDriveUrl'], $currentDoc['returnByTeacher'], $currentDoc['returnByTeacherRole'], $currentDoc['wasTeacherReturned'], $currentDoc['autoEscalatedByDeadline'], $currentDoc['autoEscalatedAt'], $currentDoc['submittedToCeoAt']);
                        $currentDoc['updatedAt'] = $monoIso;
                    }
                    if ($cameFromTeacher) {
                        $currentDoc['resubmittedAfterTeacherReturn'] = true;
                        $currentDoc['resubmittedAt'] = $monoIso;
                    }
                    if ($rawKey === 'brandIdentity_dec' || $rawKey === 'brandIdentity_apr') {
                        $brandDocUrl = trim((string)($currentDoc['driveUrl'] ?? ($currentDoc['url'] ?? '')));
                        syncBrandApprovalFromDeliverableServer($co, (string)$cid, $rawKey, $brandDocUrl, 'PENDIENTE', $now);
                    }
                    if ($rawKey === 'hoja_taller_fyq') {
                        $curHistApprove = is_array($currentDoc['history'] ?? null) ? $currentDoc['history'] : [];
                        $curHistApprove[] = [
                            'id' => 'hoja_' . $now . '_' . count($curHistApprove),
                            'by' => 'CEO',
                            'status' => 'DELIVERED_TO_TEACHER',
                            'driveUrl' => (string)($currentDoc['driveUrl'] ?? ''),
                            'at' => $now
                        ];
                        $currentDoc['history'] = $curHistApprove;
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
                        unset($currentDoc['returnReasonId'], $currentDoc['returnReason'], $currentDoc['returnDriveUrl'], $currentDoc['returnByTeacher'], $currentDoc['returnByTeacherRole'], $currentDoc['wasTeacherReturned'], $currentDoc['autoEscalatedByDeadline'], $currentDoc['autoEscalatedAt'], $currentDoc['submittedToCeoAt']);
                    }
                    if ($rawKey === 'brandIdentity_dec' || $rawKey === 'brandIdentity_apr') {
                        $brandDocUrlResub = trim((string)($currentDoc['driveUrl'] ?? ($currentDoc['url'] ?? '')));
                        syncBrandApprovalFromDeliverableServer($co, (string)$cid, $rawKey, $brandDocUrlResub, 'PENDIENTE', $now);
                    }
                    if ($rawKey === 'hoja_taller_fyq') {
                        $curHistResub = is_array($currentDoc['history'] ?? null) ? $currentDoc['history'] : [];
                        $curHistResub[] = [
                            'id' => 'hoja_' . $now . '_' . count($curHistResub),
                            'by' => 'CEO',
                            'status' => 'DELIVERED_TO_TEACHER',
                            'driveUrl' => (string)($currentDoc['driveUrl'] ?? ''),
                            'at' => $now
                        ];
                        $currentDoc['history'] = $curHistResub;
                    }
                } elseif ($subAction === 'RETURN') {
                    $reasonId = trim((string)($inner['reasonId'] ?? ''));
                    $reasonText = trim((string)($inner['reasonText'] ?? $inner['reason'] ?? $reasonId));
                    $retDriveUrl = trim((string)($inner['returnDriveUrl'] ?? ''));
                    if ($retDriveUrl !== '' && !isValidDriveUrlServer($retDriveUrl)) {
                        rollbackQuietly($pdo);
                        http_response_code(400);
                        echo json_encode(['error' => 'INVALID_DRIVE_URL', 'message' => 'El enlace opcional de revisión debe ser una URL válida de Google Drive.'], JSON_UNESCAPED_UNICODE);
                        exit;
                    }
                    $cameFromTeacherRet = is_array($currentDoc) && (!empty($currentDoc['returnByTeacher']) || !empty($currentDoc['wasTeacherReturned']));
                    $savedTeacherRetRole = is_array($currentDoc) ? trim((string)($currentDoc['returnByTeacherRole'] ?? '')) : '';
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
                        unset($currentDoc['returnByTeacher'], $currentDoc['autoEscalatedByDeadline'], $currentDoc['autoEscalatedAt'], $currentDoc['submittedToCeoAt']);
                        if ($cameFromTeacherRet) {
                            $currentDoc['wasTeacherReturned'] = true;
                            $currentDoc['returnByTeacherRole'] = $savedTeacherRetRole !== '' ? $savedTeacherRetRole : 'DOCENTE';
                        } else {
                            unset($currentDoc['returnByTeacherRole'], $currentDoc['wasTeacherReturned']);
                        }
                        $currentDoc['updatedAt'] = $monoIso;
                    }
                    if ($rawKey === 'hoja_taller_fyq') {
                        $curHistRet = is_array($currentDoc['history'] ?? null) ? $currentDoc['history'] : [];
                        $curHistRet[] = [
                            'id' => 'hoja_' . $now . '_' . count($curHistRet),
                            'by' => 'CEO',
                            'status' => 'CEO_REVISION',
                            'driveUrl' => (string)($currentDoc['driveUrl'] ?? ''),
                            'at' => $now
                        ];
                        $currentDoc['history'] = $curHistRet;
                    }
                } else {
                    rollbackQuietly($pdo);
                    http_response_code(400);
                    echo json_encode(['error' => 'INVALID_REVIEW_ACTION']);
                    exit;
                }
                syncCompanyLenDeliverablesServer($co, (string)$cid);
                break;

            case 'DOCENTE_REVIEW_DELIVERABLE':
                if (empty($auth['isAdmin']) && empty($auth['isCoordinator'])) {
                    rollbackQuietly($pdo);
                    http_response_code(403);
                    echo json_encode(['error' => 'UNAUTHORIZED_ROLE', 'message' => 'Solo el profesorado o Coordinación puede devolver entregables.']);
                    exit;
                }
                $rawKey = trim((string)($inner['key'] ?? $inner['docKey'] ?? $inner['docType'] ?? ''));
                $ownerMapDoc = getDeliverableOwnerMapServer();
                if ($rawKey === '' || !isset($ownerMapDoc[$rawKey])) {
                    rollbackQuietly($pdo);
                    http_response_code(400);
                    echo json_encode(['error' => 'INVALID_DELIVERABLE_KEY', 'message' => 'Clave de entregable no válida.']);
                    exit;
                }
                $actorTeacherRoleDoc = strtoupper(trim((string)($auth['role'] ?? '')));
                $docSubjDoc = strtoupper((string)($ownerMapDoc[$rawKey]['subject'] ?? ''));
                if (!$isCoord && $actorTeacherRoleDoc !== 'DOCENTE' && $actorTeacherRoleDoc !== $docSubjDoc) {
                    rollbackQuietly($pdo);
                    http_response_code(403);
                    echo json_encode(['error' => 'SUBJECT_FORBIDDEN', 'message' => 'No tienes permisos para devolver entregables de otra asignatura.']);
                    exit;
                }
                $co['deliverables'] = is_array($co['deliverables'] ?? null) ? $co['deliverables'] : [];
                $currentDoc = $co['deliverables'][$rawKey] ?? null;
                $reasonId = trim((string)($inner['reasonId'] ?? ''));
                $reasonText = trim((string)($inner['reasonText'] ?? $inner['reason'] ?? $reasonId));
                $driveUrl = is_array($currentDoc) ? (string)($currentDoc['driveUrl'] ?? ($currentDoc['url'] ?? '')) : (string)$currentDoc;

                $lenDocToPhase = ['lenPressRelease' => 'I', 'lenAd' => 'II', 'lenReportage' => 'III', 'lenNews' => 'IV'];
                $lenPh = $lenDocToPhase[$rawKey] ?? null;
                $prPrev = ($lenPh !== null && is_array($co['pressReleases'][$lenPh] ?? null)) ? $co['pressReleases'][$lenPh] : null;
                if ($driveUrl === '' && $prPrev && !empty($prPrev['driveUrl'])) {
                    $driveUrl = trim((string)$prPrev['driveUrl']);
                }
                $prPrevMs = $prPrev ? max(parseMsTimestamp($prPrev['updatedAt'] ?? 0), parseMsTimestamp($prPrev['publishedAt'] ?? 0), parseMsTimestamp($prPrev['returnedAt'] ?? 0)) : 0;

                $prevDocMs = is_array($currentDoc) ? parseMsTimestamp($currentDoc['updatedAt'] ?? 0) : 0;
                $retMs = max($now, $prevDocMs + 1, $prPrevMs + 1);
                $returnDriveUrl = trim((string)($inner['returnDriveUrl'] ?? ''));
                if ($returnDriveUrl !== '' && !isValidDriveUrlServer($returnDriveUrl)) {
                    rollbackQuietly($pdo);
                    http_response_code(400);
                    echo json_encode(['error' => 'INVALID_DRIVE_URL', 'message' => 'El enlace de corrección debe ser una URL válida de Google Drive.']);
                    exit;
                }
                $rawReturnBy = trim((string)($inner['returnByTeacherRole'] ?? ''));
                $returnByTeacherRole = (!$isCoord && $actorTeacherRoleDoc !== '')
                    ? $actorTeacherRoleDoc
                    : ($rawReturnBy !== '' ? $rawReturnBy : 'DOCENTE');
                $resolvedRetTeacher = $returnByTeacherRole !== '' ? $returnByTeacherRole : 'DOCENTE';
                $preservedDoc = [
                    'driveUrl' => $driveUrl,
                    'status' => 'CEO_REVISION',
                    'returnReasonId' => $reasonId,
                    'returnReason' => $reasonText,
                    'returnDriveUrl' => !empty($returnDriveUrl) ? $returnDriveUrl : null,
                    'returnByTeacher' => true,
                    'returnByTeacherRole' => $resolvedRetTeacher,
                    'returnCount' => ((int)(is_array($currentDoc) ? ($currentDoc['returnCount'] ?? 0) : 0)) + 1,
                    'updatedAt' => isoMsNow($retMs)
                ];
                if (is_array($currentDoc)) {
                    if (!empty($currentDoc['firstDeliveredAt'])) $preservedDoc['firstDeliveredAt'] = $currentDoc['firstDeliveredAt'];
                    if (is_array($currentDoc['history'] ?? null)) $preservedDoc['history'] = $currentDoc['history'];
                    if (!empty($currentDoc['lastWorkshopCheckAt'])) $preservedDoc['lastWorkshopCheckAt'] = $currentDoc['lastWorkshopCheckAt'];
                }
                $co['deliverables'][$rawKey] = $preservedDoc;
                if ($lenPh !== null) {
                    $co['pressReleases'] = is_array($co['pressReleases'] ?? null) ? $co['pressReleases'] : [];
                    $co['pressReleases'][$lenPh] = array_merge($prPrev ?? [], [
                        'id' => $prPrev['id'] ?? ('PR-' . ($cid !== '' ? (string)$cid : 'CO') . '-' . $lenPh),
                        'phase' => $lenPh,
                        'status' => 'RETURNED',
                        'driveUrl' => $driveUrl,
                        'returnReason' => $reasonText,
                        'returnReasonId' => $reasonId !== '' ? $reasonId : null,
                        'returnDriveUrl' => $returnDriveUrl !== '' ? $returnDriveUrl : null,
                        'returnedByTeacher' => $resolvedRetTeacher,
                        'resubmittedAfterTeacherReturn' => false,
                        'returnedAt' => $retMs,
                        'updatedAt' => $retMs
                    ]);
                }
                syncCompanyLenDeliverablesServer($co, (string)$cid);
                break;

            case 'COORDINATOR_DECIDE_BRAND':
                if (empty($auth['isCoordinator'])) {
                    rollbackQuietly($pdo);
                    http_response_code(403);
                    echo json_encode(['error' => 'UNAUTHORIZED_ROLE', 'message' => 'Solo Coordinación puede validar marcas.'], JSON_UNESCAPED_UNICODE);
                    exit;
                }
                $currBrandSt = strtoupper(trim((string)($co['brandApproval']['status'] ?? '')));
                if ($currBrandSt !== 'PENDIENTE') {
                    rollbackQuietly($pdo);
                    http_response_code(409);
                    echo json_encode(['error' => 'BRAND_ALREADY_DECIDED', 'message' => 'Esta propuesta de marca ya fue resuelta anteriormente.'], JSON_UNESCAPED_UNICODE);
                    exit;
                }
                $approved = !empty($inner['approved']);
                $prevBrandTs = max((int)($co['brandUpdatedAt'] ?? 0), (int)($co['brandApproval']['updatedAt'] ?? 0));
                $brandTs = max($now, $prevBrandTs + 1);
                $co['brandUpdatedAt'] = $brandTs;
                if ($approved) {
                    $incSlogan = trim((string)($inner['officialSlogan'] ?? ''));
                    $pendingSl = trim((string)($co['pendingSlogan'] ?? ($co['brandApproval']['pendingSlogan'] ?? '')));
                    $currSlogan = trim((string)($co['slogan'] ?? ''));
                    $nextSlogan = $incSlogan !== '' ? $incSlogan : ($pendingSl !== '' ? $pendingSl : $currSlogan);
                    $hasPendingLogo = !empty($co['brandApproval']['pendingLogo']);
                    if ($nextSlogan === '' && !$hasPendingLogo && empty($inner['logo'])) {
                        rollbackQuietly($pdo);
                        http_response_code(400);
                        echo json_encode(['error' => 'SLOGAN_REQUIRED', 'message' => 'Debes escribir o confirmar el slogan oficial aprobado.'], JSON_UNESCAPED_UNICODE);
                        exit;
                    }
                    $co['slogan'] = $nextSlogan;
                    if (array_key_exists('logo', $inner) && $inner['logo']) {
                        $logoIn = trim((string)$inner['logo']);
                        $isMediaIn = (bool)preg_match('#^/?api/media/[a-f0-9]{16,40}\.(webp|jpg|jpeg|png|gif)$#i', $logoIn);
                        $isHttpsIn = (bool)preg_match('/^https:\/\/\S+$/i', $logoIn);
                        if ($isMediaIn || $isHttpsIn) {
                            $co['logo'] = $logoIn;
                            $co['logoUpdatedAt'] = $brandTs;
                        }
                    } elseif ($hasPendingLogo) {
                        $co['logo'] = $co['brandApproval']['pendingLogo'];
                        $co['logoUpdatedAt'] = $brandTs;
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
                        $co['brandApproval']['updatedAt'] = $brandTs;
                    }
                    pushCompanyNotificationServer(
                        $co,
                        'MARKETING',
                        "¡Enhorabuena! El logotipo y el eslogan oficial (\"{$co['slogan']}\") han sido APROBADOS por Coordinación y ya son públicos en el HUD.",
                        'success',
                        $now,
                        ['view' => 'brand', 'anchorId' => 'brand-slogan-section']
                    );
                    pushCompanyNotificationServer(
                        $co,
                        'CEO',
                        "Identidad corporativa aprobada y visible para toda la flota. Slogan: \"{$co['slogan']}\".",
                        'success',
                        $now,
                        ['view' => 'dashboard']
                    );
                } else {
                    $rejReason = trim((string)($inner['reason'] ?? ''));
                    $rejDrive = trim((string)($inner['returnDriveUrl'] ?? ''));
                    if ($rejDrive !== '' && !isValidDriveUrlServer($rejDrive)) {
                        rollbackQuietly($pdo);
                        http_response_code(400);
                        echo json_encode(['error' => 'INVALID_DRIVE_URL', 'message' => 'El enlace opcional debe ser una URL válida de Google Drive.'], JSON_UNESCAPED_UNICODE);
                        exit;
                    }
                    unset($co['pendingSlogan'], $co['pendingMission']);
                    $co['brandStatus'] = 'REJECTED';
                    if (!isset($co['brandApproval']) || !is_array($co['brandApproval'])) {
                        $co['brandApproval'] = [];
                    }
                    $co['brandApproval']['status'] = 'RECHAZADO';
                    $co['brandApproval']['updatedAt'] = $brandTs;
                    unset($co['brandApproval']['pendingSlogan']);
                    if ($rejReason !== '') {
                        $co['brandApproval']['feedback'] = $rejReason;
                    } elseif (empty($co['brandApproval']['feedback'])) {
                        $co['brandApproval']['feedback'] = 'Propuesta de marca rechazada por Coordinación.';
                    }
                    if ($rejDrive !== '') {
                        $co['brandApproval']['returnDriveUrl'] = $rejDrive;
                    }
                    $reasonMsg = (string)$co['brandApproval']['feedback'];
                    $notifMsgRej = $rejDrive !== ''
                        ? "Tu propuesta de marca (Logo/Eslogan) ha sido RECHAZADA por Coordinación. Motivo: {$reasonMsg}. Consulta el documento de Drive adjunto."
                        : "Tu propuesta de marca (Logo/Eslogan) ha sido RECHAZADA por Coordinación. Motivo: {$reasonMsg}";
                    pushCompanyNotificationServer(
                        $co,
                        'MARKETING',
                        $notifMsgRej,
                        'error',
                        $now,
                        ['view' => 'brand', 'anchorId' => 'brand-slogan-section']
                    );
                    pushCompanyNotificationServer(
                        $co,
                        'CEO',
                        'Propuesta de identidad corporativa rechazada por Coordinación. Revisa el estado con Marketing.',
                        'error',
                        $now,
                        ['view' => 'dashboard']
                    );
                }
                break;

            case 'SUBMIT_BRAND_PROPOSAL':
                if (!$isCoord && (!$isStudentOfCompany || $effectiveRole !== 'MARKETING' || !empty($auth['isVip']))) {
                    rollbackQuietly($pdo);
                    http_response_code(403);
                    echo json_encode(['error' => 'FORBIDDEN_ROLE', 'message' => 'Solo el Departamento de Marketing puede presentar propuestas de marca.'], JSON_UNESCAPED_UNICODE);
                    exit;
                }
                $currBrandSt = (string)($co['brandApproval']['status'] ?? '');
                if (in_array($currBrandSt, ['PENDIENTE_CEO', 'PENDIENTE'], true)) {
                    rollbackQuietly($pdo);
                    http_response_code(409);
                    echo json_encode(['error' => 'ALREADY_PENDING', 'message' => 'La propuesta ya se encuentra en revisión. Retírala primero si necesitas modificarla.'], JSON_UNESCAPED_UNICODE);
                    exit;
                }
                $driveUrl = trim((string)($inner['driveUrl'] ?? ''));
                if ($driveUrl === '' || !isValidDriveUrlServer($driveUrl)) {
                    rollbackQuietly($pdo);
                    http_response_code(400);
                    echo json_encode(['error' => 'INVALID_DRIVE_URL', 'message' => 'Debes indicar un enlace válido de Google Drive / Docs para la propuesta de Slogan (DOC_11).'], JSON_UNESCAPED_UNICODE);
                    exit;
                }
                $logoUrl = trim((string)($inner['logoUrl'] ?? ''));
                if ($logoUrl !== '') {
                    $isMediaLogo = (bool)preg_match('#^/?api/media/[a-f0-9]{16,40}\.(webp|jpg|jpeg|png|gif)$#i', $logoUrl);
                    if ($isMediaLogo) {
                        $normInc = ltrim($logoUrl, '/');
                        $normCoLogo = ltrim(trim((string)($co['logo'] ?? '')), '/');
                        $normPendLogo = ltrim(trim((string)($co['brandApproval']['pendingLogo'] ?? '')), '/');
                        if ($normInc === '' || ($normInc !== $normCoLogo && $normInc !== $normPendLogo)) {
                            rollbackQuietly($pdo);
                            http_response_code(400);
                            echo json_encode(['error' => 'INVALID_LOGO_URL', 'message' => 'La ruta de logotipo en servidor no coincide con el escudo de la empresa.'], JSON_UNESCAPED_UNICODE);
                            exit;
                        }
                    } else {
                        if (!isValidDriveUrlServer($logoUrl) || preg_match('#docs\.google\.com/#i', $logoUrl) || preg_match('#drive\.google\.com/drive/(?:u/\d+/)?folders/#i', $logoUrl)) {
                            rollbackQuietly($pdo);
                            http_response_code(400);
                            echo json_encode(['error' => 'INVALID_LOGO_URL', 'message' => 'El logotipo debe ser un enlace directo a un archivo de imagen en Google Drive (/file/d/...), no un Google Doc ni una carpeta.'], JSON_UNESCAPED_UNICODE);
                            exit;
                        }
                    }
                }
                $rawChangeType = strtoupper(trim((string)($inner['changeType'] ?? 'AMBOS')));
                $changeType = in_array($rawChangeType, ['SLOGAN', 'LOGO', 'AMBOS'], true) ? $rawChangeType : 'AMBOS';
                $conceptLabel = $changeType === 'SLOGAN'
                    ? 'Cambio de Eslogan'
                    : ($changeType === 'LOGO' ? 'Cambio de Escudo / Logo' : 'Identidad Corporativa (Escudo y Eslogan)');
                $prevBrandTs = max((int)($co['brandUpdatedAt'] ?? 0), (int)($co['brandApproval']['updatedAt'] ?? 0));
                $brandTs = max($now, $prevBrandTs + 1);
                $coCodeBrand = (string)($co['code'] ?? $cid);
                $expIdBrand = trim((string)($co['brandApproval']['expId'] ?? ''));
                if ($expIdBrand === '') {
                    $expIdBrand = 'PROP-SLOGAN-' . $coCodeBrand . '-001';
                }
                $pendingLogoFinal = $logoUrl !== ''
                    ? $logoUrl
                    : ($co['brandApproval']['pendingLogo'] ?? ($co['logo'] ?? null));
                $co['brandApproval'] = [
                    'expId' => $expIdBrand,
                    'status' => 'PENDIENTE_CEO',
                    'concept' => $conceptLabel,
                    'changeType' => $changeType,
                    'pendingLogo' => $pendingLogoFinal,
                    'pendingSlogan' => '',
                    'driveUrl' => $driveUrl,
                    'date' => $brandTs,
                    'updatedAt' => $brandTs,
                    'withdrawnByMkt' => false,
                    'feedback' => '',
                    'returnDriveUrl' => ''
                ];
                $co['brandUpdatedAt'] = $brandTs;
                $actorLabelBrand = ($rawRole !== '' && $rawRole !== $effectiveRole) ? "{$rawRole} ({$effectiveRole})" : 'Marketing';
                pushCompanyNotificationServer(
                    $co,
                    'CEO',
                    "{$actorLabelBrand} ha presentado una solicitud de {$conceptLabel} ({$expIdBrand}) para aval y elevación a Coordinación.",
                    'info',
                    $now,
                    ['view' => 'dashboard', 'anchorId' => 'ceo-slogan-approval-panel-dash']
                );
                break;

            case 'WITHDRAW_BRAND_PROPOSAL':
                if (!$isCoord && (!$isStudentOfCompany || $effectiveRole !== 'MARKETING' || !empty($auth['isVip']))) {
                    rollbackQuietly($pdo);
                    http_response_code(403);
                    echo json_encode(['error' => 'FORBIDDEN_ROLE', 'message' => 'Solo el Departamento de Marketing puede retirar su propuesta de marca.'], JSON_UNESCAPED_UNICODE);
                    exit;
                }
                if ((string)($co['brandApproval']['status'] ?? '') !== 'PENDIENTE_CEO') {
                    rollbackQuietly($pdo);
                    http_response_code(409);
                    echo json_encode(['error' => 'INVALID_STATE', 'message' => 'Solo puedes retirar una propuesta antes de que el CEO la avale.'], JSON_UNESCAPED_UNICODE);
                    exit;
                }
                $prevBrandTs = max((int)($co['brandUpdatedAt'] ?? 0), (int)($co['brandApproval']['updatedAt'] ?? 0));
                $brandTs = max($now, $prevBrandTs + 1);
                $co['brandApproval']['status'] = 'DEVUELTO_CEO';
                $co['brandApproval']['withdrawnByMkt'] = true;
                $co['brandApproval']['feedback'] = 'Retirada por Marketing para edición antes del visado CEO.';
                $co['brandApproval']['updatedAt'] = $brandTs;
                $co['brandUpdatedAt'] = $brandTs;
                break;

            case 'ENDORSE_BRAND_PROPOSAL':
                if (!$isCoord && (!$isStudentOfCompany || $effectiveRole !== 'CEO' || !empty($auth['isVip']))) {
                    rollbackQuietly($pdo);
                    http_response_code(403);
                    echo json_encode(['error' => 'CEO_ONLY', 'message' => 'Solo Dirección General (CEO) puede avalar esta propuesta.'], JSON_UNESCAPED_UNICODE);
                    exit;
                }
                if ((string)($co['brandApproval']['status'] ?? '') !== 'PENDIENTE_CEO') {
                    rollbackQuietly($pdo);
                    http_response_code(409);
                    echo json_encode(['error' => 'INVALID_STATE', 'message' => 'Esta propuesta de marca ya fue avalada o procesada.'], JSON_UNESCAPED_UNICODE);
                    exit;
                }
                $prevBrandTs = max((int)($co['brandUpdatedAt'] ?? 0), (int)($co['brandApproval']['updatedAt'] ?? 0));
                $brandTs = max($now, $prevBrandTs + 1);
                $co['brandApproval']['status'] = 'PENDIENTE';
                $co['brandApproval']['endorsedAt'] = $brandTs;
                $co['brandApproval']['updatedAt'] = $brandTs;
                $co['brandUpdatedAt'] = $brandTs;
                $expIdBrand = (string)($co['brandApproval']['expId'] ?? '');
                pushCompanyNotificationServer(
                    $co,
                    'MARKETING',
                    "El CEO ha avalado la propuesta de Slogan ({$expIdBrand}) y la ha elevado a Coordinación Docente.",
                    'success',
                    $now,
                    ['view' => 'brand', 'anchorId' => 'brand-slogan-section']
                );
                break;

            case 'RETURN_BRAND_PROPOSAL':
                if (!$isCoord && (!$isStudentOfCompany || $effectiveRole !== 'CEO' || !empty($auth['isVip']))) {
                    rollbackQuietly($pdo);
                    http_response_code(403);
                    echo json_encode(['error' => 'CEO_ONLY', 'message' => 'Solo Dirección General (CEO) puede devolver esta propuesta.'], JSON_UNESCAPED_UNICODE);
                    exit;
                }
                if ((string)($co['brandApproval']['status'] ?? '') !== 'PENDIENTE_CEO') {
                    rollbackQuietly($pdo);
                    http_response_code(409);
                    echo json_encode(['error' => 'INVALID_STATE', 'message' => 'Esta propuesta de marca no está pendiente de revisión del CEO.'], JSON_UNESCAPED_UNICODE);
                    exit;
                }
                $allowedBrandReturnReasons = [
                    'El slogan excede la longitud o impacto comercial recomendado',
                    'No representa fielmente la misión o identidad de la startup',
                    'El Modelo DOC_11 en Google Docs está incompleto o sin acceso «Fomento centros de enseñanza (Lector)»',
                    'Falta justificación lingüística y de posicionamiento de mercado',
                    'Marketing debe revisar la propuesta antes de elevarla al Claustro'
                ];
                $feedback = trim((string)($inner['feedback'] ?? ''));
                if ($feedback === '' || (!$isCoord && !in_array($feedback, $allowedBrandReturnReasons, true)) || mb_strlen($feedback, 'UTF-8') > 300) {
                    rollbackQuietly($pdo);
                    http_response_code(400);
                    echo json_encode(['error' => 'INVALID_REASON', 'message' => 'Debes seleccionar un motivo tipificado válido de devolución.'], JSON_UNESCAPED_UNICODE);
                    exit;
                }
                $returnDriveUrl = trim((string)($inner['returnDriveUrl'] ?? ''));
                if ($returnDriveUrl !== '' && !isValidDriveUrlServer($returnDriveUrl)) {
                    rollbackQuietly($pdo);
                    http_response_code(400);
                    echo json_encode(['error' => 'INVALID_DRIVE_URL', 'message' => 'El enlace de observaciones debe ser una URL válida de Google Drive / Docs.'], JSON_UNESCAPED_UNICODE);
                    exit;
                }
                $prevBrandTs = max((int)($co['brandUpdatedAt'] ?? 0), (int)($co['brandApproval']['updatedAt'] ?? 0));
                $brandTs = max($now, $prevBrandTs + 1);
                $co['brandApproval']['status'] = 'DEVUELTO_CEO';
                $co['brandApproval']['withdrawnByMkt'] = false;
                $co['brandApproval']['feedback'] = $feedback;
                $co['brandApproval']['returnDriveUrl'] = $returnDriveUrl;
                $co['brandApproval']['updatedAt'] = $brandTs;
                $co['brandUpdatedAt'] = $brandTs;
                pushCompanyNotificationServer(
                    $co,
                    'MARKETING',
                    "El CEO ha devuelto la propuesta de Slogan: \"{$feedback}\".",
                    'warning',
                    $now,
                    ['view' => 'brand', 'anchorId' => 'brand-slogan-section']
                );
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
                if (!$isStudentOfCompany || $isTeacher || $rawRole === '') {
                    rollbackQuietly($pdo);
                    http_response_code(403);
                    echo json_encode(['error' => 'FORBIDDEN_ROLE', 'message' => 'Rol no autorizado para votar.'], JSON_UNESCAPED_UNICODE);
                    exit;
                }
                $co['votingMotions'] = is_array($co['votingMotions'] ?? null) ? $co['votingMotions'] : [];
                $foundMotion = false;
                foreach ($co['votingMotions'] as &$m) {
                    if (is_array($m) && ($m['id'] ?? '') === $motionId) {
                        $foundMotion = true;
                        if (($m['status'] ?? 'ABIERTA') !== 'ABIERTA') {
                            rollbackQuietly($pdo);
                            http_response_code(409);
                            echo json_encode(['error' => 'MOTION_CLOSED', 'message' => 'Esta moción ya está cerrada.'], JSON_UNESCAPED_UNICODE);
                            exit;
                        }
                        if (!isset($m['votes']) || !is_array($m['votes'])) {
                            $m['votes'] = [];
                        }
                        $roleKey = $rawRole;
                        if (isset($m['votes'][$roleKey])) {
                            rollbackQuietly($pdo);
                            http_response_code(409);
                            echo json_encode(['error' => 'ALREADY_VOTED', 'message' => 'Tu rol ya ha emitido su voto en esta moción.'], JSON_UNESCAPED_UNICODE);
                            exit;
                        }
                        $m['votes'][$roleKey] = $voteValue;
                        $m['updatedAt'] = $now;
                        break;
                    }
                }
                unset($m);
                if (!$foundMotion) {
                    rollbackQuietly($pdo);
                    http_response_code(404);
                    echo json_encode(['error' => 'MOTION_NOT_FOUND', 'message' => 'Moción no encontrada.'], JSON_UNESCAPED_UNICODE);
                    exit;
                }
                break;

            case 'REQUEST_AUX_ROLE':
                if (!(($rawRole === 'CEO' && $effectiveRole === 'CEO') || $isCoord)) {
                    rollbackQuietly($pdo);
                    http_response_code(403);
                    echo json_encode(['error' => 'FORBIDDEN_ROLE', 'message' => 'Solo el CEO titular puede solicitar la activación del Socio Auxiliar.'], JSON_UNESCAPED_UNICODE);
                    exit;
                }
                if (!empty($co['auxRoleDept']) && !$isCoord) {
                    rollbackQuietly($pdo);
                    http_response_code(409);
                    echo json_encode(['error' => 'AUX_ALREADY_ACTIVE', 'message' => 'Ya existe un Socio Auxiliar asignado; Coordinación debe revocarlo primero.'], JSON_UNESCAPED_UNICODE);
                    exit;
                }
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

            case 'UPDATE_CART':
                if (!$isCoord && (!$isStudentOfCompany || $effectiveRole !== 'TECNICO' || !empty($auth['isVip']))) {
                    rollbackQuietly($pdo);
                    http_response_code(403);
                    echo json_encode(['error' => 'FORBIDDEN_ROLE', 'message' => 'Solo el Departamento Técnico (I+D) puede modificar el carrito.'], JSON_UNESCAPED_UNICODE);
                    exit;
                }
                $rawCartItems = is_array($inner['items'] ?? null) ? $inner['items'] : [];
                if (count($rawCartItems) > 100) {
                    rollbackQuietly($pdo);
                    http_response_code(400);
                    echo json_encode(['error' => 'TOO_MANY_ITEMS', 'message' => 'Demasiadas líneas en el carrito.'], JSON_UNESCAPED_UNICODE);
                    exit;
                }
                $newCart = [];
                if (count($rawCartItems) > 0) {
                    $stRowCart = $pdo->query("SELECT data FROM state WHERE id = 'current'")->fetch();
                    $stateCart = ($stRowCart && !empty($stRowCart['data'])) ? json_decode($stRowCart['data'], true) : [];
                    if (!is_array($stateCart)) $stateCart = [];
                    $brentInfoCart = getEffectiveBrentMultiplierServer($stateCart, $co, $cid);
                    $catByIdCart = [];
                    foreach (($stateCart['catalog'] ?? []) as $catIt) {
                        if (is_array($catIt) && isset($catIt['id'])) {
                            $catByIdCart[(string)$catIt['id']] = $catIt;
                        }
                    }
                    $qtyById = [];
                    foreach ($rawCartItems as $rIt) {
                        if (!is_array($rIt) || empty($rIt['id'])) continue;
                        $itId = (string)$rIt['id'];
                        $catDef = $catByIdCart[$itId] ?? null;
                        if (!$catDef) {
                            rollbackQuietly($pdo);
                            http_response_code(400);
                            echo json_encode(['error' => 'CATALOG_ITEM_NOT_FOUND', 'message' => 'Artículo no encontrado en catálogo oficial: ' . $itId], JSON_UNESCAPED_UNICODE);
                            exit;
                        }
                        if (!empty($catDef['exclusiveFor']) && (string)$catDef['exclusiveFor'] !== $cid) {
                            rollbackQuietly($pdo);
                            http_response_code(403);
                            echo json_encode(['error' => 'FORBIDDEN_EXCLUSIVE_ITEM', 'message' => 'Material exclusivo de otra startup: ' . $itId], JSON_UNESCAPED_UNICODE);
                            exit;
                        }
                        $rawQtyCart = $rIt['qty'] ?? 1;
                        if (!is_numeric($rawQtyCart) || (float)$rawQtyCart != (int)$rawQtyCart || (int)$rawQtyCart < 1 || (int)$rawQtyCart > 100) {
                            rollbackQuietly($pdo);
                            http_response_code(400);
                            echo json_encode(['error' => 'INVALID_ITEM_QTY', 'message' => 'La cantidad de cada artículo en el carrito debe ser un entero entre 1 y 100.'], JSON_UNESCAPED_UNICODE);
                            exit;
                        }
                        $qAdd = (int)$rawQtyCart;
                        $qtyById[$itId] = min(100, ($qtyById[$itId] ?? 0) + $qAdd);
                    }
                    foreach ($qtyById as $itId => $qtySum) {
                        $catDef = $catByIdCart[$itId];
                        $unitPrice = getEffectiveCatalogPriceServer($catDef, $brentInfoCart);
                        $itCopy = $catDef;
                        $itCopy['qty'] = $qtySum;
                        $itCopy['basePrice'] = (float)($catDef['price'] ?? $unitPrice);
                        $itCopy['price'] = $unitPrice;
                        $newCart[] = $itCopy;
                    }
                }
                $co['cart'] = $newCart;
                $co['cartUpdatedAt'] = max($now, (int)($co['cartUpdatedAt'] ?? 0) + 1);
                break;

            case 'UPDATE_BOM':
                if (!$isCoord && (!$isStudentOfCompany || $effectiveRole !== 'TECNICO' || !empty($auth['isVip']))) {
                    rollbackQuietly($pdo);
                    http_response_code(403);
                    echo json_encode(['error' => 'FORBIDDEN_ROLE', 'message' => 'Solo el Departamento Técnico (I+D) puede modificar el BOM.'], JSON_UNESCAPED_UNICODE);
                    exit;
                }
                $rawBom = is_array($inner['bom'] ?? null) ? $inner['bom'] : [];
                $cleanBom = [];
                $seenBom = [];
                foreach ($rawBom as $bk) {
                    $bStr = trim((string)$bk);
                    if ($bStr === '' || strlen($bStr) > 80 || isset($seenBom[$bStr])) continue;
                    $seenBom[$bStr] = true;
                    $cleanBom[] = $bStr;
                    if (count($cleanBom) >= 200) break;
                }
                $co['bom'] = $cleanBom;
                $co['bomUpdatedAt'] = max($now, (int)($co['bomUpdatedAt'] ?? 0) + 1);
                break;

            case 'MARK_MEDALS_SEEN':
                if (!$isCoord && (!$isStudentOfCompany || !empty($auth['isVip']))) {
                    rollbackQuietly($pdo);
                    http_response_code(403);
                    echo json_encode(['error' => 'FORBIDDEN_ROLE', 'message' => 'No autorizado para registrar medallas vistas.'], JSON_UNESCAPED_UNICODE);
                    exit;
                }
                $roleKeySeen = $isCoord
                    ? strtoupper(trim((string)($inner['role'] ?? '')))
                    : strtoupper(trim((string)($auth['role'] ?? '')));
                if ($roleKeySeen !== '' && preg_match('/^[A-Z0-9_]+$/', $roleKeySeen)) {
                    $rawSeenItems = is_array($inner['items'] ?? null) ? array_slice($inner['items'], 0, 60) : [];
                    $co['medalsSeenByRole'] = is_array($co['medalsSeenByRole'] ?? null) ? $co['medalsSeenByRole'] : [];
                    $co['medalsSeenByRole'][$roleKeySeen] = is_array($co['medalsSeenByRole'][$roleKeySeen] ?? null) ? $co['medalsSeenByRole'][$roleKeySeen] : [];
                    $markedMedalCodes = [];
                    foreach ($rawSeenItems as $sIt) {
                        $mCode = is_array($sIt) ? strtoupper(trim((string)($sIt['code'] ?? ''))) : strtoupper(trim((string)$sIt));
                        if (!preg_match('/^[A-Z0-9]+_\d+$/', $mCode)) continue;
                        $earnedCnt = max(1, (int)($co['achievements'][$mCode]['count'] ?? 1));
                        $reqCnt = is_array($sIt) ? (int)($sIt['count'] ?? $earnedCnt) : $earnedCnt;
                        $finalCnt = max((int)($co['medalsSeenByRole'][$roleKeySeen][$mCode] ?? 0), min($earnedCnt, max(1, $reqCnt)));
                        $co['medalsSeenByRole'][$roleKeySeen][$mCode] = $finalCnt;
                        $markedMedalCodes[$mCode] = true;
                    }
                    if (!empty($markedMedalCodes) && is_array($co['notifications'] ?? null)) {
                        foreach ($co['notifications'] as &$ntRef) {
                            if (!is_array($ntRef)) continue;
                            $ntIdStr = (string)($ntRef['id'] ?? '');
                            if (preg_match('/^NOTIF-MEDAL-([A-Z0-9]+_\d+)-/i', $ntIdStr, $mNotif)) {
                                $nCode = strtoupper($mNotif[1]);
                                if (isset($markedMedalCodes[$nCode])) {
                                    $ntRef['readBy'] = is_array($ntRef['readBy'] ?? null) ? $ntRef['readBy'] : [];
                                    $ntRef['readBy'][$roleKeySeen] = true;
                                    $ntRef['updatedAt'] = $now;
                                }
                            }
                        }
                        unset($ntRef);
                    }
                }
                break;

            case 'GENERIC_PATCH':
                if (!$isCoord && (!$isStudentOfCompany || $effectiveRole !== 'CEO' || isset($inner['cart']) || isset($inner['bom']))) {
                    rollbackQuietly($pdo);
                    http_response_code(403);
                    echo json_encode(['error' => 'COORD_ONLY', 'message' => 'Parche genérico restringido a Coordinación (usa acciones atómicas dedicadas).'], JSON_UNESCAPED_UNICODE);
                    exit;
                }
                $allowed = $isCoord ? ['cart', 'bom', 'executiveResolutions'] : ['executiveResolutions'];
                if (isset($inner['executiveResolutions'])) {
                    if (!$isCoord && $rawRole !== 'CEO') {
                        rollbackQuietly($pdo);
                        http_response_code(403);
                        echo json_encode(['error' => 'CEO_TITULAR_ONLY', 'message' => 'Solo el CEO titular puede registrar resoluciones ejecutivas.'], JSON_UNESCAPED_UNICODE);
                        exit;
                    }
                    if (!is_array($inner['executiveResolutions']) || count($inner['executiveResolutions']) > 50) {
                        rollbackQuietly($pdo);
                        http_response_code(400);
                        echo json_encode(['error' => 'INVALID_EXECUTIVE_RESOLUTIONS', 'message' => 'Formato inválido para resoluciones ejecutivas.'], JSON_UNESCAPED_UNICODE);
                        exit;
                    }
                    if (!$isCoord) {
                        $crisisById = [];
                        foreach ((is_array($co['crisisAlerts'] ?? null) ? $co['crisisAlerts'] : []) as $caRow) {
                            if (is_array($caRow) && !empty($caRow['id'])) {
                                $crisisById[(string)$caRow['id']] = $caRow;
                            }
                        }
                        $allowedResActions = [
                            'Comunicado oficial y plan de contingencia registrado en Google Drive',
                            'Protocolo de subsanación y cumplimiento normativo activado',
                            'Alegaciones formales remitidas a la Agencia Reguladora'
                        ];
                        $sanitizedRes = [];
                        foreach ($inner['executiveResolutions'] as $resRow) {
                            if (!is_array($resRow)) {
                                rollbackQuietly($pdo);
                                http_response_code(400);
                                echo json_encode(['error' => 'INVALID_EXECUTIVE_RESOLUTION_ITEM'], JSON_UNESCAPED_UNICODE);
                                exit;
                            }
                            $resId = trim((string)($resRow['id'] ?? ''));
                            $cId = trim((string)($resRow['crisisId'] ?? ''));
                            $resDrive = trim((string)($resRow['driveUrl'] ?? ''));
                            $resAction = trim((string)($resRow['action'] ?? ($resRow['decision'] ?? ($resRow['desc'] ?? ''))));
                            if (!isValidEntityIdServer($resId) || $cId === '' || !isset($crisisById[$cId]) || !isValidDriveUrlServer($resDrive) || !in_array($resAction, $allowedResActions, true)) {
                                rollbackQuietly($pdo);
                                http_response_code(400);
                                echo json_encode(['error' => 'INVALID_EXECUTIVE_RESOLUTION_DATA', 'message' => 'La resolución ejecutiva requiere crisis válida, motivo tipificado y Drive válido.'], JSON_UNESCAPED_UNICODE);
                                exit;
                            }
                            $sanitizedRes[] = [
                                'id' => $resId,
                                'crisisId' => $cId,
                                'crisisTitle' => (string)($crisisById[$cId]['title'] ?? ($crisisById[$cId]['reason'] ?? 'Resolución de Crisis')),
                                'action' => $resAction,
                                'driveUrl' => $resDrive,
                                'date' => date('d/m/Y'),
                                'timestamp' => $now
                            ];
                        }
                        $inner['executiveResolutions'] = $sanitizedRes;
                    }
                }
                foreach ($allowed as $k) {
                    if (isset($inner[$k])) {
                        $co[$k] = $inner[$k];
                        if ($k === 'cart') $co['cartUpdatedAt'] = max($now, (int)($co['cartUpdatedAt'] ?? 0) + 1);
                        if ($k === 'bom') $co['bomUpdatedAt'] = max($now, (int)($co['bomUpdatedAt'] ?? 0) + 1);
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
                    'requirements' => function_exists('getContractRequirementsTextServer')
                        ? getContractRequirementsTextServer((string)$cData['contractId'], (string)($cData['requirements'] ?? ''), $actionStateCtx['config'] ?? [])
                        : (string)($cData['requirements'] ?? ''),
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

            case 'SETTLE_CONTRACT':
                if (!$isCoord) {
                    rollbackQuietly($pdo);
                    http_response_code(403);
                    echo json_encode(['error' => 'COORD_ONLY', 'message' => 'Solo Coordinación puede liquidar manualmente los contratos comerciales.'], JSON_UNESCAPED_UNICODE);
                    exit;
                }
                $sPhase = strtoupper(trim((string)($inner['phase'] ?? '')));
                if (!in_array($sPhase, ['I', 'II', 'III', 'IV'], true)) {
                    rollbackQuietly($pdo);
                    http_response_code(400);
                    echo json_encode(['error' => 'INVALID_PHASE', 'message' => 'Fase de contrato no válida.'], JSON_UNESCAPED_UNICODE);
                    exit;
                }
                $co['contracts'] = is_array($co['contracts'] ?? null) ? $co['contracts'] : [];
                $cRecord = is_array($co['contracts'][$sPhase] ?? null) ? $co['contracts'][$sPhase] : null;
                if (!$cRecord || empty($cRecord['contractId'])) {
                    rollbackQuietly($pdo);
                    http_response_code(404);
                    echo json_encode(['error' => 'CONTRACT_NOT_FOUND', 'message' => "La empresa no cuenta con un contrato comercial suscrito en la Fase {$sPhase}."], JSON_UNESCAPED_UNICODE);
                    exit;
                }
                $isCompleted = !empty($inner['isCompleted']);
                $reasonNote = trim((string)($inner['reasonNote'] ?? ''));
                $catContractsSettle = getContractsCatalogServer();
                $offContract = $catContractsSettle[(string)$cRecord['contractId']] ?? $cRecord;
                $rewardVal = (float)($offContract['reward'] ?? $cRecord['reward'] ?? 0);
                $penaltyVal = (float)($offContract['penalty'] ?? $cRecord['penalty'] ?? 0);
                $deltaSettle = $isCompleted ? $rewardVal : -$penaltyVal;

                if (!empty($cRecord['settledAt']) && is_array($co['ledger'] ?? null)) {
                    $co['deletedLedgerTxIds'] = is_array($co['deletedLedgerTxIds'] ?? null) ? $co['deletedLedgerTxIds'] : [];
                    $prevTxId = (string)($cRecord['ledgerTxId'] ?? '');
                    $cTitle = (string)($cRecord['title'] ?? '');
                    $filteredL = [];
                    foreach ($co['ledger'] as $lTx) {
                        if (!is_array($lTx)) continue;
                        $lid = (string)($lTx['id'] ?? $lTx['tx_id'] ?? '');
                        $isMatch = $prevTxId !== ''
                            ? ($lid === $prevTxId)
                            : ((string)($lTx['dept'] ?? '') === 'CONTRATO_COMERCIAL' && $cTitle !== '' && strpos((string)($lTx['concept'] ?? ''), $cTitle) !== false);
                        if ($isMatch) {
                            if ($lid !== '' && !in_array($lid, $co['deletedLedgerTxIds'], true)) {
                                $co['deletedLedgerTxIds'][] = $lid;
                            }
                            continue;
                        }
                        $filteredL[] = $lTx;
                    }
                    if ($prevTxId !== '' && !in_array($prevTxId, $co['deletedLedgerTxIds'], true)) {
                        $co['deletedLedgerTxIds'][] = $prevTxId;
                    }
                    $co['ledger'] = $filteredL;
                }

                $cRecord['status'] = $isCompleted ? 'CUMPLIDO' : 'NO_CUMPLIDO';
                $cRecord['settledAt'] = $now;
                $cRecord['updatedAt'] = $now;
                $cRecord['settledDate'] = date('d/m/Y, H:i:s');
                $cRecord['settledBy'] = (string)($auth['role'] ?? 'DOCENTE');
                $cRecord['settlementNote'] = $reasonNote !== '' ? $reasonNote : ($isCompleted ? 'Validado con éxito por comité docente' : 'Incumplimiento de requisitos técnicos/financieros');

                $co['ledger'] = is_array($co['ledger'] ?? null) ? $co['ledger'] : [];
                $newTxIdSettle = 'TX-' . strtoupper(base_convert((string)$now, 10, 36)) . '-' . strtoupper(substr(md5(uniqid('', true)), 0, 5));
                $conceptSettle = $isCompleted
                    ? '[CONTRATO_COMERCIAL] Cumplimiento de misión: ' . ($cRecord['company'] ?? '') . ' — ' . ($cRecord['title'] ?? '')
                    : '[CONTRATO_COMERCIAL] Penalización por incumplimiento de misión: ' . ($cRecord['company'] ?? '') . ' — ' . ($cRecord['title'] ?? '');
                array_unshift($co['ledger'], [
                    'id' => $newTxIdSettle,
                    'tx_id' => $newTxIdSettle,
                    'date' => date('d/m/Y, H:i:s'),
                    'concept' => $conceptSettle,
                    'dept' => 'CONTRATO_COMERCIAL',
                    'delta' => $deltaSettle,
                    'timestamp' => $now,
                    'final' => 0
                ]);
                $cRecord['ledgerTxId'] = $newTxIdSettle;
                $co['contracts'][$sPhase] = $cRecord;
                $co['ledger'][0]['final'] = $calcBalance($co['ledger']);

                $co['notifications'] = is_array($co['notifications'] ?? null) ? $co['notifications'] : [];
                $msgSettle = $isCompleted
                    ? '🤝 Contrato de Fase ' . $sPhase . ' (' . ($cRecord['company'] ?? '') . ') LIQUIDADO con éxito (+' . number_format($rewardVal, 2, '.', '') . ' €v en el Ledger).'
                    : '⚠️ Contrato de Fase ' . $sPhase . ' (' . ($cRecord['company'] ?? '') . ') marcado como NO CUMPLIDO (penalización de -' . number_format($penaltyVal, 2, '.', '') . ' €v).';
                $nTypeSettle = $isCompleted ? 'success' : 'error';
                foreach ([['role' => 'CEO', 'view' => 'contracts'], ['role' => 'FINANZAS', 'view' => 'finance']] as $idxN => $ntInfo) {
                    array_unshift($co['notifications'], [
                        'id' => 'N-' . $now . '-SC-' . $idxN . '-' . mt_rand(10, 99),
                        'role' => $ntInfo['role'],
                        'message' => $msgSettle,
                        'type' => $nTypeSettle,
                        'date' => date('H:i'),
                        'timestamp' => $now,
                        'updatedAt' => $now,
                        'read' => false,
                        'target' => ['view' => $ntInfo['view']]
                    ]);
                }
                $co['notifications'] = array_slice($co['notifications'], 0, 150);
                break;

            case 'ASSIGN_SPONSOR':
                if (!$isCoord) {
                    rollbackQuietly($pdo);
                    http_response_code(403);
                    echo json_encode(['error' => 'COORDINATOR_ONLY', 'message' => 'Solo Coordinación puede asignar o retirar patrocinios.'], JSON_UNESCAPED_UNICODE);
                    exit;
                }
                $co['deletedLedgerTxIds'] = is_array($co['deletedLedgerTxIds'] ?? null) ? $co['deletedLedgerTxIds'] : [];
                $co['ledger'] = is_array($co['ledger'] ?? null) ? $co['ledger'] : [];
                $filteredSpLedger = [];
                foreach ($co['ledger'] as $spTx) {
                    if (!is_array($spTx)) continue;
                    $spConcept = (string)($spTx['concept'] ?? '');
                    if (strpos($spConcept, '[PATROCINIO') === 0) {
                        $oldSpId = (string)($spTx['id'] ?? $spTx['tx_id'] ?? '');
                        if ($oldSpId !== '' && !in_array($oldSpId, $co['deletedLedgerTxIds'], true)) {
                            $co['deletedLedgerTxIds'][] = $oldSpId;
                        }
                        continue;
                    }
                    $filteredSpLedger[] = $spTx;
                }
                $co['ledger'] = $filteredSpLedger;
                $co['notifications'] = is_array($co['notifications'] ?? null) ? $co['notifications'] : [];

                if (!empty($inner['remove'])) {
                    $co['sponsorAwarded'] = null;
                    $co['sponsorData'] = null;
                    $co['sponsorUpdatedAt'] = $now;
                    array_unshift($co['notifications'], [
                        'id' => 'N-' . $now . '-SPREM-' . mt_rand(10, 99),
                        'role' => 'CEO',
                        'message' => '⚖️ Coordinación ha retirado el patrocinio asignado y ajustado el Libro Mayor.',
                        'type' => 'warning',
                        'date' => date('H:i'),
                        'timestamp' => $now,
                        'updatedAt' => $now,
                        'read' => false,
                        'target' => ['view' => 'contracts']
                    ]);
                    $co['notifications'] = array_slice($co['notifications'], 0, 150);
                    break;
                }

                $spTier = strtoupper(trim((string)($inner['tier'] ?? '')));
                if (!in_array($spTier, ['ORO', 'PLATA', 'BRONCE', 'COBRE', 'COLABORADOR'], true)) {
                    rollbackQuietly($pdo);
                    http_response_code(400);
                    echo json_encode(['error' => 'INVALID_SPONSOR_TIER', 'message' => 'Nivel de patrocinio no válido.'], JSON_UNESCAPED_UNICODE);
                    exit;
                }
                $spAmount = is_numeric($inner['amount'] ?? null) ? round((float)$inner['amount'], 2) : -1.0;
                if ($spAmount < 0 || $spAmount > 1000000) {
                    rollbackQuietly($pdo);
                    http_response_code(400);
                    echo json_encode(['error' => 'INVALID_SPONSOR_AMOUNT', 'message' => 'Importe de patrocinio fuera de rango (0 - 1.000.000 €v).'], JSON_UNESCAPED_UNICODE);
                    exit;
                }
                $spName = trim((string)($inner['name'] ?? ''));
                if ($spName === '') $spName = 'Inversor Institucional';
                $spLogo = (array_key_exists('logo', $inner) && $inner['logo'] !== null)
                    ? $inner['logo']
                    : ($co['sponsorData']['logo'] ?? null);

                $co['sponsorAwarded'] = $spTier;
                $co['sponsorUpdatedAt'] = $now;
                $co['sponsorData'] = [
                    'name' => $spName,
                    'tier' => $spTier,
                    'amount' => $spAmount,
                    'date' => $now,
                    'updatedAt' => $now,
                    'logo' => $spLogo
                ];

                if ($spAmount > 0) {
                    $spTxId = 'TX-' . strtoupper(base_convert((string)$now, 10, 36)) . '-' . strtoupper(substr(md5(uniqid('', true)), 0, 5));
                    array_unshift($co['ledger'], [
                        'id' => $spTxId,
                        'tx_id' => $spTxId,
                        'date' => date('d/m/Y, H:i:s'),
                        'concept' => "[PATROCINIO {$spTier}] Inyección de capital por {$spName}",
                        'dept' => 'DIRECCIÓN_AEE',
                        'delta' => $spAmount,
                        'timestamp' => $now,
                        'final' => 0
                    ]);
                    $co['ledger'][0]['final'] = $calcBalance($co['ledger']);
                }

                array_unshift($co['notifications'], [
                    'id' => 'N-' . $now . '-SP-' . mt_rand(10, 99),
                    'role' => 'CEO',
                    'message' => "¡Habéis obtenido el Patrocinio {$spTier} de {$spName} (+{$spAmount} €v)!",
                    'type' => 'success',
                    'date' => date('H:i'),
                    'timestamp' => $now,
                    'updatedAt' => $now,
                    'read' => false,
                    'target' => ['view' => 'contracts']
                ]);
                $co['notifications'] = array_slice($co['notifications'], 0, 150);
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

                foreach ($mergedBreakdowns as $bCrit => $bVal) {
                    if (!array_key_exists($bCrit, $cleanScores) || !is_array($bVal)) {
                        unset($mergedBreakdowns[$bCrit]);
                        continue;
                    }
                    if (!array_key_exists($bCrit, $incBreakdowns) && isset($bVal['totalScore']) && is_numeric($bVal['totalScore'])) {
                        if (abs((float)$bVal['totalScore'] - (float)$cleanScores[$bCrit]) > 0.005) {
                            unset($mergedBreakdowns[$bCrit]);
                        }
                    }
                }

                if (isset($co['sanctions']) && is_array($co['sanctions'])) {
                    $penByCrit = [];
                    foreach ($co['sanctions'] as &$sRef) {
                        if (!is_array($sRef) || !empty($sRef['revoked'])) continue;
                        if (strtoupper(trim((string)($sRef['subject'] ?? ''))) !== $subj) continue;
                        $sPen = (float)($sRef['gradePenalty'] ?? 0);
                        if ($sPen >= 0) continue;
                        $sCritId = trim((string)($sRef['critId'] ?? ''));
                        if ($sCritId === '' || !array_key_exists($sCritId, $cleanScores)) continue;
                        $isRecomputedRubric = isset($incBreakdowns[$sCritId]) && is_array($incBreakdowns[$sCritId]) && empty($incBreakdowns[$sCritId]['penaltyPts']) && !isset($incBreakdowns[$sCritId]['prePenaltyScore']);
                        if (empty($sRef['gradePenaltyApplied'])) {
                            $penByCrit[$sCritId] = ($penByCrit[$sCritId] ?? 0.0) + $sPen;
                            $sRef['gradePenaltyApplied'] = true;
                            $sRef['updatedAt'] = $monoGradeTs;
                        } elseif ($isRecomputedRubric) {
                            $penByCrit[$sCritId] = ($penByCrit[$sCritId] ?? 0.0) + $sPen;
                        }
                    }
                    unset($sRef);
                    foreach ($penByCrit as $pCritId => $pTotal) {
                        $prePen = (float)$cleanScores[$pCritId];
                        $postPen = round(max(0.0, min(10.0, $prePen + $pTotal)), 2);
                        $cleanScores[$pCritId] = $postPen;
                        if (isset($mergedBreakdowns[$pCritId]) && is_array($mergedBreakdowns[$pCritId])) {
                            $mergedBreakdowns[$pCritId]['prePenaltyScore'] = $prePen;
                            $mergedBreakdowns[$pCritId]['penaltyPts'] = round($pTotal, 2);
                            $mergedBreakdowns[$pCritId]['totalScore'] = $postPen;
                        }
                    }
                }

                $co['grades'][$subj] = [
                    'scores' => $cleanScores,
                    'feedback' => trim((string)($gIn['feedback'] ?? '')),
                    'final' => null,
                    'updatedAt' => $monoGradeTs,
                    'gradedBy' => (string)((isset($gIn['gradedBy']) && trim((string)$gIn['gradedBy']) !== '') ? $gIn['gradedBy'] : ($actorRole !== '' ? $actorRole : 'DOCENTE')),
                ];
                if (!empty($mergedBreakdowns)) {
                    $co['grades'][$subj]['rubricBreakdowns'] = $mergedBreakdowns;
                }
                recalculateSubjectFinalGradeServer($co, $subj);

                $docToCritServer = [
                    'FYQ' => ['preliminaryReport' => 'c1', 'hoja_taller_fyq' => 'c_ws', 'technicalReport' => 'c2', 'flightDiary_f2' => 'c4', 'flightDiary_f3' => 'c5'],
                    'ECO' => ['budgetInitial' => 'c2', 'budgetPostProto' => 'c4', 'balanceSheet' => 'c3', 'incomeStatement' => 'c5'],
                    'LYE' => ['brandIdentity_dec' => 'c1', 'brandIdentity_apr' => 'c2', 'businessModelDoc' => 'c3', 'businessModelCanvas' => 'c4', 'decisionDiary_dec' => 'c5', 'decisionDiary_apr' => 'c6'],
                    'LEN' => ['investorDossier' => 'c2', 'lenPressRelease' => 'c3', 'lenAd' => 'c4', 'lenReportage' => 'c5', 'lenNews' => 'c6'],
                    'MAT' => ['goniometerEvidence' => 'c1', 'mathReportDist' => 'c2', 'mathReportTwoPoints' => 'c3', 'mathReportFinal' => 'c4']
                ];
                $subjDocCritMap = $docToCritServer[$subj] ?? [];
                $maxClearedMs = 0;
                $ownerMapGrd = getDeliverableOwnerMapServer();
                if (!empty($inner['clearDocKeys']) && is_array($inner['clearDocKeys']) && isset($co['deliverables']) && is_array($co['deliverables'])) {
                    foreach ($inner['clearDocKeys'] as $dk) {
                        $dkStr = (string)$dk;
                        $dkSubj = strtoupper((string)($ownerMapGrd[$dkStr]['subject'] ?? ''));
                        if ($dkSubj !== $subj) continue;
                        $mappedCrit = $subjDocCritMap[$dkStr] ?? null;
                        if ($mappedCrit !== null && !array_key_exists($mappedCrit, $cleanScores)) continue;
                        if (isset($co['deliverables'][$dkStr]) && is_array($co['deliverables'][$dkStr])) {
                            unset($co['deliverables'][$dkStr]['resubmittedAfterTeacherReturn']);
                            unset($co['deliverables'][$dkStr]['wasTeacherReturned']);
                            $prevDkMs = parseMsTimestamp($co['deliverables'][$dkStr]['updatedAt'] ?? 0);
                            $clearMs = max($now, $prevDkMs + 1);
                            $co['deliverables'][$dkStr]['updatedAt'] = isoMsNow($clearMs);
                            if ($clearMs > $maxClearedMs) $maxClearedMs = $clearMs;
                        }
                    }
                }
                if ($subj === 'LEN' && isset($co['pressReleases']) && is_array($co['pressReleases'])) {
                    $lenPhaseToCrit = ['I' => 'c3', 'II' => 'c4', 'III' => 'c5', 'IV' => 'c6'];
                    $clearPrPhases = is_array($inner['clearPressReleasePhases'] ?? null) ? array_map('strval', $inner['clearPressReleasePhases']) : [];
                    foreach ($clearPrPhases as $prPh) {
                        $prCrit = $lenPhaseToCrit[$prPh] ?? null;
                        if ($prCrit === null || !array_key_exists($prCrit, $cleanScores)) continue;
                        if ($prPh !== '' && isset($co['pressReleases'][$prPh]) && is_array($co['pressReleases'][$prPh])) {
                            $co['pressReleases'][$prPh]['resubmittedAfterTeacherReturn'] = false;
                            $co['pressReleases'][$prPh]['wasTeacherReturned'] = false;
                            $prevPrMs = (int)($co['pressReleases'][$prPh]['updatedAt'] ?? 0);
                            $clrPrMs = max($now, $prevPrMs + 1);
                            $co['pressReleases'][$prPh]['updatedAt'] = $clrPrMs;
                            if ($clrPrMs > $maxClearedMs) $maxClearedMs = $clrPrMs;
                        }
                    }
                }
                if ($maxClearedMs >= $monoGradeTs) {
                    $monoGradeTs = $maxClearedMs + 1;
                    $co['grades'][$subj]['updatedAt'] = $monoGradeTs;
                }
                syncCompanyLenDeliverablesServer($co, (string)$cid);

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
                $actorVf = strtoupper(trim((string)($auth['role'] ?? '')));
                if (!$isCoord && !in_array($actorVf, ['FYQ', 'MAT'], true)) {
                    rollbackQuietly($pdo);
                    http_response_code(403);
                    echo json_encode(['error' => 'SUBJECT_FORBIDDEN', 'message' => 'Solo FyQ, Matemáticas o Coordinación pueden verificar vuelos oficiales.'], JSON_UNESCAPED_UNICODE);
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

                $wasAlreadyVerified = !empty($ftTarget['verified']);
                $hMm = (float)($ftTarget['heightMm'] ?? ((float)($ftTarget['heightM'] ?? 0) * 1000.0));
                $hasExplicitHVer = (isset($inner['heightVerifiedMm']) && is_numeric($inner['heightVerifiedMm']) && (float)$inner['heightVerifiedMm'] > 0);
                if ($hasExplicitHVer) {
                    $hVer = (float)$inner['heightVerifiedMm'];
                } elseif ($wasAlreadyVerified && !empty($ftTarget['heightVerifiedMm']) && (float)$ftTarget['heightVerifiedMm'] > 0) {
                    $hVer = (float)$ftTarget['heightVerifiedMm'];
                } else {
                    $hVer = $hMm;
                }
                $costDeclared = (float)($ftTarget['costEurV'] ?? 0);
                $bomCostSrv = calculateBomCostServer($co);
                if ($verifyFlag && !$wasAlreadyVerified && $bomCostSrv <= 0) {
                    rollbackQuietly($pdo);
                    http_response_code(400);
                    echo json_encode(['error' => 'BOM_REQUIRED_FOR_VERIFICATION', 'message' => 'La startup debe tener su BOM montado (> 0 €v) en Taller antes de verificar el vuelo.'], JSON_UNESCAPED_UNICODE);
                    exit;
                }
                if ($wasAlreadyVerified && $verifyFlag && !empty($ftTarget['costVerifiedEurV']) && (float)$ftTarget['costVerifiedEurV'] > 0) {
                    $costVerified = (float)$ftTarget['costVerifiedEurV'];
                    $bomAtVerify = isset($ftTarget['bomCostAtVerifyEurV']) ? (float)$ftTarget['bomCostAtVerifyEurV'] : $bomCostSrv;
                } else {
                    $costVerified = max($costDeclared, $bomCostSrv);
                    $bomAtVerify = $bomCostSrv;
                }
                $effV = $verifyFlag
                    ? (($costVerified > 0) ? round($hVer / $costVerified, 4) : (float)($ftTarget['efficiency'] ?? 0))
                    : (($costDeclared > 0) ? round($hMm / $costDeclared, 4) : 0.0);
                $naG = (float)($ftTarget['naHCO3'] ?? 0);
                $vinMl = (float)($ftTarget['vinegar'] ?? 0);
                $concPct = (float)($ftTarget['acidConcPct'] ?? 0);
                $stoichDev = ($naG > 0 && $vinMl > 0 && $concPct > 0) ? calcStoichDevPctServer($naG, $vinMl, $concPct) : ($ftTarget['stoichDevPct'] ?? null);
                $h1 = (float)($ftTarget['trigH1Mm'] ?? 0);
                $h2 = (float)($ftTarget['trigH2Mm'] ?? 0);
                $trigDev = ($h1 > 0 && $h2 > 0) ? calcTrigDevPctServer($h1, $h2) : ($ftTarget['trigDevPct'] ?? null);

                $co['flightTests'][$ftIdx]['verified'] = $verifyFlag;
                $co['flightTests'][$ftIdx]['verifiedAt'] = $verifyFlag ? ($wasAlreadyVerified && !empty($ftTarget['verifiedAt']) ? $ftTarget['verifiedAt'] : getMadridDateTime()->format('c')) : null;
                $co['flightTests'][$ftIdx]['verifiedBy'] = $verifyFlag ? ($wasAlreadyVerified && !empty($ftTarget['verifiedBy']) ? $ftTarget['verifiedBy'] : (string)($auth['role'] ?? 'DOCENTE')) : null;
                $co['flightTests'][$ftIdx]['heightVerifiedMm'] = $verifyFlag ? $hVer : null;
                $co['flightTests'][$ftIdx]['costVerifiedEurV'] = $verifyFlag ? $costVerified : null;
                $co['flightTests'][$ftIdx]['bomCostAtVerifyEurV'] = $verifyFlag ? $bomAtVerify : null;
                $co['flightTests'][$ftIdx]['efficiency'] = $effV;
                if ($stoichDev !== null) $co['flightTests'][$ftIdx]['stoichDevPct'] = $stoichDev;
                if ($trigDev !== null) $co['flightTests'][$ftIdx]['trigDevPct'] = $trigDev;
                if (!$verifyFlag) {
                    if (array_key_exists('trigValidated', $inner) && $inner['trigValidated'] !== null) {
                        $co['flightTests'][$ftIdx]['trigValidated'] = (!empty($inner['trigValidated']) && $h1 > 0 && $h2 > 0);
                    } else {
                        $co['flightTests'][$ftIdx]['trigValidated'] = false;
                    }
                } elseif (array_key_exists('trigValidated', $inner) && $inner['trigValidated'] !== null) {
                    $co['flightTests'][$ftIdx]['trigValidated'] = (!empty($inner['trigValidated']) && $h1 > 0 && $h2 > 0);
                }
                $co['flightTests'][$ftIdx]['updatedAt'] = $now;
                break;

            case 'GRADE_MKT_ACTION':
                $actorUpper = strtoupper(trim((string)($auth['role'] ?? '')));
                $canGradeMkt = $isCoord || in_array($actorUpper, ['LEN', 'LYE'], true);
                if (!$canGradeMkt) {
                    rollbackQuietly($pdo);
                    http_response_code(403);
                    echo json_encode(['error' => 'FORBIDDEN_ROLE', 'message' => 'Solo Coordinación, Lengua o LYE pueden valorar acciones de Marketing.'], JSON_UNESCAPED_UNICODE);
                    exit;
                }
                $campIdM = trim((string)($inner['campId'] ?? ''));
                $actIdM = trim((string)($inner['actId'] ?? ''));
                $approveM = $canGradeMkt && !empty($inner['approve']);
                $hasExplicitScore = isset($inner['score']) && is_numeric($inner['score']);
                $rawScore = $hasExplicitScore ? (int)$inner['score'] : 6;
                if (!in_array($rawScore, [4, 6, 8, 10], true)) {
                    $rawScore = 6;
                }
                $co['marketingCampaigns'] = is_array($co['marketingCampaigns'] ?? null) ? $co['marketingCampaigns'] : [];
                $foundMkt = false;
                $actTitle = 'Acción publicitaria';
                $campName = 'Campaña MKT';
                foreach ($co['marketingCampaigns'] as &$mcRef) {
                    if (!is_array($mcRef)) continue;
                    if ((string)($mcRef['id'] ?? '') !== $campIdM) continue;
                    $campName = (string)($mcRef['packageName'] ?? $mcRef['title'] ?? 'Campaña MKT');
                    if (!is_array($mcRef['executedActions'] ?? null)) continue;
                    foreach ($mcRef['executedActions'] as &$actRef) {
                        if (!is_array($actRef)) continue;
                        if ((string)($actRef['id'] ?? '') !== $actIdM) continue;
                        $foundMkt = true;
                        $curActSt = strtoupper(trim((string)($actRef['status'] ?? 'VALIDADO_CEO')));
                        if (!in_array($curActSt, ['VALIDADO_CEO', 'APROBADO_DOCENTE'], true)) {
                            unset($actRef, $mcRef);
                            rollbackQuietly($pdo);
                            http_response_code(409);
                            echo json_encode(['error' => 'MKT_ACTION_NOT_VALIDATED_BY_CEO', 'message' => 'La acción publicitaria debe ser validada antes por el CEO.'], JSON_UNESCAPED_UNICODE);
                            exit;
                        }
                        $actTitle = (string)($actRef['title'] ?? 'Acción publicitaria');
                        if ($approveM && ($actRef['status'] ?? '') !== 'APROBADO_DOCENTE') {
                            $actRef['status'] = 'APROBADO_DOCENTE';
                            $actRef['approvedByCoordAt'] = $now;
                            $actRef['approvedByRole'] = $actorUpper ?: 'DOCENTE';
                        }
                        $existingMktScore = isset($actRef['teacherScore']) && is_numeric($actRef['teacherScore']) ? (int)$actRef['teacherScore'] : null;
                        $finalMktScore = ($approveM && !$hasExplicitScore && $existingMktScore !== null && in_array($existingMktScore, [4, 6, 8, 10], true))
                            ? $existingMktScore
                            : $rawScore;
                        $actRef['teacherScore'] = $finalMktScore;
                        $rawScore = $finalMktScore;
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
                $allowedAiTools = [
                    'Google Gemini',
                    'OpenAI ChatGPT',
                    'Anthropic Claude',
                    'Microsoft Copilot',
                    'Perplexity AI',
                    'DeepSeek',
                    'Otro autorizado por Coordinación'
                ];
                $toolAi = trim((string)($inner['tool'] ?? ''));
                $urlAi = trim((string)($inner['bitacoraUrl'] ?? $inner['url'] ?? ''));
                if ($toolAi === '' || (!$isCoord && !in_array($toolAi, $allowedAiTools, true)) || $urlAi === '' || !isValidDriveUrlServer($urlAi)) {
                    rollbackQuietly($pdo);
                    http_response_code(400);
                    echo json_encode(['error' => 'INVALID_AI_PROMPT_DATA', 'message' => 'Se requiere herramienta IA autorizada y un enlace válido de Google Drive (sin /copy).'], JSON_UNESCAPED_UNICODE);
                    exit;
                }
                $normAiUrl = normalizeDriveUrlServer($urlAi);
                $co['aiPrompts'] = is_array($co['aiPrompts'] ?? null) ? $co['aiPrompts'] : [];
                $isDupAi = false;
                $isLockedTeacherAi = false;
                $hasSubsanableAiMatch = false;
                foreach ($co['aiPrompts'] as &$exPrompt) {
                    if (!is_array($exPrompt)) continue;
                    $exNorm = normalizeDriveUrlServer((string)($exPrompt['bitacoraUrl'] ?? ''));
                    if ($exNorm !== '' && $exNorm === $normAiUrl) {
                        $exSt = strtoupper(trim((string)($exPrompt['status'] ?? 'APROBADO')));
                        if (in_array($exSt, ['RECHAZADO', 'ARCHIVADO_SUBSANADO'], true)) {
                            $hasSubsanableAiMatch = true;
                            if ($exSt === 'RECHAZADO') {
                                $exPrompt['status'] = 'ARCHIVADO_SUBSANADO';
                                $exPrompt['updatedAt'] = $now;
                            }
                        } else {
                            $isDupAi = true;
                            if ($exSt === 'ANULADO_DOCENTE') {
                                $isLockedTeacherAi = true;
                            }
                            break;
                        }
                    }
                }
                unset($exPrompt);
                if (!$isDupAi && !$hasSubsanableAiMatch) {
                    $chkAi = $pdo->prepare("SELECT 1 FROM bitacora_ia_urls WHERE company_id = :cid AND normalized_url = :u LIMIT 1");
                    $chkAi->execute([':cid' => $cid, ':u' => $normAiUrl]);
                    if ($chkAi->fetchColumn()) {
                        $isDupAi = true;
                    }
                    $chkAi->closeCursor();
                }
                if ($isDupAi) {
                    rollbackQuietly($pdo);
                    http_response_code(409);
                    echo json_encode([
                        'error' => $isLockedTeacherAi ? 'PROMPT_LOCKED_BY_TEACHER' : 'DUPLICATE_DRIVE_URL',
                        'message' => $isLockedTeacherAi
                            ? 'Este enlace fue anulado por el profesorado y no puede volver a registrarse.'
                            : 'Este enlace de Google Drive ya fue registrado anteriormente por tu empresa en la Bitácora IA.'
                    ], JSON_UNESCAPED_UNICODE);
                    exit;
                }
                $promptId = 'AI-' . $now;
                $aiPhase = strtoupper(trim((string)($inner['phase'] ?? 'II')));
                if (!in_array($aiPhase, ['I', 'II', 'III', 'IV', 'V'], true)) $aiPhase = 'II';
                $insAi = $pdo->prepare("INSERT INTO bitacora_ia_urls (company_id, normalized_url, prompt_id, created_at) VALUES (:cid, :u, :pid, :ts) ON CONFLICT(company_id, normalized_url) DO UPDATE SET prompt_id = excluded.prompt_id, created_at = excluded.created_at");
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
                $actorAi = strtoupper(trim((string)($auth['role'] ?? '')));
                if (!$isCoord && $actorAi !== 'LYE') {
                    rollbackQuietly($pdo);
                    http_response_code(403);
                    echo json_encode(['error' => 'SUBJECT_FORBIDDEN', 'message' => 'Solo LYE o Coordinación pueden anular registros de Bitácora IA.'], JSON_UNESCAPED_UNICODE);
                    exit;
                }
                $pId = trim((string)($inner['promptId'] ?? $inner['id'] ?? ''));
                $invReason = mb_substr(trim((string)($inner['reason'] ?? '')), 0, 200);
                if ($invReason === '') $invReason = 'Anulada por el profesorado tras auditoría.';
                $co['aiPrompts'] = is_array($co['aiPrompts'] ?? null) ? $co['aiPrompts'] : [];
                $foundPrompt = false;
                foreach ($co['aiPrompts'] as &$pRef) {
                    if (is_array($pRef) && (string)($pRef['id'] ?? '') === $pId) {
                        $pRef['status'] = 'ANULADO_DOCENTE';
                        $pRef['invalidatedBy'] = (string)($auth['role'] ?? 'DOCENTE');
                        $pRef['invalidatedReason'] = $invReason;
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
                $aiNotifMsg = "🚫 Ficha de Bitácora IA anulada por el profesorado (" . $invReason . "). No computa en contratos ni medallas.";
                pushCompanyNotificationServer($co, 'OPERACIONES_IA', $aiNotifMsg, 'warning', $now, ['view' => 'ailog']);
                pushCompanyNotificationServer($co, 'CEO', $aiNotifMsg, 'warning', $now, ['view' => 'ailog']);
                break;

            case 'ISSUE_SANCTION':
                if (!$isTeacherAdmin) {
                    rollbackQuietly($pdo);
                    http_response_code(403);
                    echo json_encode(['error' => 'TEACHER_ONLY', 'message' => 'Solo el profesorado puede emitir sanciones.'], JSON_UNESCAPED_UNICODE);
                    exit;
                }
                $actorRole = strtoupper(trim((string)($auth['role'] ?? '')));
                $amount = (float)($inner['amount'] ?? 0);
                if (!in_array($amount, [-10.0, -100.0, -200.0], true)) {
                    rollbackQuietly($pdo);
                    http_response_code(400);
                    echo json_encode(['error' => 'INVALID_SANCTION_AMOUNT', 'message' => 'Cuantía de sanción no permitida.'], JSON_UNESCAPED_UNICODE);
                    exit;
                }
                $article = trim((string)($inner['article'] ?? ''));
                $reason = trim((string)($inner['reason'] ?? ''));
                if ($article === '' || $reason === '') {
                    rollbackQuietly($pdo);
                    http_response_code(400);
                    echo json_encode(['error' => 'MISSING_SANCTION_FIELDS', 'message' => 'El artículo y el dictamen del inspector son obligatorios.'], JSON_UNESCAPED_UNICODE);
                    exit;
                }
                $rawPenalty = (float)($inner['gradePenalty'] ?? 0);
                $gradePenalty = in_array($rawPenalty, [-0.25, -0.5, -1.0], true) ? $rawPenalty : 0.0;
                $sSubj = strtoupper(trim((string)($inner['subject'] ?? '')));
                $sCritId = trim((string)($inner['critId'] ?? ''));
                $sCritName = trim((string)($inner['critName'] ?? ''));

                if ($gradePenalty < 0.0 && $sSubj !== '') {
                    if (!in_array($sSubj, ['FYQ', 'LYE', 'LEN', 'ECO', 'MAT', 'ING'], true)) {
                        rollbackQuietly($pdo);
                        http_response_code(400);
                        echo json_encode(['error' => 'INVALID_SUBJECT', 'message' => 'Asignatura no válida para penalización académica.'], JSON_UNESCAPED_UNICODE);
                        exit;
                    }
                    if (!$isCoord && $actorRole !== 'DOCENTE' && $actorRole !== $sSubj) {
                        rollbackQuietly($pdo);
                        http_response_code(403);
                        echo json_encode(['error' => 'SUBJECT_FORBIDDEN', 'message' => 'No tienes permisos para penalizar la nota de esta asignatura.'], JSON_UNESCAPED_UNICODE);
                        exit;
                    }
                }

                $regAgencies = [
                    'FYQ' => 'Agencia Estatal de Seguridad Aérea (AESA)',
                    'ECO' => 'Ministerio de Hacienda',
                    'LYE' => 'Comisión Nacional de los Mercados y la Competencia (CNMC)',
                    'LEN' => 'Ministerio de Justicia',
                    'ING' => 'Asuntos Internos',
                    'MAT' => 'Agencia Espacial Española (AEE)',
                    'COORD_MARIO' => 'Tribunal Supremo de la AEE',
                    'COORD_ALEX' => 'Tribunal Supremo de la AEE'
                ];
                $agency = $regAgencies[$actorRole] ?? 'Agencia Reguladora Central';

                $co['sanctions'] = is_array($co['sanctions'] ?? null) ? $co['sanctions'] : [];
                $co['crisisAlerts'] = is_array($co['crisisAlerts'] ?? null) ? $co['crisisAlerts'] : [];
                $sancId = 'SANC-' . $now;
                $txId = 'TX-' . $sancId;

                array_unshift($co['ledger'], [
                    'id' => $txId,
                    'tx_id' => $txId,
                    'date' => date('d/m/Y, H:i:s'),
                    'concept' => "[MULTA] {$agency} - {$article}",
                    'dept' => 'DOCENTE_AEE',
                    'delta' => $amount,
                    'timestamp' => $now,
                    'updatedAt' => $now,
                    'final' => 0
                ]);
                $co['ledger'][0]['final'] = $calcBalance($co['ledger']);

                $sanctionObj = [
                    'id' => $sancId,
                    'date' => date('d/m/Y, H:i:s'),
                    'timestamp' => $now,
                    'createdAt' => $now,
                    'agency' => $agency,
                    'issuedBy' => ($actorRole !== '' ? $actorRole : 'DOCENTE'),
                    'article' => $article,
                    'reason' => $reason,
                    'amount' => $amount,
                    'gradePenalty' => $gradePenalty,
                    'subject' => ($sSubj !== '' ? $sSubj : null),
                    'critId' => ($sCritId !== '' ? $sCritId : null),
                    'critName' => ($sCritName !== '' ? $sCritName : null),
                    'gradePenaltyApplied' => false,
                    'revoked' => false,
                    'withdrawalRequest' => null,
                    'ledgerTxId' => $txId,
                    'updatedAt' => $now
                ];

                if ($gradePenalty < 0.0 && $sSubj !== '' && $sCritId !== '') {
                    $prevCritVal = $co['grades'][$sSubj]['scores'][$sCritId] ?? null;
                    if ($prevCritVal !== null && $prevCritVal !== '' && is_numeric($prevCritVal)) {
                        $nextCritVal = max(0.0, round((float)$prevCritVal + $gradePenalty, 2));
                        $co['grades'][$sSubj]['scores'][$sCritId] = $nextCritVal;
                        if (isset($co['grades'][$sSubj]['rubricBreakdowns'][$sCritId]) && is_array($co['grades'][$sSubj]['rubricBreakdowns'][$sCritId])) {
                            $bdRef = &$co['grades'][$sSubj]['rubricBreakdowns'][$sCritId];
                            if (!isset($bdRef['prePenaltyScore'])) {
                                $bdRef['prePenaltyScore'] = round((float)$prevCritVal, 2);
                            }
                            $bdRef['penaltyPts'] = round(((float)($bdRef['penaltyPts'] ?? 0.0)) + $gradePenalty, 2);
                            $bdRef['totalScore'] = $nextCritVal;
                            unset($bdRef);
                        }
                        recalculateSubjectFinalGradeServer($co, $sSubj);
                        $prevSubjTs = (int)($co['grades'][$sSubj]['updatedAt'] ?? 0);
                        $co['grades'][$sSubj]['updatedAt'] = max($now, $prevSubjTs + 1);
                        $sanctionObj['gradePenaltyApplied'] = true;
                    }
                }

                array_unshift($co['sanctions'], $sanctionObj);
                $penNotif = $gradePenalty < 0.0
                    ? (' y ' . str_replace('.', ',', number_format($gradePenalty, 2, '.', '')) . ' pt en ' . ($sSubj !== '' ? $sSubj : 'entregable'))
                    : '';
                pushCompanyNotificationServer(
                    $co,
                    'ALL',
                    "⚖️ NUEVA SANCIÓN AEE ({$agency} · {$article}): {$amount} €v{$penNotif}. Dictamen: \"{$reason}\"",
                    'error',
                    $now,
                    ['view' => 'resolutions', 'anchorId' => 'crisis-resolutions-panel']
                );
                break;

            case 'REQUEST_SANCTION_WITHDRAWAL':
                if (!$isTeacherAdmin) {
                    rollbackQuietly($pdo);
                    http_response_code(403);
                    echo json_encode(['error' => 'TEACHER_ONLY', 'message' => 'Solo el profesorado puede solicitar la retirada de sanciones.'], JSON_UNESCAPED_UNICODE);
                    exit;
                }
                $actorRole = strtoupper(trim((string)($auth['role'] ?? '')));
                $sancId = trim((string)($inner['sanctionId'] ?? $inner['id'] ?? ''));
                $reason = trim((string)($inner['reason'] ?? ''));
                if ($sancId === '' || $reason === '') {
                    rollbackQuietly($pdo);
                    http_response_code(400);
                    echo json_encode(['error' => 'MISSING_WITHDRAWAL_FIELDS', 'message' => 'El motivo de retirada es obligatorio.'], JSON_UNESCAPED_UNICODE);
                    exit;
                }
                $co['sanctions'] = is_array($co['sanctions'] ?? null) ? $co['sanctions'] : [];
                $foundSanc = false;
                foreach ($co['sanctions'] as &$sRef) {
                    if (is_array($sRef) && (string)($sRef['id'] ?? '') === $sancId) {
                        if (!empty($sRef['revoked'])) {
                            rollbackQuietly($pdo);
                            http_response_code(409);
                            echo json_encode(['error' => 'SANCTION_ALREADY_REVOKED', 'message' => 'Esta sanción ya fue retirada.'], JSON_UNESCAPED_UNICODE);
                            exit;
                        }
                        $sRef['withdrawalRequest'] = [
                            'status' => 'PENDIENTE',
                            'reason' => $reason,
                            'requestedBy' => ($actorRole !== '' ? $actorRole : 'DOCENTE'),
                            'requestedAt' => $now,
                            'date' => date('d/m/Y, H:i:s')
                        ];
                        $sRef['updatedAt'] = max($now, (int)($sRef['updatedAt'] ?? 0) + 1);
                        $foundSanc = true;
                        break;
                    }
                }
                unset($sRef);
                if (!$foundSanc) {
                    rollbackQuietly($pdo);
                    http_response_code(404);
                    echo json_encode(['error' => 'SANCTION_NOT_FOUND']);
                    exit;
                }
                break;

            case 'REVOKE_SANCTION':
                if (!$isCoord) {
                    rollbackQuietly($pdo);
                    http_response_code(403);
                    echo json_encode(['error' => 'COORD_ONLY', 'message' => 'Solo Coordinación puede retirar sanciones definitivamente.'], JSON_UNESCAPED_UNICODE);
                    exit;
                }
                $actorRole = strtoupper(trim((string)($auth['role'] ?? 'COORD')));
                $sancId = trim((string)($inner['sanctionId'] ?? $inner['id'] ?? ''));
                $co['sanctions'] = is_array($co['sanctions'] ?? null) ? $co['sanctions'] : [];
                $co['revokedSanctionIds'] = is_array($co['revokedSanctionIds'] ?? null) ? array_values(array_map('strval', $co['revokedSanctionIds'])) : [];
                $co['crisisAlerts'] = is_array($co['crisisAlerts'] ?? null) ? $co['crisisAlerts'] : [];

                $foundSanc = false;
                foreach ($co['sanctions'] as &$sRef) {
                    if (!is_array($sRef) || (string)($sRef['id'] ?? '') !== $sancId) continue;
                    $foundSanc = true;
                    if (!empty($sRef['revoked'])) {
                        break;
                    }
                    $sRef['revoked'] = true;
                    $sRef['revokedAt'] = $now;
                    $sRef['revokedBy'] = ($actorRole !== '' ? $actorRole : 'COORD');
                    $sRef['updatedAt'] = max($now, (int)($sRef['updatedAt'] ?? 0) + 1);
                    if (is_array($sRef['withdrawalRequest'] ?? null) && strtoupper((string)($sRef['withdrawalRequest']['status'] ?? '')) === 'PENDIENTE') {
                        $sRef['withdrawalRequest']['status'] = 'APROBADA';
                        $sRef['withdrawalRequest']['resolvedAt'] = $now;
                        $sRef['withdrawalRequest']['resolvedBy'] = ($actorRole !== '' ? $actorRole : 'COORD');
                    }
                    if (!in_array((string)$sRef['id'], $co['revokedSanctionIds'], true)) {
                        $co['revokedSanctionIds'][] = (string)$sRef['id'];
                    }
                    $co['crisisAlerts'] = array_values(array_filter($co['crisisAlerts'], function ($a) use ($sancId) {
                        return is_array($a) && (string)($a['id'] ?? '') !== $sancId;
                    }));

                    $refundAmt = abs((float)($sRef['amount'] ?? 0));
                    if ($refundAmt > 0.0 && empty($sRef['refundTxId'])) {
                        $refundId = 'REV-SANC-' . (string)$sRef['id'];
                        $alreadyInLedger = false;
                        foreach ($co['ledger'] as $lTx) {
                            if (is_array($lTx) && ((string)($lTx['id'] ?? '') === $refundId || (string)($lTx['tx_id'] ?? '') === $refundId)) {
                                $alreadyInLedger = true;
                                break;
                            }
                        }
                        if (!$alreadyInLedger) {
                            $artTxt = (string)($sRef['article'] ?? $sRef['id']);
                            array_unshift($co['ledger'], [
                                'id' => $refundId,
                                'tx_id' => $refundId,
                                'date' => date('d/m/Y, H:i:s'),
                                'concept' => "[ANULACIÓN SANCIÓN] Reembolso {$artTxt}",
                                'dept' => 'DOCENTE_AEE',
                                'delta' => $refundAmt,
                                'timestamp' => $now,
                                'updatedAt' => $now,
                                'final' => 0
                            ]);
                            $co['ledger'][0]['final'] = $calcBalance($co['ledger']);
                        }
                        $sRef['refundTxId'] = $refundId;
                    }

                    $penPts = (float)($sRef['gradePenalty'] ?? 0);
                    $sSubj = strtoupper(trim((string)($sRef['subject'] ?? '')));
                    $sCritId = trim((string)($sRef['critId'] ?? ''));
                    if ($penPts < 0.0 && !empty($sRef['gradePenaltyApplied']) && $sSubj !== '' && $sCritId !== '') {
                        $curVal = $co['grades'][$sSubj]['scores'][$sCritId] ?? null;
                        if ($curVal !== null && $curVal !== '' && is_numeric($curVal)) {
                            $nextRevVal = min(10.0, round((float)$curVal + abs($penPts), 2));
                            $co['grades'][$sSubj]['scores'][$sCritId] = $nextRevVal;
                            if (isset($co['grades'][$sSubj]['rubricBreakdowns'][$sCritId]) && is_array($co['grades'][$sSubj]['rubricBreakdowns'][$sCritId])) {
                                $bdRefRev = &$co['grades'][$sSubj]['rubricBreakdowns'][$sCritId];
                                $newPenPts = round(((float)($bdRefRev['penaltyPts'] ?? $penPts)) + abs($penPts), 2);
                                if ($newPenPts >= 0.0) {
                                    unset($bdRefRev['penaltyPts'], $bdRefRev['prePenaltyScore']);
                                } else {
                                    $bdRefRev['penaltyPts'] = $newPenPts;
                                }
                                $bdRefRev['totalScore'] = $nextRevVal;
                                unset($bdRefRev);
                            }
                            recalculateSubjectFinalGradeServer($co, $sSubj);
                            $prevSubjTs = (int)($co['grades'][$sSubj]['updatedAt'] ?? 0);
                            $co['grades'][$sSubj]['updatedAt'] = max($now, $prevSubjTs + 1);
                        }
                        $sRef['gradePenaltyApplied'] = false;
                    }

                    $artLabel = (string)($sRef['article'] ?? 'Expediente');
                    $refundMsg = $refundAmt > 0.0 ? (' Reembolsados +' . number_format($refundAmt, 2, '.', '') . ' €v.') : '';
                    pushCompanyNotificationServer(
                        $co,
                        'ALL',
                        "⚖️ Coordinación ha retirado una sanción ({$artLabel}).{$refundMsg}",
                        'success',
                        $now,
                        ['view' => 'resolutions', 'anchorId' => 'crisis-resolutions-panel']
                    );
                    break;
                }
                unset($sRef);
                if (!$foundSanc) {
                    rollbackQuietly($pdo);
                    http_response_code(404);
                    echo json_encode(['error' => 'SANCTION_NOT_FOUND']);
                    exit;
                }
                break;

            case 'REJECT_SANCTION_WITHDRAWAL':
                if (!$isCoord) {
                    rollbackQuietly($pdo);
                    http_response_code(403);
                    echo json_encode(['error' => 'COORD_ONLY', 'message' => 'Solo Coordinación puede denegar solicitudes de retirada.'], JSON_UNESCAPED_UNICODE);
                    exit;
                }
                $actorRole = strtoupper(trim((string)($auth['role'] ?? 'COORD')));
                $sancId = trim((string)($inner['sanctionId'] ?? $inner['id'] ?? ''));
                $co['sanctions'] = is_array($co['sanctions'] ?? null) ? $co['sanctions'] : [];
                $foundSanc = false;
                foreach ($co['sanctions'] as &$sRef) {
                    if (is_array($sRef) && (string)($sRef['id'] ?? '') === $sancId && is_array($sRef['withdrawalRequest'] ?? null)) {
                        $sRef['withdrawalRequest']['status'] = 'RECHAZADA';
                        $sRef['withdrawalRequest']['resolvedAt'] = $now;
                        $sRef['withdrawalRequest']['resolvedBy'] = ($actorRole !== '' ? $actorRole : 'COORD');
                        $sRef['updatedAt'] = max($now, (int)($sRef['updatedAt'] ?? 0) + 1);
                        $foundSanc = true;
                        break;
                    }
                }
                unset($sRef);
                if (!$foundSanc) {
                    rollbackQuietly($pdo);
                    http_response_code(404);
                    echo json_encode(['error' => 'WITHDRAWAL_REQUEST_NOT_FOUND']);
                    exit;
                }
                break;

            case 'REVOKE_CONTRACT_PENALTY':
                if (!$isCoord) {
                    rollbackQuietly($pdo);
                    http_response_code(403);
                    echo json_encode(['error' => 'COORD_ONLY', 'message' => 'Solo Coordinación puede anular penalizaciones de contrato.'], JSON_UNESCAPED_UNICODE);
                    exit;
                }
                $txId = trim((string)($inner['txId'] ?? ''));
                if ($txId === '') {
                    rollbackQuietly($pdo);
                    http_response_code(400);
                    echo json_encode(['error' => 'MISSING_TX_ID']);
                    exit;
                }
                $targetTx = null;
                foreach ($co['ledger'] as $lTx) {
                    if (is_array($lTx) && ((string)($lTx['id'] ?? '') === $txId || (string)($lTx['tx_id'] ?? '') === $txId)) {
                        $targetTx = $lTx;
                        break;
                    }
                }
                if (!$targetTx || (float)($targetTx['delta'] ?? 0) >= 0.0) {
                    rollbackQuietly($pdo);
                    http_response_code(404);
                    echo json_encode(['error' => 'CONTRACT_PENALTY_NOT_FOUND']);
                    exit;
                }
                $refundId = 'REV-TX-' . $txId;
                $alreadyRefunded = false;
                foreach ($co['ledger'] as $lTx) {
                    if (is_array($lTx) && ((string)($lTx['id'] ?? '') === $refundId || (string)($lTx['tx_id'] ?? '') === $refundId)) {
                        $alreadyRefunded = true;
                        break;
                    }
                }
                if (!$alreadyRefunded) {
                    $refundAmt = abs((float)$targetTx['delta']);
                    $origConcept = (string)($targetTx['concept'] ?? '');
                    array_unshift($co['ledger'], [
                        'id' => $refundId,
                        'tx_id' => $refundId,
                        'date' => date('d/m/Y, H:i:s'),
                        'concept' => "[ANULACIÓN PENALIZACIÓN CONTRATO] {$origConcept}",
                        'dept' => 'CONTRATO_COMERCIAL',
                        'delta' => $refundAmt,
                        'timestamp' => $now,
                        'updatedAt' => $now,
                        'final' => 0
                    ]);
                    $co['ledger'][0]['final'] = $calcBalance($co['ledger']);

                    // [S1-DUDA-01] Al anular una penalización de contrato, pasar el contrato de NO_CUMPLIDO a CUMPLIDO y abonar su recompensa
                    $rewardPaidTotal = 0.0;
                    if (!empty($co['contracts']) && is_array($co['contracts'])) {
                        $catContractsRev = getContractsCatalogServer();
                        $matchedPh = null;
                        foreach ($co['contracts'] as $cPhRev => $cRecRev) {
                            if (is_array($cRecRev) && (string)($cRecRev['ledgerTxId'] ?? '') === $txId) {
                                $matchedPh = (string)$cPhRev;
                                break;
                            }
                        }
                        if ($matchedPh === null) {
                            foreach ($co['contracts'] as $cPhRev => $cRecRev) {
                                if (!is_array($cRecRev) || strtoupper((string)($cRecRev['status'] ?? '')) !== 'NO_CUMPLIDO') continue;
                                $cTit = (string)($cRecRev['title'] ?? '');
                                $cCmp = (string)($cRecRev['company'] ?? '');
                                if (($cTit !== '' && strpos($origConcept, $cTit) !== false) || ($cCmp !== '' && strpos($origConcept, $cCmp) !== false)) {
                                    $matchedPh = (string)$cPhRev;
                                    break;
                                }
                            }
                        }
                        if ($matchedPh !== null && is_array($co['contracts'][$matchedPh] ?? null)) {
                            $cTargetRev = &$co['contracts'][$matchedPh];
                            $offRev = $catContractsRev[(string)($cTargetRev['contractId'] ?? '')] ?? $cTargetRev;
                            $rewardAmtRev = round(max(0.0, (float)($offRev['reward'] ?? $cTargetRev['reward'] ?? 0)), 2);
                            $cTargetRev['status'] = 'CUMPLIDO';
                            $cTargetRev['settledAt'] = $now;
                            $cTargetRev['updatedAt'] = $now;
                            $cTargetRev['settledDate'] = date('d/m/Y, H:i:s');
                            $cTargetRev['settledBy'] = (string)($auth['role'] ?? 'COORD');
                            $cTargetRev['settlementNote'] = 'Penalización anulada por Coordinación — rectificado a CUMPLIDO';
                            $rewTxId = 'REW-TX-' . $txId;
                            $hasRewTx = false;
                            foreach ($co['ledger'] as $lChkR) {
                                if (is_array($lChkR) && ((string)($lChkR['id'] ?? '') === $rewTxId || (string)($lChkR['tx_id'] ?? '') === $rewTxId)) {
                                    $hasRewTx = true;
                                    break;
                                }
                            }
                            if ($rewardAmtRev > 0 && !$hasRewTx) {
                                array_unshift($co['ledger'], [
                                    'id' => $rewTxId,
                                    'tx_id' => $rewTxId,
                                    'date' => date('d/m/Y, H:i:s'),
                                    'concept' => '[CONTRATO_COMERCIAL] Cumplimiento de misión (rectificado): ' . ($cTargetRev['company'] ?? '') . ' — ' . ($cTargetRev['title'] ?? ''),
                                    'dept' => 'CONTRATO_COMERCIAL',
                                    'delta' => $rewardAmtRev,
                                    'timestamp' => $now,
                                    'updatedAt' => $now,
                                    'final' => 0
                                ]);
                                $co['ledger'][0]['final'] = $calcBalance($co['ledger']);
                                $cTargetRev['ledgerTxId'] = $rewTxId;
                                $rewardPaidTotal = $rewardAmtRev;
                            }
                            unset($cTargetRev);
                        }
                    }
                    $amtStr = number_format($refundAmt, 2, '.', '');
                    $rewNotifStr = $rewardPaidTotal > 0 ? (' y +' . number_format($rewardPaidTotal, 2, '.', '') . ' €v de recompensa (contrato CUMPLIDO)') : '';
                    pushCompanyNotificationServer(
                        $co,
                        'CEO',
                        "⚖️ Coordinación ha anulado una penalización de contrato (+{$amtStr} €v reembolsados{$rewNotifStr}).",
                        'success',
                        $now,
                        ['view' => 'finance']
                    );
                }
                break;

            case 'REVIEW_AI_PROMPT':
                if (!$isTeacherAdmin && !($isStudentOfCompany && $effectiveRole === 'OPERACIONES_IA')) {
                    rollbackQuietly($pdo);
                    http_response_code(403);
                    echo json_encode(['error' => 'OPERACIONES_ONLY', 'message' => 'Solo Operaciones e IA o el profesorado pueden revisar registros de IA.'], JSON_UNESCAPED_UNICODE);
                    exit;
                }
                $decision = strtoupper(trim((string)($inner['decision'] ?? '')));
                $promptId = trim((string)($inner['promptId'] ?? $inner['id'] ?? ''));
                if ($promptId === '' || !in_array($decision, ['VALIDATE', 'REJECT', 'ARCHIVE'], true)) {
                    rollbackQuietly($pdo);
                    http_response_code(400);
                    echo json_encode(['error' => 'INVALID_AI_REVIEW_PAYLOAD']);
                    exit;
                }
                $co['aiPrompts'] = is_array($co['aiPrompts'] ?? null) ? $co['aiPrompts'] : [];
                $foundPrompt = false;
                foreach ($co['aiPrompts'] as &$pRef) {
                    if (!is_array($pRef) || (string)($pRef['id'] ?? '') !== $promptId) continue;
                    $foundPrompt = true;
                    if (!$isTeacherAdmin && strtoupper((string)($pRef['status'] ?? '')) === 'ANULADO_DOCENTE') {
                        rollbackQuietly($pdo);
                        http_response_code(403);
                        echo json_encode(['error' => 'PROMPT_LOCKED_BY_TEACHER', 'message' => 'Este registro fue anulado por un docente y no puede modificarse.'], JSON_UNESCAPED_UNICODE);
                        exit;
                    }
                    $pRole = (string)($pRef['role'] ?? 'ALL');
                    $pTool = (string)($pRef['tool'] ?? 'IA');
                    $curSt = strtoupper((string)($pRef['status'] ?? 'APROBADO'));
                    if ($decision === 'VALIDATE') {
                        if (in_array($curSt, ['ARCHIVADO_SUBSANADO', 'ANULADO_DOCENTE'], true)) {
                            rollbackQuietly($pdo);
                            http_response_code(409);
                            echo json_encode(['error' => 'PROMPT_ARCHIVED_OR_INVALIDATED', 'message' => 'Las fichas archivadas por subsanación o anuladas no pueden reactivarse.'], JSON_UNESCAPED_UNICODE);
                            exit;
                        }
                        if ($curSt !== 'APROBADO') {
                            $pRef['status'] = 'APROBADO';
                            $pRef['rejectReason'] = null;
                            $pRef['updatedAt'] = max($now, (int)($pRef['updatedAt'] ?? 0) + 1);
                            pushCompanyNotificationServer(
                                $co,
                                $pRole,
                                "Tu reporte de uso de IA ({$pTool}) ha sido validado por Operaciones.",
                                'success',
                                $now,
                                ['view' => 'ailog', 'anchorId' => 'ailog-section']
                            );
                        }
                    } elseif ($decision === 'REJECT') {
                        if (!in_array($curSt, ['APROBADO', 'PENDIENTE_VALIDACION'], true)) {
                            rollbackQuietly($pdo);
                            http_response_code(409);
                            echo json_encode(['error' => 'INVALID_AI_PROMPT_TRANSITION', 'message' => 'Este registro de IA ya no puede devolverse desde su estado actual.'], JSON_UNESCAPED_UNICODE);
                            exit;
                        }
                        $reason = trim((string)($inner['reason'] ?? ''));
                        if ($reason === '') {
                            rollbackQuietly($pdo);
                            http_response_code(400);
                            echo json_encode(['error' => 'MISSING_REJECT_REASON', 'message' => 'Debes indicar el motivo de devolución.'], JSON_UNESCAPED_UNICODE);
                            exit;
                        }
                        $allowedRejectReasons = [
                            'Falta incluir el prompt exacto o la verificación humana en el Google Doc',
                            'El enlace de Google Drive no tiene acceso «Fomento centros de enseñanza (Lector)»',
                            'Se ha adjuntado una plantilla sin rellenar (/copy)',
                            'Uso de herramienta o respuesta sin contraste científico/técnico',
                            'Falta verificación humana rigurosa'
                        ];
                        if ((!$isTeacherAdmin && !in_array($reason, $allowedRejectReasons, true)) || ($isTeacherAdmin && mb_strlen($reason) > 240)) {
                            rollbackQuietly($pdo);
                            http_response_code(400);
                            echo json_encode(['error' => 'INVALID_REJECT_REASON', 'message' => 'Selecciona un motivo tipificado válido.'], JSON_UNESCAPED_UNICODE);
                            exit;
                        }
                        $pRef['status'] = 'RECHAZADO';
                        $pRef['rejectReason'] = $reason;
                        $pRef['rejectedAt'] = $now;
                        $pRef['updatedAt'] = max($now, (int)($pRef['updatedAt'] ?? 0) + 1);
                        pushCompanyNotificationServer(
                            $co,
                            $pRole,
                            "Tu reporte de uso de IA ({$pTool}) ha sido DEVUELTO por Operaciones: {$reason}",
                            'error',
                            $now,
                            ['view' => 'ailog', 'anchorId' => 'ailog-section']
                        );
                    } else {
                        if ($curSt !== 'RECHAZADO') {
                            rollbackQuietly($pdo);
                            http_response_code(409);
                            echo json_encode(['error' => 'INVALID_AI_PROMPT_TRANSITION', 'message' => 'Solo se pueden archivar registros de IA previamente devueltos.'], JSON_UNESCAPED_UNICODE);
                            exit;
                        }
                        $pRef['status'] = 'ARCHIVADO_SUBSANADO';
                        $pRef['updatedAt'] = max($now, (int)($pRef['updatedAt'] ?? 0) + 1);
                    }
                    break;
                }
                unset($pRef);
                if (!$foundPrompt) {
                    rollbackQuietly($pdo);
                    http_response_code(404);
                    echo json_encode(['error' => 'AI_PROMPT_NOT_FOUND']);
                    exit;
                }
                break;

            case 'SUBMIT_HR_REPORT':
                if (!$isStudentOfCompany || !empty($auth['isVip'])) {
                    rollbackQuietly($pdo);
                    http_response_code(403);
                    echo json_encode(['error' => 'STUDENT_COMPANY_ONLY', 'message' => 'Solo los miembros de la startup pueden emitir reportes HR.'], JSON_UNESCAPED_UNICODE);
                    exit;
                }
                $reportedDept = strtoupper(trim((string)($inner['reportedDept'] ?? '')));
                if ($reportedDept === 'OPERACIONES') $reportedDept = 'OPERACIONES_IA';
                if (!in_array($reportedDept, ['CEO', 'TECNICO', 'FINANZAS', 'MARKETING', 'OPERACIONES_IA', 'AUXILIAR'], true)) {
                    rollbackQuietly($pdo);
                    http_response_code(400);
                    echo json_encode(['error' => 'INVALID_REPORTED_DEPT', 'message' => 'Departamento seleccionado no válido.'], JSON_UNESCAPED_UNICODE);
                    exit;
                }
                if ($reportedDept === strtoupper($rawRole)) {
                    rollbackQuietly($pdo);
                    http_response_code(400);
                    echo json_encode(['error' => 'CANNOT_REPORT_SELF', 'message' => 'No puedes reportarte a ti mismo.'], JSON_UNESCAPED_UNICODE);
                    exit;
                }
                $allowedHrReasonsMap = [
                    'AUSENCIA_SESIONES' => 'Ausencia continuada o falta de conexión en sesiones de trabajo',
                    'BLOQUEO_ENTREGABLES' => 'Bloqueo en la entrega de memorias y documentación obligatoria',
                    'FALTA_RESPUESTA_INTERNA' => 'Falta de respuesta reiterada en canales internos de coordinación',
                    'RETRASO_PRESUPUESTO' => 'Negativa o retraso injustificado en la aprobación de órdenes/presupuestos',
                    'INCUMPLIMIENTO_PLAZOS' => 'Incumplimiento de los plazos establecidos en el cronograma maestro',
                    'SIN_AVANCE_HITOS' => 'Falta reiterada de avance en hitos departamentales obligatorios',
                    'BLOQUEO_INTERDEPARTAMENTAL' => 'Bloqueo operativo a otros departamentos por falta de entregas',
                    'AUSENCIA_ASAMBLEAS' => 'Inasistencia o falta de participación en Asambleas y toma de decisiones',
                    'INCUMPLIMIENTO_TAREAS' => 'Incumplimiento de tareas asignadas en el plan de trabajo',
                    'ROTURA_COMUNICACION' => 'Falta absoluta de comunicación y coordinación en el equipo'
                ];
                $reason = trim((string)($inner['reason'] ?? ''));
                if (isset($allowedHrReasonsMap[$reason])) {
                    $reason = $allowedHrReasonsMap[$reason];
                }
                $driveUrl = trim((string)($inner['driveUrl'] ?? ''));
                if ($reason === '' || !in_array($reason, array_values($allowedHrReasonsMap), true)) {
                    rollbackQuietly($pdo);
                    http_response_code(400);
                    echo json_encode(['error' => 'INVALID_HR_REASON', 'message' => 'Debes seleccionar un motivo tipificado válido.'], JSON_UNESCAPED_UNICODE);
                    exit;
                }
                if ($driveUrl !== '' && !isValidDriveUrlServer($driveUrl)) {
                    rollbackQuietly($pdo);
                    http_response_code(400);
                    echo json_encode(['error' => 'INVALID_DRIVE_URL', 'message' => 'Si adjuntas un enlace, debe ser una URL válida de Google Drive (DOC_2).'], JSON_UNESCAPED_UNICODE);
                    exit;
                }
                $roleLabel = ($rawRole !== '' && $rawRole !== $effectiveRole) ? "{$rawRole} ({$effectiveRole})" : $effectiveRole;
                $co['inactivityReports'] = is_array($co['inactivityReports'] ?? null) ? $co['inactivityReports'] : [];
                array_unshift($co['inactivityReports'], [
                    'id' => 'REP-' . $now,
                    'reportedDept' => $reportedDept,
                    'reportingRole' => $roleLabel,
                    'reason' => $reason,
                    'driveUrl' => $driveUrl,
                    'timestamp' => $now,
                    'createdAt' => $now,
                    'updatedAt' => $now,
                    'date' => date('d/m/Y, H:i:s'),
                    'status' => 'PENDIENTE'
                ]);
                break;

            case 'WARN_HR_REPORT':
                if (!$isTeacherAdmin) {
                    rollbackQuietly($pdo);
                    http_response_code(403);
                    echo json_encode(['error' => 'TEACHER_ONLY', 'message' => 'Solo el profesorado puede enviar avisos confidenciales HR.'], JSON_UNESCAPED_UNICODE);
                    exit;
                }
                $actorRole = strtoupper(trim((string)($auth['role'] ?? 'DOCENTE')));
                $reportId = trim((string)($inner['reportId'] ?? $inner['id'] ?? ''));
                $co['inactivityReports'] = is_array($co['inactivityReports'] ?? null) ? $co['inactivityReports'] : [];
                $foundRep = false;
                foreach ($co['inactivityReports'] as &$rRef) {
                    if (!is_array($rRef) || (string)($rRef['id'] ?? '') !== $reportId) continue;
                    $foundRep = true;
                    $targetRole = strtoupper(trim((string)($rRef['reportedDept'] ?? '')));
                    if ($targetRole === 'OPERACIONES') $targetRole = 'OPERACIONES_IA';
                    $rRef['warnedAt'] = $now;
                    $rRef['warnedBy'] = ($actorRole !== '' ? $actorRole : 'DOCENTE');
                    $rRef['updatedAt'] = max($now, (int)($rRef['updatedAt'] ?? 0) + 1);
                    if ($targetRole !== '') {
                        pushCompanyNotificationServer(
                            $co,
                            $targetRole,
                            "⚠️ [AVISO CONFIDENCIAL DE TUTORÍA / CLAUSTRO] Se ha detectado un bloqueo o inactividad pendiente en tu departamento ({$targetRole}). Por favor, coordínate hoy mismo con tu equipo y actualiza tus entregables para evitar sanciones.",
                            'warning',
                            $now,
                            ['view' => 'role_deliverables', 'section' => 'deliverables']
                        );
                    }
                    break;
                }
                unset($rRef);
                if (!$foundRep) {
                    rollbackQuietly($pdo);
                    http_response_code(404);
                    echo json_encode(['error' => 'HR_REPORT_NOT_FOUND']);
                    exit;
                }
                break;

            case 'RESOLVE_HR_REPORT':
                if (!$isTeacherAdmin) {
                    rollbackQuietly($pdo);
                    http_response_code(403);
                    echo json_encode(['error' => 'TEACHER_ONLY', 'message' => 'Solo el profesorado puede resolver reportes HR.'], JSON_UNESCAPED_UNICODE);
                    exit;
                }
                $actorRole = strtoupper(trim((string)($auth['role'] ?? 'DOCENTE')));
                $reportId = trim((string)($inner['reportId'] ?? $inner['id'] ?? ''));
                $co['inactivityReports'] = is_array($co['inactivityReports'] ?? null) ? $co['inactivityReports'] : [];
                $foundRep = false;
                foreach ($co['inactivityReports'] as &$rRef) {
                    if (!is_array($rRef) || (string)($rRef['id'] ?? '') !== $reportId) continue;
                    $foundRep = true;
                    $rRef['status'] = 'RESUELTO';
                    $rRef['resolvedAt'] = $now;
                    $rRef['resolvedBy'] = ($actorRole !== '' ? $actorRole : 'DOCENTE');
                    $rRef['updatedAt'] = max($now, (int)($rRef['updatedAt'] ?? 0) + 1);
                    break;
                }
                unset($rRef);
                if (!$foundRep) {
                    rollbackQuietly($pdo);
                    http_response_code(404);
                    echo json_encode(['error' => 'HR_REPORT_NOT_FOUND']);
                    exit;
                }
                break;

            case 'REQUEST_LAUNCH_LICENSE':
                if (!$isStudentOfCompany || $effectiveRole !== 'CEO' || !empty($auth['isVip'])) {
                    rollbackQuietly($pdo);
                    http_response_code(403);
                    echo json_encode(['error' => 'CEO_ONLY', 'message' => 'Solo el CEO de la startup puede tramitar la Licencia AESA (DOC_14).'], JSON_UNESCAPED_UNICODE);
                    exit;
                }
                $curLicSt = strtoupper(trim((string)($co['launchLicense']['status'] ?? '')));
                if (is_array($co['launchLicense'] ?? null) && $curLicSt === 'PENDIENTE_DOCENTE') {
                    rollbackQuietly($pdo);
                    http_response_code(409);
                    echo json_encode(['error' => 'ALREADY_PENDING', 'message' => 'La Licencia AESA ya se encuentra enviada y pendiente de resolución docente.'], JSON_UNESCAPED_UNICODE);
                    exit;
                }
                if (is_array($co['launchLicense'] ?? null) && in_array($curLicSt, ['APROBADA', 'APROBADO', 'APROBADA_DOCENTE'], true)) {
                    rollbackQuietly($pdo);
                    http_response_code(409);
                    echo json_encode(['error' => 'ALREADY_APPROVED', 'message' => 'La Licencia de Lanzamiento AESA ya está aprobada y no requiere volver a abonarse.'], JSON_UNESCAPED_UNICODE);
                    exit;
                }
                $prelim = $co['deliverables']['preliminaryReport'] ?? null;
                $hasPrelimAesa = (is_array($prelim) && (string)($prelim['status'] ?? '') === 'DELIVERED_TO_TEACHER' && trim((string)($prelim['driveUrl'] ?? '')) !== '')
                    || (is_string($prelim) && trim($prelim) !== '');
                $hasCompletedPurchaseAesa = false;
                foreach (($co['orders'] ?? []) as $ordAesa) {
                    if (!is_array($ordAesa)) continue;
                    $ordAesaSt = strtoupper(trim((string)($ordAesa['status'] ?? '')));
                    if (in_array($ordAesaSt, ['EJECUTADO', 'PARCIAL_EJECUTADO'], true) || !empty($ordAesa['partialExecuted'])) {
                        $hasCompletedPurchaseAesa = true;
                        break;
                    }
                    foreach (($ordAesa['items'] ?? []) as $itAesa) {
                        if (is_array($itAesa) && !empty($itAesa['executed'])) {
                            $hasCompletedPurchaseAesa = true;
                            break 2;
                        }
                    }
                }
                if (empty($co['unlockAllContracts'])) {
                    if (!$hasPrelimAesa) {
                        rollbackQuietly($pdo);
                        http_response_code(403);
                        echo json_encode(['error' => 'AESA_LOCKED', 'message' => 'Se requiere haber entregado formalmente el Informe Técnico Preliminar (DOC FYQ) antes de tramitar la Licencia AESA.'], JSON_UNESCAPED_UNICODE);
                        exit;
                    }
                    if (!$hasCompletedPurchaseAesa) {
                        rollbackQuietly($pdo);
                        http_response_code(403);
                        echo json_encode(['error' => 'AESA_PURCHASE_REQUIRED', 'message' => 'Se requiere tener al menos una compra aprobada por Finanzas y comprada por Operaciones antes de tramitar la Licencia AESA.'], JSON_UNESCAPED_UNICODE);
                        exit;
                    }
                }
                $driveUrl = trim((string)($inner['driveUrl'] ?? ''));
                if ($driveUrl === '' || !isValidDriveUrlServer($driveUrl)) {
                    rollbackQuietly($pdo);
                    http_response_code(400);
                    echo json_encode(['error' => 'INVALID_DRIVE_URL', 'message' => 'Debes adjuntar un enlace válido de Google Drive / Docs para DOC_14.'], JSON_UNESCAPED_UNICODE);
                    exit;
                }

                $initFee = 50.0;
                $resubFee = 10.0;
                $prevLic = is_array($co['launchLicense'] ?? null) ? $co['launchLicense'] : [];
                $prevFeePaid = (float)($prevLic['feePaid'] ?? 0);
                $prevResubCount = (int)($prevLic['resubmissionCount'] ?? 0);
                $isResub = (strtoupper((string)($prevLic['status'] ?? '')) === 'DENEGADA' && $prevFeePaid >= $initFee);
                $feeToPay = $isResub ? $resubFee : $initFee;

                $curBalAesa = $calcBalance($co['ledger']);
                $freeBalAesa = round($curBalAesa - computeCommittedB2CServer($co), 2);
                if ($curBalAesa <= 0.0) {
                    rollbackQuietly($pdo);
                    http_response_code(409);
                    echo json_encode(['error' => 'BANKRUPT_LOCK', 'message' => 'Empresa en números rojos: recupera liquidez antes de abonar tasas administrativas.'], JSON_UNESCAPED_UNICODE);
                    exit;
                }
                if ($curBalAesa < $feeToPay || $freeBalAesa < $feeToPay) {
                    rollbackQuietly($pdo);
                    http_response_code(409);
                    echo json_encode(['error' => 'INSUFFICIENT_FUNDS', 'message' => "Saldo libre insuficiente (" . number_format($freeBalAesa, 2, '.', '') . " €v libres): se requieren {$feeToPay} €v para la licencia AESA."], JSON_UNESCAPED_UNICODE);
                    exit;
                }

                $txAesaId = 'TX-AESA-' . $now;
                array_unshift($co['ledger'], [
                    'id' => $txAesaId,
                    'tx_id' => $txAesaId,
                    'date' => date('d/m/Y, H:i:s'),
                    'concept' => $isResub
                        ? 'Tasa Administrativa de Subsanación // Licencia AESA (DOC_14)'
                        : 'Tasa Administrativa AESA // Licencia de Lanzamiento (DOC_14)',
                    'dept' => 'TASAS_ADMINISTRATIVAS',
                    'delta' => -$feeToPay,
                    'timestamp' => $now,
                    'updatedAt' => $now,
                    'final' => 0
                ]);
                $co['ledger'][0]['final'] = $calcBalance($co['ledger']);

                $actorLabel = ($rawRole !== '' && $rawRole !== $effectiveRole) ? "{$rawRole} ({$effectiveRole})" : $effectiveRole;
                $co['launchLicense'] = [
                    'id' => !empty($prevLic['id']) ? (string)$prevLic['id'] : ('AESA-' . $now),
                    'driveUrl' => $driveUrl,
                    'status' => 'PENDIENTE_DOCENTE',
                    'appliedAt' => $now,
                    'appliedDate' => date('d/m/Y'),
                    'feePaid' => $prevFeePaid + $feeToPay,
                    'resubmissionCount' => $isResub ? ($prevResubCount + 1) : 0,
                    'signedBy' => $actorLabel,
                    'rejectReason' => '',
                    'rejectReportUrl' => '',
                    'updatedAt' => $now
                ];
                $feeLabel = $isResub
                    ? "la subsanación de la Licencia AESA (-{$feeToPay} €v)"
                    : "la Licencia de Lanzamiento AESA (-{$feeToPay} €v)";
                pushCompanyNotificationServer(
                    $co,
                    'ALL',
                    "🚀 El CEO ha tramitado {$feeLabel}. Pendiente de validación por Coordinación Docente.",
                    'info',
                    $now,
                    ['view' => 'resolutions', 'anchorId' => 'aesa-license-tramite-panel']
                );
                break;

            case 'RESOLVE_LAUNCH_LICENSE':
                $actorLic = strtoupper(trim((string)($auth['role'] ?? '')));
                if (!$isCoord && $actorLic !== 'FYQ') {
                    rollbackQuietly($pdo);
                    http_response_code(403);
                    echo json_encode(['error' => 'SUBJECT_FORBIDDEN', 'message' => 'Solo FyQ o Coordinación pueden validar o denegar la Licencia AESA.'], JSON_UNESCAPED_UNICODE);
                    exit;
                }
                if (!is_array($co['launchLicense'] ?? null)) {
                    rollbackQuietly($pdo);
                    http_response_code(404);
                    echo json_encode(['error' => 'LAUNCH_LICENSE_NOT_FOUND']);
                    exit;
                }
                $decision = strtoupper(trim((string)($inner['decision'] ?? '')));
                if (!in_array($decision, ['APPROVE', 'DENY'], true)) {
                    rollbackQuietly($pdo);
                    http_response_code(400);
                    echo json_encode(['error' => 'INVALID_DECISION']);
                    exit;
                }
                $actorRole = strtoupper(trim((string)($auth['role'] ?? 'DOCENTE')));
                $teacherName = trim((string)($actionStateCtx['config']['teachers'][$actorRole]['name'] ?? ''));
                $validatorLabel = $teacherName !== '' ? $teacherName : ($actorRole !== '' ? $actorRole : 'Coordinación');
                $prevLicTs = (int)($co['launchLicense']['updatedAt'] ?? 0);

                if ($decision === 'APPROVE') {
                    $co['launchLicense']['status'] = 'APROBADA';
                    $co['launchLicense']['approvedAt'] = $now;
                    $co['launchLicense']['validatedBy'] = $validatorLabel;
                    $co['launchLicense']['rejectReason'] = '';
                    $co['launchLicense']['rejectReportUrl'] = '';
                    $co['launchLicense']['updatedAt'] = max($now, $prevLicTs + 1);
                    if (empty($co['launchLicense']['licenseNumber'])) {
                        $clsClean = strtoupper(preg_replace('/[^a-zA-Z0-9]/', '', (string)($co['classGroup'] ?? 'A'))) ?: 'A';
                        $idClean = strtoupper(preg_replace('/[^a-zA-Z0-9]/', '', (string)$cid));
                        $idSuffix = str_pad(substr($idClean, -4) ?: '001', 3, '0', STR_PAD_LEFT);
                        $co['launchLicense']['licenseNumber'] = "AESA-2026-{$clsClean}-{$idSuffix}";
                    }
                    pushCompanyNotificationServer(
                        $co,
                        'ALL',
                        '🚀 ¡Licencia de Lanzamiento AESA aprobada por Coordinación Docente! Ya puedes descargar el certificado oficial PDF.',
                        'success',
                        $now,
                        ['view' => 'resolutions', 'anchorId' => 'aesa-license-tramite-panel']
                    );
                } else {
                    $reason = trim((string)($inner['reason'] ?? ''));
                    $reportUrl = trim((string)($inner['reportUrl'] ?? ''));
                    if ($reason === '') {
                        rollbackQuietly($pdo);
                        http_response_code(400);
                        echo json_encode(['error' => 'MISSING_REJECT_REASON', 'message' => 'Debes indicar el motivo de denegación.'], JSON_UNESCAPED_UNICODE);
                        exit;
                    }
                    if ($reportUrl !== '' && !isValidDriveUrlServer($reportUrl)) {
                        rollbackQuietly($pdo);
                        http_response_code(400);
                        echo json_encode(['error' => 'INVALID_DRIVE_URL', 'message' => 'El enlace del informe debe ser una URL válida de Google Drive / Docs.'], JSON_UNESCAPED_UNICODE);
                        exit;
                    }
                    $co['launchLicense']['status'] = 'DENEGADA';
                    $co['launchLicense']['rejectReason'] = $reason;
                    $co['launchLicense']['rejectReportUrl'] = $reportUrl;
                    $co['launchLicense']['rejectedAt'] = $now;
                    $co['launchLicense']['rejectedBy'] = $validatorLabel;
                    $co['launchLicense']['updatedAt'] = max($now, $prevLicTs + 1);
                    $reportNote = $reportUrl !== '' ? ' Incluye informe adjunto en Drive.' : '';
                    pushCompanyNotificationServer(
                        $co,
                        'ALL',
                        "❌ Licencia de Lanzamiento AESA denegada por Coordinación. Motivo: \"{$reason}\".{$reportNote} El CEO debe subsanar y reenviar la solicitud (tasa de subsanación: 10 €v).",
                        'error',
                        $now,
                        ['view' => 'resolutions', 'anchorId' => 'aesa-license-tramite-panel']
                    );
                }
                break;

            case 'REQUEST_NAME_CHANGE':
                if (!$isStudentOfCompany || $effectiveRole !== 'CEO' || !empty($auth['isVip'])) {
                    rollbackQuietly($pdo);
                    http_response_code(403);
                    echo json_encode(['error' => 'CEO_ONLY', 'message' => 'Solo el CEO puede solicitar el cambio de denominación social (DOC_1).'], JSON_UNESCAPED_UNICODE);
                    exit;
                }
                if (is_array($co['nameChangeRequest'] ?? null) && strtoupper((string)($co['nameChangeRequest']['status'] ?? '')) === 'PENDIENTE') {
                    rollbackQuietly($pdo);
                    http_response_code(409);
                    echo json_encode(['error' => 'ALREADY_PENDING', 'message' => 'Ya hay una solicitud de cambio de denominación social pendiente de resolución.'], JSON_UNESCAPED_UNICODE);
                    exit;
                }
                $allowedNameChangeReasonsMap = [
                    'REORIENTACION_ESTRATEGICA' => 'Reorientación estratégica y pivotaje del modelo de negocio',
                    'FUSION_DEPARTAMENTAL' => 'Fusión o reestructuración de departamentos internos',
                    'ALINEACION_AEE' => 'Alineación con nuevos objetivos de la misión aeroespacial AEE',
                    'MARCA_INTERNACIONAL' => 'Homogeneización de identidad de marca y denominación internacional',
                    'ASAMBLEA_SOCIOS' => 'Resolución aprobada por mayoría en Asamblea General de Socios'
                ];
                $reason = trim((string)($inner['reason'] ?? ''));
                if (isset($allowedNameChangeReasonsMap[$reason])) {
                    $reason = $allowedNameChangeReasonsMap[$reason];
                }
                $driveUrl = trim((string)($inner['driveUrl'] ?? ''));
                if ($reason === '' || !in_array($reason, array_values($allowedNameChangeReasonsMap), true)) {
                    rollbackQuietly($pdo);
                    http_response_code(400);
                    echo json_encode(['error' => 'INVALID_REASON', 'message' => 'Debes seleccionar un motivo tipificado válido para la modificación estatutaria.'], JSON_UNESCAPED_UNICODE);
                    exit;
                }
                if ($driveUrl === '' || !isValidDriveUrlServer($driveUrl)) {
                    rollbackQuietly($pdo);
                    http_response_code(400);
                    echo json_encode(['error' => 'INVALID_DRIVE_URL', 'message' => 'Debes adjuntar el enlace válido de Google Drive de DOC_1.'], JSON_UNESCAPED_UNICODE);
                    exit;
                }
                $prevNcr = is_array($co['nameChangeRequest'] ?? null) ? $co['nameChangeRequest'] : [];
                $prevNcrSt = strtoupper(trim((string)($prevNcr['status'] ?? '')));
                $legacyDeniedStat = !array_key_exists('hasDeniedBefore', $prevNcr) && ($prevNcrSt === 'ARCHIVADO' || !empty($prevNcr['rejectReason']) || !empty($prevNcr['rejectionReason']));
                $isResubStat = !empty($prevNcr['hasDeniedBefore']) || in_array($prevNcrSt, ['RECHAZADO', 'DENEGADO', 'DENEGADA'], true) || $legacyDeniedStat;
                $feeStat = $isResubStat ? 10.0 : 50.0;
                $curBalStat = $calcBalance($co['ledger']);
                $freeBalStat = round($curBalStat - computeCommittedB2CServer($co), 2);
                if ($curBalStat <= 0.0) {
                    rollbackQuietly($pdo); http_response_code(409);
                    echo json_encode(['error' => 'BANKRUPT_LOCK', 'message' => 'Empresa en números rojos: recupera liquidez antes de abonar la tasa mercantil.'], JSON_UNESCAPED_UNICODE);
                    exit;
                }
                if ($isResubStat ? ($curBalStat < 10.0 || $freeBalStat < 10.0) : ($curBalStat < 50.0 || $freeBalStat < 50.0)) {
                    rollbackQuietly($pdo); http_response_code(409);
                    echo json_encode(['error' => 'INSUFFICIENT_FUNDS', 'message' => 'Saldo libre insuficiente (' . number_format($freeBalStat, 2, '.', '') . ' €v libres): se requieren ' . number_format($feeStat, 0, '.', '') . ' €v para la tasa mercantil.'], JSON_UNESCAPED_UNICODE);
                    exit;
                }
                $prevResubCountStat = (int)($prevNcr['resubmissionCount'] ?? 0);
                $prevTotalFeeStat = (float)($prevNcr['feePaid'] ?? 0);
                $ncrTs = max($now, ((int)($prevNcr['updatedAt'] ?? 0)) + 1);
                $txStatId = 'TX-STAT-' . $ncrTs . '-' . strtoupper(substr(md5(uniqid('', true)), 0, 5));
                array_unshift($co['ledger'], [
                    'id' => $txStatId,
                    'tx_id' => $txStatId,
                    'date' => date('d/m/Y, H:i:s'),
                    'concept' => $isResubStat
                        ? "Tasa Registro Mercantil — Subsanación Modificación Estatutaria (DOC_1: {$reason})"
                        : "Tasa Registro Mercantil — Trámite Modificación Estatutaria (DOC_1: {$reason})",
                    'dept' => 'REGISTRO_MERCANTIL',
                    'delta' => -$feeStat,
                    'timestamp' => $ncrTs,
                    'updatedAt' => $ncrTs,
                    'final' => 0
                ]);
                $co['ledger'][0]['final'] = $calcBalance($co['ledger']);

                $actorLabel = ($rawRole !== '' && $rawRole !== $effectiveRole) ? "{$rawRole} ({$effectiveRole})" : $effectiveRole;
                $co['nameChangeRequest'] = [
                    'id' => 'STAT-' . $ncrTs,
                    'status' => 'PENDIENTE',
                    'reason' => $reason,
                    'driveUrl' => $driveUrl,
                    'proposedName' => 'Propuesta en Documento Drive',
                    'date' => date('d/m/Y'),
                    'timestamp' => $ncrTs,
                    'updatedAt' => $ncrTs,
                    'feePaid' => round($prevTotalFeeStat + $feeStat, 2),
                    'lastFeePaid' => $feeStat,
                    'hasDeniedBefore' => $isResubStat,
                    'resubmissionCount' => $isResubStat ? ($prevResubCountStat + 1) : 0,
                    'requestedBy' => $actorLabel,
                    'rejectReason' => null,
                    'rejectionReason' => null
                ];
                $feeStatLabel = number_format($feeStat, 0, '.', '');
                pushCompanyNotificationServer(
                    $co,
                    'ALL',
                    "🏛️ Modificación Estatutaria: El CEO ha tramitado solicitud de renombramiento en el Registro Mercantil. Tasa de {$feeStatLabel} €v abonada.",
                    'info',
                    $now,
                    ['view' => 'resolutions']
                );
                break;

            case 'CANCEL_NAME_CHANGE':
                if (!$isStudentOfCompany || $effectiveRole !== 'CEO' || !empty($auth['isVip'])) {
                    rollbackQuietly($pdo);
                    http_response_code(403);
                    echo json_encode(['error' => 'CEO_ONLY', 'message' => 'Solo el CEO puede cancelar o archivar la solicitud de nombre.'], JSON_UNESCAPED_UNICODE);
                    exit;
                }
                if (!is_array($co['nameChangeRequest'] ?? null)) {
                    rollbackQuietly($pdo);
                    http_response_code(404);
                    echo json_encode(['error' => 'NAME_CHANGE_NOT_FOUND']);
                    exit;
                }
                $mode = strtoupper(trim((string)($inner['mode'] ?? 'CANCEL')));
                $prevNcrTs = (int)($co['nameChangeRequest']['updatedAt'] ?? 0);
                if ($mode === 'DISMISS') {
                    if (strtoupper((string)($co['nameChangeRequest']['status'] ?? '')) === 'PENDIENTE') {
                        rollbackQuietly($pdo);
                        http_response_code(409);
                        echo json_encode(['error' => 'STILL_PENDING', 'message' => 'No puedes archivar una solicitud pendiente; retírala primero si deseas cancelar.'], JSON_UNESCAPED_UNICODE);
                        exit;
                    }
                    $curDismissSt = strtoupper(trim((string)($co['nameChangeRequest']['status'] ?? '')));
                    $legacyDeniedDismiss = !array_key_exists('hasDeniedBefore', $co['nameChangeRequest']) && ($curDismissSt === 'ARCHIVADO' || !empty($co['nameChangeRequest']['rejectReason']) || !empty($co['nameChangeRequest']['rejectionReason']));
                    $hadDeniedDismiss = !empty($co['nameChangeRequest']['hasDeniedBefore'])
                        || in_array($curDismissSt, ['RECHAZADO', 'DENEGADO', 'DENEGADA'], true)
                        || $legacyDeniedDismiss;
                    $co['nameChangeRequest']['status'] = 'ARCHIVADO';
                    $co['nameChangeRequest']['hasDeniedBefore'] = $hadDeniedDismiss;
                    $co['nameChangeRequest']['lastFeePaid'] = 0.0;
                    $co['nameChangeRequest']['updatedAt'] = max($now, $prevNcrTs + 1);
                } else {
                    if (strtoupper((string)($co['nameChangeRequest']['status'] ?? '')) !== 'PENDIENTE') {
                        rollbackQuietly($pdo);
                        http_response_code(409);
                        echo json_encode(['error' => 'NOT_PENDING', 'message' => 'La solicitud ya no está pendiente.'], JSON_UNESCAPED_UNICODE);
                        exit;
                    }
                    $hasPriorDenial = !empty($co['nameChangeRequest']['hasDeniedBefore']) || ((int)($co['nameChangeRequest']['resubmissionCount'] ?? 0) > 0);
                    $rawLastFee = isset($co['nameChangeRequest']['lastFeePaid'])
                        ? (float)$co['nameChangeRequest']['lastFeePaid']
                        : ($hasPriorDenial ? 10.0 : (float)($co['nameChangeRequest']['feePaid'] ?? 50.0));
                    $refundStat = ($rawLastFee > 0.0) ? round(min($rawLastFee, 50.0), 2) : 0.0;
                    $ncrCancelTs = max($now, $prevNcrTs + 1);
                    if ($refundStat > 0.0) {
                        $txRefId = 'TX-STAT-REF-' . $ncrCancelTs . '-' . strtoupper(substr(md5(uniqid('', true)), 0, 5));
                        array_unshift($co['ledger'], [
                            'id' => $txRefId,
                            'tx_id' => $txRefId,
                            'date' => date('d/m/Y, H:i:s'),
                            'concept' => 'Reembolso Registro Mercantil — Retirada de Solicitud Pendiente (DOC_1)',
                            'dept' => 'REGISTRO_MERCANTIL',
                            'delta' => $refundStat,
                            'timestamp' => $ncrCancelTs,
                            'updatedAt' => $ncrCancelTs,
                            'final' => 0
                        ]);
                        $co['ledger'][0]['final'] = $calcBalance($co['ledger']);
                    }
                    $co['nameChangeRequest']['status'] = 'CANCELADO';
                    $co['nameChangeRequest']['lastFeePaid'] = 0.0;
                    $co['nameChangeRequest']['feePaid'] = max(0.0, round(((float)($co['nameChangeRequest']['feePaid'] ?? 0)) - $refundStat, 2));
                    $co['nameChangeRequest']['hasDeniedBefore'] = $hasPriorDenial;
                    $co['nameChangeRequest']['refundedAmount'] = $refundStat;
                    $co['nameChangeRequest']['resolvedAt'] = $ncrCancelTs;
                    $co['nameChangeRequest']['updatedAt'] = $ncrCancelTs;
                    if ($refundStat > 0.0) {
                        $refundLabel = number_format($refundStat, 2, '.', '');
                        pushCompanyNotificationServer(
                            $co,
                            'ALL',
                            "↩️ Modificación Estatutaria retirada antes de su resolución: reembolso de +{$refundLabel} €v abonado en cuenta.",
                            'info',
                            $now,
                            ['view' => 'resolutions']
                        );
                    }
                }
                break;

            case 'RESOLVE_NAME_CHANGE':
                if (!$isCoord) {
                    rollbackQuietly($pdo);
                    http_response_code(403);
                    echo json_encode(['error' => 'COORD_ONLY', 'message' => 'Solo Coordinación puede resolver cambios de denominación social.'], JSON_UNESCAPED_UNICODE);
                    exit;
                }
                if (!is_array($co['nameChangeRequest'] ?? null) || strtoupper((string)($co['nameChangeRequest']['status'] ?? '')) !== 'PENDIENTE') {
                    rollbackQuietly($pdo);
                    http_response_code(409);
                    echo json_encode(['error' => 'NAME_CHANGE_NOT_PENDING']);
                    exit;
                }
                $isApproved = !empty($inner['approved']);
                $prevNcrTs = (int)($co['nameChangeRequest']['updatedAt'] ?? 0);
                if ($isApproved) {
                    $officialName = trim((string)($inner['officialName'] ?? ''));
                    if (mb_strlen($officialName, 'UTF-8') < 3 || $officialName === 'Propuesta en Documento Drive') {
                        rollbackQuietly($pdo);
                        http_response_code(400);
                        echo json_encode(['error' => 'INVALID_OFFICIAL_NAME', 'message' => 'Debes escribir la nueva denominación social oficial (mínimo 3 caracteres).'], JSON_UNESCAPED_UNICODE);
                        exit;
                    }
                    $oldName = (string)($co['name'] ?? '');
                    $co['name'] = $officialName;
                    $co['nameUpdatedAt'] = $now;
                    $co['nameChangeRequest']['proposedName'] = $officialName;
                    $co['nameChangeRequest']['status'] = 'APROBADO';
                    $co['nameChangeRequest']['rejectReason'] = null;
                    $co['nameChangeRequest']['rejectionReason'] = null;
                    $co['nameChangeRequest']['lastFeePaid'] = 0.0;
                    $co['nameChangeRequest']['hasDeniedBefore'] = false;
                    $co['nameChangeRequest']['resubmissionCount'] = 0;
                    $co['nameChangeRequest']['resolvedAt'] = $now;
                    $co['nameChangeRequest']['updatedAt'] = max($now, $prevNcrTs + 1);
                    $co['previousNames'] = is_array($co['previousNames'] ?? null) ? $co['previousNames'] : [];
                    array_unshift($co['previousNames'], [
                        'oldName' => $oldName,
                        'newName' => $officialName,
                        'date' => date('d/m/Y')
                    ]);
                    pushCompanyNotificationServer(
                        $co,
                        'CEO',
                        "¡El Registro Mercantil ha aprobado vuestra nueva denominación social: \"{$officialName}\"!",
                        'success',
                        $now,
                        ['view' => 'resolutions']
                    );
                } else {
                    $customReason = trim((string)($inner['reason'] ?? 'Denegado por Registro Mercantil.'));
                    $co['nameChangeRequest']['status'] = 'RECHAZADO';
                    $co['nameChangeRequest']['rejectReason'] = $customReason;
                    $co['nameChangeRequest']['rejectionReason'] = $customReason;
                    $co['nameChangeRequest']['lastFeePaid'] = 0.0;
                    $co['nameChangeRequest']['hasDeniedBefore'] = true;
                    $co['nameChangeRequest']['resolvedAt'] = $now;
                    $co['nameChangeRequest']['updatedAt'] = max($now, $prevNcrTs + 1);
                    pushCompanyNotificationServer(
                        $co,
                        'CEO',
                        "El Registro Mercantil ha RECHAZADO la solicitud de cambio de denominación social. Motivo: {$customReason}. La tasa abonada no es reembolsable; volver a presentar costará 10 €v.",
                        'error',
                        $now,
                        ['view' => 'resolutions']
                    );
                }
                break;

            case 'FORCE_RENAME_STARTUP':
                if (!$isCoord) {
                    rollbackQuietly($pdo);
                    http_response_code(403);
                    echo json_encode(['error' => 'COORD_ONLY', 'message' => 'Solo Coordinación puede forzar el renombramiento de una startup.'], JSON_UNESCAPED_UNICODE);
                    exit;
                }
                $newName = trim((string)($inner['newName'] ?? ''));
                if (mb_strlen($newName, 'UTF-8') < 3) {
                    rollbackQuietly($pdo);
                    http_response_code(400);
                    echo json_encode(['error' => 'INVALID_NAME', 'message' => 'El nombre debe tener al menos 3 caracteres.'], JSON_UNESCAPED_UNICODE);
                    exit;
                }
                $oldName = (string)($co['name'] ?? '');
                $co['name'] = $newName;
                $co['nameUpdatedAt'] = $now;
                $co['previousNames'] = is_array($co['previousNames'] ?? null) ? $co['previousNames'] : [];
                array_unshift($co['previousNames'], [
                    'oldName' => $oldName,
                    'newName' => $newName,
                    'date' => date('d/m/Y')
                ]);
                if (is_array($co['nameChangeRequest'] ?? null) && strtoupper((string)($co['nameChangeRequest']['status'] ?? '')) === 'APROBADO') {
                    $co['nameChangeRequest']['proposedName'] = $newName;
                    $co['nameChangeRequest']['updatedAt'] = max($now, (int)($co['nameChangeRequest']['updatedAt'] ?? 0) + 1);
                }
                pushCompanyNotificationServer(
                    $co,
                    'CEO',
                    "Coordinación ha forzado el cambio de denominación social a \"{$newName}\".",
                    'warning',
                    $now,
                    ['view' => 'resolutions']
                );
                break;

            case 'SET_COMPANY_LOGO':
                $canEditBrandDocente = $isCoord || (!empty($isTeacherAdmin) && strtoupper(trim((string)($auth['role'] ?? ''))) === 'LYE');
                if (!$canEditBrandDocente) {
                    rollbackQuietly($pdo);
                    http_response_code(403);
                    echo json_encode(['error' => 'FORBIDDEN', 'message' => 'Solo Coordinación o el profesorado de LYE pueden gestionar la identidad oficial de una startup.'], JSON_UNESCAPED_UNICODE);
                    exit;
                }
                $hasLogoParam = array_key_exists('logoUrl', $inner);
                $clearLogo = !empty($inner['clearLogo']) || ($hasLogoParam && trim((string)$inner['logoUrl']) === '');
                $hasSloganParam = array_key_exists('slogan', $inner);
                if (!$hasLogoParam && !$clearLogo && !$hasSloganParam) {
                    rollbackQuietly($pdo);
                    http_response_code(400);
                    echo json_encode(['error' => 'INVALID_BRAND_PAYLOAD', 'message' => 'Debes indicar un logotipo o un eslogan para guardar.'], JSON_UNESCAPED_UNICODE);
                    exit;
                }
                $updatedParts = [];
                if ($hasLogoParam && trim((string)$inner['logoUrl']) !== '') {
                    $logoUrl = trim((string)$inner['logoUrl']);
                    if (stripos($logoUrl, 'data:image/') === 0) {
                        $savedMedia = saveDataUrlToMediaFile($logoUrl, 0);
                        if ($savedMedia) {
                            $logoUrl = $savedMedia;
                        }
                    }
                    $isSafeMedia = (bool)preg_match('#^/api/media/[a-f0-9]{16,40}\.(webp|jpg|jpeg|png|gif)$#i', $logoUrl);
                    $isSafeHttps = (bool)preg_match('/^https:\/\/\S+$/i', $logoUrl);
                    if (strlen($logoUrl) > 500 || (!$isSafeMedia && !$isSafeHttps)) {
                        rollbackQuietly($pdo);
                        http_response_code(400);
                        echo json_encode(['error' => 'INVALID_LOGO_URL', 'message' => 'El logotipo debe ser una imagen subida a CDMON (/api/media/...) o una URL https:// válida.'], JSON_UNESCAPED_UNICODE);
                        exit;
                    }
                    $co['logo'] = $logoUrl;
                    $co['logoUpdatedAt'] = $now;
                    if (is_array($co['brandApproval'] ?? null) && in_array(strtoupper((string)($co['brandApproval']['status'] ?? '')), ['PENDIENTE', 'PENDIENTE_CEO'], true)) {
                        $co['brandApproval']['pendingLogo'] = $logoUrl;
                        $co['brandApproval']['updatedAt'] = max($now, (int)($co['brandApproval']['updatedAt'] ?? 0) + 1);
                    }
                    $updatedParts[] = 'el logotipo';
                } elseif ($clearLogo) {
                    $co['logo'] = null;
                    $co['logoUpdatedAt'] = $now;
                    if (is_array($co['brandApproval'] ?? null) && in_array(strtoupper((string)($co['brandApproval']['status'] ?? '')), ['PENDIENTE', 'PENDIENTE_CEO'], true)) {
                        $co['brandApproval']['pendingLogo'] = null;
                        $co['brandApproval']['updatedAt'] = max($now, (int)($co['brandApproval']['updatedAt'] ?? 0) + 1);
                    }
                    $updatedParts[] = 'retirado el logotipo';
                }
                if ($hasSloganParam) {
                    $sloganVal = mb_substr(trim((string)$inner['slogan']), 0, 140, 'UTF-8');
                    $co['slogan'] = $sloganVal;
                    if (is_array($co['brandApproval'] ?? null) && in_array(strtoupper((string)($co['brandApproval']['status'] ?? '')), ['PENDIENTE', 'PENDIENTE_CEO'], true)) {
                        $co['brandApproval']['pendingSlogan'] = $sloganVal;
                        $co['brandApproval']['updatedAt'] = max($now, (int)($co['brandApproval']['updatedAt'] ?? 0) + 1);
                    }
                    $updatedParts[] = 'el eslogan';
                }
                $actorBrandLabel = $isCoord ? 'Coordinación' : 'El profesorado de LYE';
                $brandNotifMsg = $clearLogo && !$hasSloganParam
                    ? '🖼️ ' . $actorBrandLabel . ' ha retirado el logotipo actual de tu startup.'
                    : '🖼️ ' . $actorBrandLabel . ' ha actualizado ' . implode(' y ', $updatedParts) . ' oficial de tu startup.';
                pushCompanyNotificationServer(
                    $co,
                    'ALL',
                    $brandNotifMsg,
                    'info',
                    $now,
                    ['view' => 'brand']
                );
                break;

            default:
                rollbackQuietly($pdo);
                http_response_code(400);
                echo json_encode(['error' => 'UNKNOWN_ACTION', 'action' => $action]);
                exit;
        }

        $co['balance'] = $calcBalance($co['ledger']);
        $co['updatedAt'] = $now;
        if ($action === 'ASSIGN_SPONSOR') {
            $tmpImgSt = ['companies' => [$cid => $co]];
            externalizeBase64ImagesInState($tmpImgSt);
            $co = $tmpImgSt['companies'][$cid];
        }
        stripDangerousUrlsRecursive($co);

        $autoSettledContracts = [];
        $contractTriggers = ['ASSIGN_SPONSOR', 'CEO_REVIEW_DELIVERABLE', 'SUBMIT_DELIVERABLE', 'REVIEW_AI_PROMPT', 'VERIFY_FLIGHT', 'SAVE_GRADE', 'GRADE_MKT_ACTION', 'SIGN_CONTRACT', 'ASSIGN_CONTRACT_COORD'];
        if (in_array($action, $contractTriggers, true) && !empty($co['contracts']) && is_array($co['contracts'])) {
            $hasOpenContract = false;
            foreach ($co['contracts'] as $cCheckRow) {
                if (is_array($cCheckRow) && !empty($cCheckRow['contractId']) && strtoupper(trim((string)($cCheckRow['status'] ?? 'EN_CURSO'))) === 'EN_CURSO' && empty($cCheckRow['settledAt'])) {
                    $hasOpenContract = true;
                    break;
                }
            }
            if ($hasOpenContract) {
                $stCtrStmt = $pdo->query("SELECT data FROM state WHERE id = 'current'");
                $stCtrRow = $stCtrStmt ? $stCtrStmt->fetch() : null;
                if ($stCtrStmt) $stCtrStmt->closeCursor();
                $ctrFullState = ($stCtrRow && !empty($stCtrRow['data'])) ? json_decode($stCtrRow['data'], true) : [];
                if (!is_array($ctrFullState)) $ctrFullState = [];
                $ctrConfig = is_array($ctrFullState['config'] ?? null) ? $ctrFullState['config'] : (is_array($actionStateCtx['config'] ?? null) ? $actionStateCtx['config'] : []);
                $autoSettledContracts = autoSettleEligibleContractsServer($co, (string)$cid, $ctrFullState, $ctrConfig, $now, $calcBalance);
            }
        }

        $unlockedAchievements = [];
        $stolenAchievements = [];
        $evalTriggers = ['VERIFY_FLIGHT', 'GRADE_MKT_ACTION', 'REGISTER_AI_PROMPT', 'INVALIDATE_AI_PROMPT', 'REVIEW_AI_PROMPT', 'SUBMIT_DELIVERABLE', 'CEO_REVIEW_DELIVERABLE', 'DOCENTE_REVIEW_DELIVERABLE', 'SAVE_GRADE', 'CREATE_B2C_ORDER', 'APPROVE_B2C_ORDER', 'REJECT_B2C_ORDER', 'SIGN_CONTRACT', 'SETTLE_CONTRACT', 'ASSIGN_SPONSOR', 'APPROVE_MKT_CAMPAIGN', 'REJECT_MKT_CAMPAIGN', 'EXECUTE_PURCHASE', 'EXECUTE_PHYSICAL_ORDER', 'RECORD_REAL_SPEND', 'UPDATE_MARKETING', 'UPDATE_CART', 'UPDATE_BOM', 'SUBMIT_BRAND_PROPOSAL', 'ENDORSE_BRAND_PROPOSAL', 'RETURN_BRAND_PROPOSAL', 'COORDINATOR_DECIDE_BRAND', 'ISSUE_SANCTION', 'REQUEST_SANCTION_WITHDRAWAL', 'REVOKE_SANCTION', 'REVOKE_CONTRACT_PENALTY', 'RESOLVE_HR_REPORT', 'SUBMIT_HR_REPORT', 'REQUEST_LAUNCH_LICENSE', 'RESOLVE_LAUNCH_LICENSE', 'REQUEST_NAME_CHANGE', 'VOTE_MOTION', 'REQUEST_AUX_ROLE'];
        $fullStateSaved = false;

        if (in_array($action, $evalTriggers, true)) {
            $medalsModeCheck = strtolower(trim((string)($pdo->query("SELECT COALESCE(json_extract(data, '$.config.featureFlags.medals'), 'off') FROM state WHERE id = 'current'")->fetchColumn() ?: 'off')));
            $shouldDecodeState = ($medalsModeCheck === 'all') || ($medalsModeCheck === 'test' && isTestCompanyArr($co, $cid));
            if ($shouldDecodeState) {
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
                $recordHistChanged = !empty($evalRes['recordHistoryChanged']);
                $co = $fullState['companies'][$cid];

                $otherModifiedCids = [];
                foreach (($evalRes['modifiedCompanyIds'] ?? []) as $chkMCid) {
                    if ((string)$chkMCid !== (string)$cid) {
                        $otherModifiedCids[(string)$chkMCid] = true;
                    }
                }
                if (!empty($evalRes['modifiedCompanyIds']) || !empty($stolenAchievements) || $recordHistChanged) {
                    $extraCoStmt = $pdo->prepare("
                        INSERT OR REPLACE INTO company_state (company_id, data, version, updated_at)
                        VALUES (:cid, :data, MAX(COALESCE((SELECT version FROM company_state WHERE company_id = :cid), 0) + 1, :gver), :upd)
                    ");
                    $nextGVerMedal = (int)($fullState['version'] ?? 0) + 1;
                    foreach (array_keys($otherModifiedCids) as $mCid) {
                        if (isset($fullState['companies'][$mCid]) && is_array($fullState['companies'][$mCid])) {
                            $extraCoStmt->execute([
                                ':cid' => $mCid,
                                ':data' => json_encode($fullState['companies'][$mCid], JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES),
                                ':gver' => $nextGVerMedal,
                                ':upd' => $now
                            ]);
                        }
                    }
                    if (!empty($otherModifiedCids) || !empty($stolenAchievements) || $recordHistChanged) {
                        $fullState['version'] = $nextGVerMedal;
                        $fullState['lastUpdated'] = $now;
                        $fullState['sharedUpdatedAt'] = $now;
                        $pdo->prepare("UPDATE state SET data = :d, updated_at = CURRENT_TIMESTAMP WHERE id = 'current'")
                            ->execute([':d' => json_encode($fullState, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES)]);
                        syncStateMeta($pdo, $fullState);
                        $fullStateSaved = true;
                    }
                }
            }
        }

        $gMetaPre = readStateMeta($pdo);
        $newVersion = max($version + 1, (int)$gMetaPre['version'] + ($fullStateSaved ? 0 : 1));
        $bumpSharedAct = in_array($action, ['VERIFY_FLIGHT', 'SAVE_GRADE', 'SETTLE_CONTRACT', 'ASSIGN_SPONSOR', 'ENDORSE_BRAND_PROPOSAL', 'COORDINATOR_DECIDE_BRAND', 'GRADE_MKT_ACTION', 'DOCENTE_REVIEW_DELIVERABLE', 'CEO_DELIVER_TO_TEACHER', 'ISSUE_SANCTION', 'REQUEST_SANCTION_WITHDRAWAL', 'REVOKE_SANCTION', 'REJECT_SANCTION_WITHDRAWAL', 'REVOKE_CONTRACT_PENALTY', 'REVIEW_AI_PROMPT', 'SUBMIT_HR_REPORT', 'WARN_HR_REPORT', 'RESOLVE_HR_REPORT', 'REQUEST_LAUNCH_LICENSE', 'RESOLVE_LAUNCH_LICENSE', 'REQUEST_NAME_CHANGE', 'CANCEL_NAME_CHANGE', 'RESOLVE_NAME_CHANGE', 'FORCE_RENAME_STARTUP', 'SET_COMPANY_LOGO'], true) || !empty($autoSettledContracts);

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
                $syncStmt = $pdo->prepare(
                    $bumpSharedAct
                        ? "UPDATE state SET data = json_set(data, '$.\"companies\".\"' || :cid || '\"', json(:co_json), '$.version', COALESCE(json_extract(data, '$.version'), 0) + 1, '$.lastUpdated', :lu, '$.sharedUpdatedAt', :su) WHERE id = 'current'"
                        : "UPDATE state SET data = json_set(data, '$.\"companies\".\"' || :cid || '\"', json(:co_json), '$.version', COALESCE(json_extract(data, '$.version'), 0) + 1, '$.lastUpdated', :lu) WHERE id = 'current'"
                );
                $syncParams = [
                    ':cid' => $cid,
                    ':co_json' => $coJsonEncoded,
                    ':lu' => $now
                ];
                if ($bumpSharedAct) $syncParams[':su'] = $now;
                $syncStmt->execute($syncParams);
                try {
                    $metaUpdSql = $bumpSharedAct
                        ? "UPDATE state_meta SET version = COALESCE(version, 0) + 1, last_updated = :lu, shared_updated_at = :su WHERE id = 'current'"
                        : "UPDATE state_meta SET version = COALESCE(version, 0) + 1, last_updated = :lu WHERE id = 'current'";
                    $metaUpdParams = [':lu' => $now];
                    if ($bumpSharedAct) $metaUpdParams[':su'] = $now;
                    $pdo->prepare($metaUpdSql)->execute($metaUpdParams);
                } catch (\Throwable $e) {}
            } else {
                $stRowStmt = $pdo->query("SELECT data FROM state WHERE id = 'current'");
                $stRow = $stRowStmt ? $stRowStmt->fetch() : null;
                if ($stRowStmt) $stRowStmt->closeCursor();
                $stArr = ($stRow && !empty($stRow['data'])) ? json_decode($stRow['data'], true) : [];
                if (!is_array($stArr)) $stArr = [];
                $stArr['companies'] = is_array($stArr['companies'] ?? null) ? $stArr['companies'] : [];
                $stArr['companies'][$cid] = $co;
                $stArr['version'] = (int)($stArr['version'] ?? 0) + 1;
                $stArr['lastUpdated'] = $now;
                if ($bumpSharedAct) $stArr['sharedUpdatedAt'] = $now;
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
            'stolenAchievements' => $stolenAchievements,
            'autoSettledContracts' => $autoSettledContracts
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
            $payload = decodeJsonArray($rawInput);
            $isStudentModOnly = !empty($authMod['isStudent']) && empty($authMod['isAdmin']) && empty($authMod['isCoordinator']);
            $rawOffending = (string)($payload['offending_text'] ?? '');
            $rawMatched = (string)($payload['matched_term'] ?? '');
            $safeSliceMod = function (string $s, int $len): string {
                return function_exists('mb_substr') ? mb_substr($s, 0, $len, 'UTF-8') : substr($s, 0, $len);
            };
            $record = [
                'id' => 'MOD-' . round(microtime(true) * 1000),
                'team_id' => $isStudentModOnly ? (string)($authMod['coId'] ?? 'UNKNOWN') : (string)($payload['team_id'] ?? ($authMod['coId'] ?? 'UNKNOWN')),
                'student_alias' => $isStudentModOnly ? (string)($authMod['role'] ?? 'ESTUDIANTE') : (string)($payload['student_alias'] ?? ($authMod['role'] ?? 'ESTUDIANTE')),
                'offending_text' => $safeSliceMod($rawOffending, 500),
                'matched_term' => $safeSliceMod($rawMatched, 120),
                'timestamp' => $isStudentModOnly ? date('c') : (string)($payload['timestamp'] ?? date('c'))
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
            if (empty($authMod['isCoordinator'])) {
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
        $stmt->closeCursor();
        if (!$row) {
            rollbackQuietly($pdo);
            http_response_code(404);
            echo json_encode(['error' => 'State not found']);
            exit;
        }

        $currentState = decodeJsonArray((string)($row['data'] ?? ''));
        $serverVersion = (int)($currentState['version'] ?? 1);

        if ($method === 'PATCH') {
            $body = decodeJsonArray($rawInput);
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

            if (!isset($currentState['catalog']) || !is_array($currentState['catalog'])) {
                $currentState['catalog'] = [];
            }
            $catalog = &$currentState['catalog'];
            $itemIndex = -1;
            foreach ($catalog as $idx => $item) {
                if (is_array($item) && (string)($item['id'] ?? '') === (string)$targetId) {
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

            $changes = is_array($body['changes'] ?? null) ? $body['changes'] : [];
            unset($changes['id']);
            if (isset($body['price']) && !isset($changes['price'])) $changes['price'] = (float)$body['price'];
            if (isset($body['name']) && !isset($changes['name'])) $changes['name'] = (string)$body['name'];
            if (isset($body['stock']) && !isset($changes['stock'])) $changes['stock'] = (int)$body['stock'];

            if (array_key_exists('price', $changes) && (!is_numeric($changes['price']) || !is_finite((float)$changes['price']) || (float)$changes['price'] < 0)) {
                rollbackQuietly($pdo);
                http_response_code(400);
                echo json_encode(['error' => 'INVALID_PRICE', 'message' => 'El precio del catálogo no puede ser negativo ni inválido.'], JSON_UNESCAPED_UNICODE);
                exit;
            }
            if (array_key_exists('stock', $changes) && (!is_numeric($changes['stock']) || (int)$changes['stock'] < 0)) {
                rollbackQuietly($pdo);
                http_response_code(400);
                echo json_encode(['error' => 'INVALID_STOCK', 'message' => 'El stock del catálogo no puede ser negativo.'], JSON_UNESCAPED_UNICODE);
                exit;
            }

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
            $body = decodeJsonArray($rawInput);
            $clientVersion = $body['version'] ?? ($_GET['version'] ?? null);
            $force = !empty($body['force']) || (($_GET['force'] ?? '') === 'true');

            if (!is_numeric($clientVersion)) {
                rollbackQuietly($pdo);
                http_response_code(400);
                echo json_encode(['error' => 'Falta parámetro version']);
                exit;
            }

            if (!isset($currentState['catalog']) || !is_array($currentState['catalog'])) {
                $currentState['catalog'] = [];
            }
            $catalog = &$currentState['catalog'];
            $itemIndex = -1;
            foreach ($catalog as $idx => $item) {
                if (is_array($item) && (string)($item['id'] ?? '') === (string)$targetId) {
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
        $stmt->closeCursor();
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
                'sandbox_phase2' => 'TEST-2222',
                'sandbox_phase3' => 'TEST-3333',
                'sandbox_phase4' => 'TEST-4444',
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
                if (!is_array($co)) continue;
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
                    if (($r !== 'AUXILIAR' || isBuiltinSandboxCid((string)$cid)) && (empty($rPin) || $rPin === 'PROTECTED')) {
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
                if (!empty($currentState['companies']) && is_array($currentState['companies'])) {
                    $credSyncStmt = $pdo->prepare("INSERT OR REPLACE INTO company_state (company_id, data, version, updated_at) VALUES (:cid, :data, MAX(COALESCE((SELECT version FROM company_state WHERE company_id = :cid), 0) + 1, :gver), :upd)");
                    foreach ($currentState['companies'] as $cMutCid => $cMutCo) {
                        if (!is_array($cMutCo)) continue;
                        $credSyncStmt->execute([
                            ':cid' => (string)$cMutCid,
                            ':data' => json_encode($cMutCo, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES),
                            ':gver' => (int)$currentState['version'],
                            ':upd' => $now
                        ]);
                    }
                }
            }
            commitTx($pdo);

            $currentVersion = $currentState['version'] ?? 1;
            header('Cache-Control: private, no-cache');
            echo json_encode([
                'teachers' => $teachers,
                'companies' => $companies,
                'version' => $currentVersion
            ], JSON_UNESCAPED_UNICODE);
            exit;
        }

        if ($method === 'PATCH') {
            $body = decodeJsonArray($rawInput);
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
                    $csChkStmt = $pdo->prepare("SELECT data FROM company_state WHERE company_id = :cid");
                    $csChkStmt->execute([':cid' => $id]);
                    $csChkRow = $csChkStmt->fetch();
                    $csChkStmt->closeCursor();
                    $csChkDec = ($csChkRow && !empty($csChkRow['data'])) ? json_decode($csChkRow['data'], true) : null;
                    if (is_array($csChkDec)) {
                        $currentState['companies'][$id] = $csChkDec;
                    } else {
                        rollbackQuietly($pdo);
                        http_response_code(404);
                        echo json_encode(['error' => 'COMPANY_NOT_FOUND', 'message' => 'La startup no existe en el servidor. Sincroniza antes de asignar credenciales.'], JSON_UNESCAPED_UNICODE);
                        exit;
                    }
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
                        data = json_remove(
                            json_set(
                                data,
                                '$.authVault', json(:vlt),
                                '$.roles', json(:rls),
                                '$.auxRoleDept', :ard,
                                '$.auxRoleRequest', json(:arr),
                                '$.authUpdatedAt', :au,
                                '$.updatedAt', :up
                            ),
                            '$.accessCode'
                        )
                    WHERE company_id = :cid
                ");
                $upCoStmt->execute([
                    ':ver' => (int)$currentState['version'],
                    ':upsql' => $now,
                    ':vlt' => json_encode($upCo['authVault'] ?? [], JSON_UNESCAPED_UNICODE),
                    ':rls' => json_encode($upCo['roles'] ?? new \stdClass(), JSON_UNESCAPED_UNICODE),
                    ':ard' => $upCo['auxRoleDept'] ?? null,
                    ':arr' => json_encode($upCo['auxRoleRequest'] ?? ['status' => 'INACTIVO', 'dept' => '', 'pin' => '', 'updatedAt' => $now], JSON_UNESCAPED_UNICODE),
                    ':au' => $coAuthStamp,
                    ':up' => $now,
                    ':cid' => $id
                ]);
            }
            commitTx($pdo);

            $credResp = ['success' => true, 'newVersion' => $currentState['version']];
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

            $resetBody = decodeJsonArray($rawInput);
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
            $stmt->closeCursor();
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
                if (!is_array($co)) continue;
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
                if (isset($co['authVault']['roles']['AUXILIAR']) && !isBuiltinSandboxCid((string)$cid)) {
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
                $co['dividendHistory'] = new \stdClass();
                $co['contractWindowOverrides'] = new \stdClass();
                $co['previousNames'] = [];
                unset($co['cardMetrics']);
                $co['bom'] = [];
                $co['deletedFlightTestIds'] = [];
                $co['achievements'] = new \stdClass();
                $co['medalsCount'] = 0;
                $co['duelWins'] = 0;
                $co['achievementsRadar'] = [];
                $co['loginStats'] = ['totalLogins' => 0, 'roles' => new \stdClass()];
                $co['brandApproval'] = [
                    'status' => 'APROBADO',
                    'pendingLogo' => null,
                    'pendingSlogan' => '',
                    'feedback' => '',
                    'updatedAt' => 0
                ];
                $co['resetAt'] = $now;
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
            $currentState['dividendHistory'] = new \stdClass();
            $currentState['duels'] = normalizeDuelsStateServer([]);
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
            $currentState['sharedUpdatedAt'] = $now;

            $saveStmt = $pdo->prepare("UPDATE state SET data = :data, updated_at = CURRENT_TIMESTAMP WHERE id = 'current'");
            $saveStmt->execute([':data' => json_encode($currentState, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES)]);
            syncStateMeta($pdo, $currentState);

            $pdo->exec("DELETE FROM company_state");
            $pdo->exec("DELETE FROM news_views");
            foreach (['orbita_reads', 'bitacora_ia_urls', 'vip_access_log', 'moderation_alerts'] as $optTbl) {
                try {
                    $pdo->exec("DELETE FROM {$optTbl}");
                } catch (\Throwable $e) {}
            }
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
    // E1a. ENDPOINT ATÓMICO: /api/admin/reconcile-contracts (Solo Coordinación)
    // -------------------------------------------------------------------------
    if ($endpoint === 'admin/reconcile-contracts') {
        if ($method === 'OPTIONS') { http_response_code(200); exit; }
        if ($method !== 'POST') {
            http_response_code(405);
            echo json_encode(['error' => 'Method Not Allowed']);
            exit;
        }
        $auth = verifySession($pdo);
        if (empty($auth['isCoordinator'])) {
            http_response_code(403);
            echo json_encode(['error' => 'COORD_ONLY', 'message' => 'Solo Coordinación puede revisar y liquidar contratos automáticamente.'], JSON_UNESCAPED_UNICODE);
            exit;
        }
        $body = decodeJsonArray($rawInput);
        $classFilter = strtoupper(trim((string)($body['classFilter'] ?? 'ALL')));

        beginImmediateTx($pdo);
        $stmt = $pdo->query("SELECT data FROM state WHERE id = 'current'");
        $row = $stmt ? $stmt->fetch() : null;
        if ($stmt) $stmt->closeCursor();
        $currentState = $row ? json_decode($row['data'], true) : [];
        if (!is_array($currentState)) $currentState = [];
        $currentState['companies'] = is_array($currentState['companies'] ?? null) ? $currentState['companies'] : [];

        try {
            $csStmt = $pdo->query("SELECT company_id, data FROM company_state");
            if ($csStmt) {
                $dismIds = is_array($currentState['dismissedNotificationIds'] ?? null) ? $currentState['dismissedNotificationIds'] : [];
                $recHist = is_array($currentState['recordHistory'] ?? null) ? $currentState['recordHistory'] : [];
                while ($csRow = $csStmt->fetch()) {
                    $csCid = (string)($csRow['company_id'] ?? '');
                    if ($csCid === '' || empty($csRow['data']) || !isset($currentState['companies'][$csCid]) || !is_array($currentState['companies'][$csCid])) continue;
                    $csCo = json_decode($csRow['data'], true);
                    if (is_array($csCo)) {
                        $currentState['companies'][$csCid] = reconcileCompanyFromStateToCompanyState(
                            $currentState['companies'][$csCid],
                            $csCo,
                            $dismIds,
                            $recHist,
                            $csCid,
                            true,
                            $currentState
                        );
                    }
                }
                $csStmt->closeCursor();
            }
        } catch (\Throwable $e) {
            error_log('[MARS-KET] reconcile-contracts company_state merge error: ' . $e->getMessage());
        }

        $nowMs = (int)round(microtime(true) * 1000);
        $ctrCfg = is_array($currentState['config'] ?? null) ? $currentState['config'] : [];
        $checkedCompanies = 0;
        $allSettled = [];
        $gMeta = readStateMeta($pdo);
        $nextVer = (int)($gMeta['version'] ?? ($currentState['version'] ?? 1)) + 1;

        $coSaveStmt = $pdo->prepare("
            INSERT OR REPLACE INTO company_state (company_id, data, version, updated_at)
            VALUES (:cid, :data, MAX(COALESCE((SELECT version FROM company_state WHERE company_id = :cid), 0) + 1, :ver), :upd)
        ");

        foreach ($currentState['companies'] as $cId => &$cObj) {
            if (!is_array($cObj)) continue;
            $coCls = strtoupper(trim((string)($cObj['classGroup'] ?? 'A')));
            $isTestCo = isTestCompanyArr($cObj, (string)$cId);
            if ($classFilter !== 'ALL') {
                if ($classFilter === 'TEST') {
                    if (!$isTestCo) continue;
                } else {
                    if ($isTestCo || $coCls !== $classFilter) continue;
                }
            }
            $checkedCompanies++;
            $calcBalFn = function (array $lArr) use ($cObj): float {
                $b = (isset($cObj['initialBalance']) && is_numeric($cObj['initialBalance'])) ? (float)$cObj['initialBalance'] : 2400.0;
                $delSet = array_flip(is_array($cObj['deletedLedgerTxIds'] ?? null) ? array_map('strval', $cObj['deletedLedgerTxIds']) : []);
                $seen = [];
                foreach ($lArr as $tx) {
                    if (!is_array($tx)) continue;
                    $idK = (string)($tx['id'] ?? $tx['tx_id'] ?? '');
                    if ($idK !== '' && (isset($delSet[$idK]) || isset($seen[$idK]))) continue;
                    if ($idK !== '') $seen[$idK] = true;
                    $b += (float)($tx['delta'] ?? 0);
                }
                return round($b, 2);
            };
            $settledCo = autoSettleEligibleContractsServer($cObj, (string)$cId, $currentState, $ctrCfg, $nowMs, $calcBalFn);
            if (!empty($settledCo)) {
                $cObj['updatedAt'] = $nowMs;
                $coSaveStmt->execute([
                    ':cid' => (string)$cId,
                    ':data' => json_encode($cObj, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES),
                    ':ver' => $nextVer,
                    ':upd' => $nowMs
                ]);
                foreach ($settledCo as $sItem) {
                    $allSettled[] = $sItem;
                }
            }
        }
        unset($cObj);

        if (!empty($allSettled)) {
            $currentState['version'] = $nextVer;
            $currentState['lastUpdated'] = $nowMs;
            $currentState['sharedUpdatedAt'] = $nowMs;
            $pdo->prepare("UPDATE state SET data = :d, updated_at = CURRENT_TIMESTAMP WHERE id = 'current'")
                ->execute([':d' => json_encode($currentState, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES)]);
            syncStateMeta($pdo, $currentState);
        }
        commitTx($pdo);

        echo json_encode([
            'success' => true,
            'checkedCompanies' => $checkedCompanies,
            'settledCount' => count($allSettled),
            'settled' => $allSettled
        ], JSON_UNESCAPED_UNICODE);
        exit;
    }

    // -------------------------------------------------------------------------
    // E1c. ENDPOINT ATÓMICO: POST /api/admin/duels (Solo Coordinación)
    // -------------------------------------------------------------------------
    if ($endpoint === 'admin/duels') {
        if ($method === 'OPTIONS') { http_response_code(200); exit; }
        if ($method !== 'POST') {
            http_response_code(405);
            echo json_encode(['error' => 'Method Not Allowed']);
            exit;
        }
        $auth = verifySession($pdo);
        if (empty($auth['isCoordinator'])) {
            http_response_code(403);
            echo json_encode(['error' => 'COORD_ONLY', 'message' => 'Solo Coordinación puede gestionar los Duelos Generales.'], JSON_UNESCAPED_UNICODE);
            exit;
        }
        $body = decodeJsonArray($rawInput);
        $dAction = strtoupper(trim((string)($body['action'] ?? '')));
        $nowMs = (int)round(microtime(true) * 1000);
        $nowIso = getMadridDateTime($nowMs)->format('c');

        beginImmediateTx($pdo);
        $stmt = $pdo->query("SELECT data FROM state WHERE id = 'current'");
        $row = $stmt ? $stmt->fetch() : null;
        if ($stmt) $stmt->closeCursor();
        $currentState = $row ? json_decode($row['data'], true) : [];
        if (!is_array($currentState)) $currentState = [];
        if (!isset($currentState['config']) || !is_array($currentState['config'])) $currentState['config'] = [];
        $currentState['duels'] = normalizeDuelsStateServer($currentState['duels'] ?? []);
        $currentState['config']['duelWindows'] = normalizeDuelWindowsServer($currentState['config']['duelWindows'] ?? []);

        // Reconciliar company_state antes de operar sobre duelos
        if (!empty($currentState['companies']) && is_array($currentState['companies'])) {
            $csStmt = $pdo->query("SELECT company_id, data FROM company_state");
            if ($csStmt) {
                $dismIds = is_array($currentState['dismissedNotificationIds'] ?? null) ? $currentState['dismissedNotificationIds'] : [];
                $recHist = is_array($currentState['recordHistory'] ?? null) ? $currentState['recordHistory'] : [];
                while ($csRow = $csStmt->fetch()) {
                    $csCid = (string)($csRow['company_id'] ?? '');
                    if ($csCid === '' || empty($csRow['data']) || !isset($currentState['companies'][$csCid]) || !is_array($currentState['companies'][$csCid])) continue;
                    $csCo = json_decode($csRow['data'], true);
                    if (!is_array($csCo)) continue;
                    $currentState['companies'][$csCid] = reconcileCompanyFromStateToCompanyState(
                        $currentState['companies'][$csCid],
                        $csCo,
                        $dismIds,
                        $recHist,
                        $csCid,
                        true,
                        $currentState
                    );
                }
                $csStmt->closeCursor();
            }
        }

        $modifiedCompanyIds = [];
        $responseExtra = [];

        if ($dAction === 'UPDATE_DUEL_CONFIG') {
            $currentState['config']['duelWindows'] = normalizeDuelWindowsServer($body['duelWindows'] ?? []);
            $currentState['config']['duelWindowsUpdatedAt'] = $nowMs;
            $currentState['config']['updatedAt'] = $nowMs;
            $responseExtra['duelWindows'] = $currentState['config']['duelWindows'];
        } elseif ($dAction === 'OPEN_DUEL_WINDOW') {
            $scope = strtolower(trim((string)($body['scope'] ?? 'promo')));
            if (!in_array($scope, ['promo', 'test'], true)) {
                rollbackQuietly($pdo);
                http_response_code(400);
                echo json_encode(['error' => 'INVALID_SCOPE', 'message' => 'Ámbito no válido (promo o test).'], JSON_UNESCAPED_UNICODE);
                exit;
            }
            if (!isDuelFeatureEnabledForScopeServer($currentState, $scope)) {
                rollbackQuietly($pdo);
                http_response_code(409);
                echo json_encode(['error' => 'DUELS_DISABLED_FOR_SCOPE', 'message' => 'Activa primero el interruptor de Duelos para este ámbito.'], JSON_UNESCAPED_UNICODE);
                exit;
            }
            $scopeWindows = $currentState['duels']['scopes'][$scope]['windows'] ?? [];
            foreach ($scopeWindows as $ew) {
                $ewSt = strtoupper((string)($ew['status'] ?? ''));
                if ($ewSt === 'OPEN' || $ewSt === 'PENDING_SETTLEMENT') {
                    rollbackQuietly($pdo);
                    http_response_code(409);
                    echo json_encode(['error' => 'WINDOW_ALREADY_OPEN', 'message' => 'Ya hay una ventana de duelo abierta en este ámbito. Ciérrala antes de abrir otra.'], JSON_UNESCAPED_UNICODE);
                    exit;
                }
            }
            $slotId = strtolower(trim((string)($body['slotId'] ?? 'w1')));
            $slotDef = null;
            foreach ($currentState['config']['duelWindows'] as $dw) {
                if ((string)($dw['id'] ?? '') === $slotId) {
                    $slotDef = $dw;
                    break;
                }
            }
            if (!$slotDef) {
                rollbackQuietly($pdo);
                http_response_code(400);
                echo json_encode(['error' => 'INVALID_SLOT', 'message' => 'Ventana de calendario no válida.'], JSON_UNESCAPED_UNICODE);
                exit;
            }
            if (!empty($slotDef['optional']) && empty($slotDef['enabled'])) {
                rollbackQuietly($pdo);
                http_response_code(409);
                echo json_encode(['error' => 'OPTIONAL_WINDOW_DISABLED', 'message' => 'Activa primero la Ventana 3 opcional en la configuración de Duelos.'], JSON_UNESCAPED_UNICODE);
                exit;
            }
            $windowId = 'duel_' . $scope . '_' . $slotId;
            foreach ($scopeWindows as $ew) {
                if ((string)($ew['id'] ?? '') === $windowId) {
                    rollbackQuietly($pdo);
                    http_response_code(409);
                    echo json_encode(['error' => 'WINDOW_ALREADY_EXISTS', 'message' => 'Esta ventana ya fue abierta o liquidada en este ámbito.'], JSON_UNESCAPED_UNICODE);
                    exit;
                }
            }

            $cardMetrics = computeAllCardMetricsServer($pdo, $currentState);
            $deletedIds = is_array($currentState['deletedCompanyIds'] ?? null) ? $currentState['deletedCompanyIds'] : [];
            $isTestScope = ($scope === 'test');
            $settledPrev = array_values(array_filter($scopeWindows, fn($w) => is_array($w) && strtoupper((string)($w['status'] ?? '')) === 'SETTLED'));
            if (!empty($settledPrev)) {
                usort($settledPrev, fn($a, $b) => ((int)($b['settledAt'] ?? 0)) <=> ((int)($a['settledAt'] ?? 0)));
                $groups = computeNextDuelGroupsFromSettledServer($settledPrev[0], $currentState['companies'] ?? [], $cardMetrics, $isTestScope, $deletedIds);
            } else {
                $groups = computeDuelGroupsInitialServer($currentState['companies'] ?? [], $cardMetrics, $isTestScope, $deletedIds);
            }
            if (empty($groups)) {
                rollbackQuietly($pdo);
                http_response_code(409);
                echo json_encode(['error' => 'NO_COMPANIES', 'message' => 'No hay empresas activas disponibles para abrir este duelo.'], JSON_UNESCAPED_UNICODE);
                exit;
            }

            $snapshots = [];
            foreach ($groups as $g) {
                foreach (($g['memberIds'] ?? []) as $mid) {
                    $mStr = (string)$mid;
                    if ($mStr === '' || $mStr === 'AEE_INDEX_VIRTUAL') continue;
                    if (!isset($currentState['companies'][$mStr]) || !is_array($currentState['companies'][$mStr])) continue;
                    $snapshots[$mStr] = captureDuelSnapshotForCompanyServer($currentState['companies'][$mStr], $mStr, $currentState, $cardMetrics);
                }
            }

            $newWin = [
                'id' => $windowId,
                'scope' => $scope,
                'slotId' => $slotId,
                'label' => (string)$slotDef['label'],
                'themeKey' => (string)$slotDef['themeKey'],
                'optional' => !empty($slotDef['optional']),
                'status' => 'OPEN',
                'opensAt' => (string)$slotDef['opensAt'],
                'endsAt' => (string)$slotDef['endsAt'],
                'settledAt' => null,
                'groups' => $groups,
                'snapshots' => $snapshots,
                'results' => new \stdClass()
            ];
            $currentState['duels']['scopes'][$scope]['windows'][] = $newWin;
            $currentState['duels']['scopes'][$scope]['activeWindowId'] = $windowId;
            $responseExtra['windowId'] = $windowId;
            $responseExtra['scope'] = $scope;
            $responseExtra['groupsCount'] = count($groups);
        } elseif ($dAction === 'EXTEND_DUEL_WINDOW') {
            $scope = strtolower(trim((string)($body['scope'] ?? 'promo')));
            $windowId = trim((string)($body['windowId'] ?? ''));
            $addHours = (int)($body['addHours'] ?? 24);
            if (!in_array($scope, ['promo', 'test'], true) || !in_array($addHours, [24, 48], true) || $windowId === '') {
                rollbackQuietly($pdo);
                http_response_code(400);
                echo json_encode(['error' => 'INVALID_EXTEND_PARAMS', 'message' => 'Parámetros de prórroga no válidos (+24 h o +48 h).'], JSON_UNESCAPED_UNICODE);
                exit;
            }
            $found = false;
            foreach ($currentState['duels']['scopes'][$scope]['windows'] as &$wRef) {
                if ((string)($wRef['id'] ?? '') !== $windowId) continue;
                if (strtoupper((string)($wRef['status'] ?? '')) !== 'OPEN') {
                    rollbackQuietly($pdo);
                    http_response_code(409);
                    echo json_encode(['error' => 'WINDOW_NOT_OPEN', 'message' => 'Solo se puede prorrogar una ventana abierta.'], JSON_UNESCAPED_UNICODE);
                    exit;
                }
                $curEndMs = parseDuelMadridToMsServer((string)($wRef['endsAt'] ?? ''));
                $baseMs = max($curEndMs, $nowMs);
                $newEndIso = getMadridDateTime($baseMs + ($addHours * 3600 * 1000))->format('Y-m-d\TH:i');
                $wRef['endsAt'] = $newEndIso;
                $responseExtra['endsAt'] = $newEndIso;
                $found = true;
                break;
            }
            unset($wRef);
            if (!$found) {
                rollbackQuietly($pdo);
                http_response_code(404);
                echo json_encode(['error' => 'WINDOW_NOT_FOUND'], JSON_UNESCAPED_UNICODE);
                exit;
            }
        } elseif ($dAction === 'CLOSE_DUEL_WINDOW') {
            $scope = strtolower(trim((string)($body['scope'] ?? 'promo')));
            $windowId = trim((string)($body['windowId'] ?? ''));
            if (!in_array($scope, ['promo', 'test'], true) || $windowId === '') {
                rollbackQuietly($pdo);
                http_response_code(400);
                echo json_encode(['error' => 'INVALID_CLOSE_PARAMS'], JSON_UNESCAPED_UNICODE);
                exit;
            }
            $settleRes = settleDuelWindowServer($pdo, $currentState, $scope, $windowId, $nowMs);
            if (empty($settleRes['ok'])) {
                rollbackQuietly($pdo);
                http_response_code(404);
                echo json_encode($settleRes, JSON_UNESCAPED_UNICODE);
                exit;
            }
            $modifiedCompanyIds = $settleRes['modifiedCompanyIds'] ?? [];
            $responseExtra = array_merge($responseExtra, $settleRes);
        } elseif ($dAction === 'RESET_TEST_DUELS') {
            $currentState['duels']['scopes']['test'] = ['activeWindowId' => null, 'windows' => []];
            foreach (($currentState['companies'] ?? []) as $tCid => &$tCo) {
                if (!is_array($tCo) || !isTestCompanyArr($tCo, (string)$tCid)) continue;
                $purgedTxIds = [];
                if (is_array($tCo['ledger'] ?? null)) {
                    $newLedger = [];
                    foreach ($tCo['ledger'] as $tx) {
                        $txIdStr = is_array($tx) ? (string)($tx['id'] ?? $tx['tx_id'] ?? '') : '';
                        if ($txIdStr !== '' && strpos($txIdStr, 'DUEL_PRIZE_duel_test_') === 0) {
                            $purgedTxIds[] = $txIdStr;
                            continue;
                        }
                        $newLedger[] = $tx;
                    }
                    $tCo['ledger'] = $newLedger;
                }
                if (!empty($purgedTxIds)) {
                    $existingDel = is_array($tCo['deletedLedgerTxIds'] ?? null) ? array_map('strval', $tCo['deletedLedgerTxIds']) : [];
                    $tCo['deletedLedgerTxIds'] = array_values(array_unique(array_merge($existingDel, $purgedTxIds)));
                }
                $tCo['balance'] = recalculateCompanyBalanceServer($tCo);
                $tCo['duelWins'] = 0;
                if (is_array($tCo['achievements'] ?? null)) {
                    unset($tCo['achievements']['EXC_06'], $tCo['achievements']['EXC_07']);
                    $tCo['medalsCount'] = countActiveAchievementsForCompanyServer($currentState, $tCo, (string)$tCid);
                }
                $tCo['updatedAt'] = $nowMs;
                $modifiedCompanyIds[] = (string)$tCid;
            }
            unset($tCo);
            if (!empty($currentState['recordHistory']) && is_array($currentState['recordHistory'])) {
                $currentState['recordHistory'] = array_values(array_filter($currentState['recordHistory'], function ($rh) {
                    if (!is_array($rh)) return false;
                    $rhCode = (string)($rh['code'] ?? '');
                    $rhScope = strtoupper((string)($rh['scope'] ?? ''));
                    if ($rhScope === 'TEST' && in_array($rhCode, ['EXC_06', 'EXC_07'], true)) return false;
                    return true;
                }));
            }
            $curPh = getCurrentPhaseServer($currentState, $nowMs);
            $recRes = reconcileExclusiveMedalsServer($currentState, true, $nowMs, $nowIso, $curPh, true);
            foreach (($recRes['modifiedCompanyIds'] ?? []) as $mCid) {
                $modifiedCompanyIds[] = (string)$mCid;
            }
            $responseExtra['resetTest'] = true;
        } else {
            rollbackQuietly($pdo);
            http_response_code(400);
            echo json_encode(['error' => 'UNKNOWN_ACTION', 'message' => 'Acción de duelos no reconocida.'], JSON_UNESCAPED_UNICODE);
            exit;
        }

        $currentState['version'] = ((int)($currentState['version'] ?? 0)) + 1;
        $currentState['lastUpdated'] = $nowMs;
        $currentState['sharedUpdatedAt'] = $nowMs;
        finalizeStateMapsForJsonServer($currentState);

        $pdo->prepare("UPDATE state SET data = :data, updated_at = CURRENT_TIMESTAMP WHERE id = 'current'")
            ->execute([':data' => json_encode($currentState, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES)]);
        syncStateMeta($pdo, $currentState);

        $modifiedCompanyIds = array_values(array_unique(array_filter(array_map('strval', $modifiedCompanyIds))));
        if (!empty($modifiedCompanyIds)) {
            $coUpdStmt = $pdo->prepare("
                INSERT OR REPLACE INTO company_state (company_id, data, version, updated_at)
                VALUES (:cid, :data, MAX(COALESCE((SELECT version FROM company_state WHERE company_id = :cid), 0) + 1, :gver), :upd)
            ");
            foreach ($modifiedCompanyIds as $mCid) {
                if (isset($currentState['companies'][$mCid]) && is_array($currentState['companies'][$mCid])) {
                    finalizeEmptyMapObjectsForJsonServer($currentState['companies'][$mCid]);
                    $coUpdStmt->execute([
                        ':cid' => $mCid,
                        ':data' => json_encode($currentState['companies'][$mCid], JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES),
                        ':gver' => (int)$currentState['version'],
                        ':upd' => $nowMs
                    ]);
                }
            }
        }
        commitTx($pdo);

        echo json_encode(array_merge([
            'ok' => true,
            'success' => true,
            'version' => $currentState['version'],
            'sharedUpdatedAt' => $currentState['sharedUpdatedAt']
        ], $responseExtra), JSON_UNESCAPED_UNICODE);
        exit;
    }

    // -------------------------------------------------------------------------
    // E1b. ENDPOINT ATÓMICO: /api/admin/distribute-dividends (Solo Coordinación)
    // -------------------------------------------------------------------------
    if ($endpoint === 'admin/distribute-dividends') {
        if ($method === 'OPTIONS') { http_response_code(200); exit; }
        if ($method !== 'POST') {
            http_response_code(405);
            echo json_encode(['error' => 'Method Not Allowed']);
            exit;
        }
        $auth = verifySession($pdo);
        if (empty($auth['isCoordinator'])) {
            http_response_code(403);
            echo json_encode(['error' => 'COORD_ONLY', 'message' => 'Solo Coordinación puede repartir dividendos de Liga.'], JSON_UNESCAPED_UNICODE);
            exit;
        }
        $body = decodeJsonArray($rawInput);
        $dAction = strtolower(trim((string)($body['action'] ?? 'preview')));
        $defaultScale = [100, 90, 80, 60, 40, 20, 10];
        $scaleRaw = is_array($body['scale'] ?? null) ? $body['scale'] : $defaultScale;
        $scale = [];
        for ($si = 0; $si < 7; $si++) {
            $val = array_key_exists($si, $scaleRaw) ? $scaleRaw[$si] : $defaultScale[$si];
            $scale[] = max(0, min(100, (int)round((float)$val)));
        }

        $reconcileCompaniesForDividends = function (\PDO $pdo, array &$st): void {
            if (empty($st['companies']) || !is_array($st['companies'])) return;
            try {
                $csStmt = $pdo->query("SELECT company_id, data FROM company_state");
                if ($csStmt) {
                    $dismIds = is_array($st['dismissedNotificationIds'] ?? null) ? $st['dismissedNotificationIds'] : [];
                    $recHist = is_array($st['recordHistory'] ?? null) ? $st['recordHistory'] : [];
                    while ($csRow = $csStmt->fetch()) {
                        $csCid = (string)($csRow['company_id'] ?? '');
                        if ($csCid === '' || empty($csRow['data']) || !isset($st['companies'][$csCid]) || !is_array($st['companies'][$csCid])) continue;
                        $csCo = json_decode($csRow['data'], true);
                        if (is_array($csCo)) {
                            $st['companies'][$csCid] = reconcileCompanyFromStateToCompanyState(
                                $st['companies'][$csCid],
                                $csCo,
                                $dismIds,
                                $recHist,
                                $csCid,
                                true,
                                $st
                            );
                        }
                    }
                    $csStmt->closeCursor();
                }
            } catch (\Throwable $e) {
                error_log('[MARS-KET] distribute-dividends company_state merge error: ' . $e->getMessage());
            }
        };

        $computeDivPlan = function (\PDO $pdo, array $st, array $scaleArr): array {
            $allM = computeAllCardMetricsServer($pdo, $st);
            $promoList = [];
            $finalIgeMap = [];
            foreach (($st['companies'] ?? []) as $cId => $cObj) {
                if (!is_array($cObj) || isTestCompanyArr($cObj, (string)$cId)) continue;
                $m = $allM[(string)$cId]['public'] ?? null;
                if (!$m) continue;
                $cls = strtoupper(trim((string)($cObj['classGroup'] ?? 'A')));
                $finalIgeMap[(string)$cId] = (float)($m['ige'] ?? 0);
                $promoList[] = [
                    'cid' => (string)$cId,
                    'name' => (string)($cObj['name'] ?? strtoupper((string)$cId)),
                    'classGroup' => $cls,
                    'ige' => (float)($m['ige'] ?? 0),
                    'bestE' => (float)($m['bestE'] ?? 0),
                    'maxHeightMm' => (float)($m['maxHeightMm'] ?? 0)
                ];
            }
            usort($promoList, function ($a, $b) {
                if ($a['ige'] !== $b['ige']) return $b['ige'] <=> $a['ige'];
                if ($a['bestE'] !== $b['bestE']) return $b['bestE'] <=> $a['bestE'];
                if ($a['maxHeightMm'] !== $b['maxHeightMm']) return $b['maxHeightMm'] <=> $a['maxHeightMm'];
                return strcmp($a['name'], $b['name']);
            });

            $n = count($promoList);
            $top25Cutoff = (int)ceil($n * 0.25);
            $top50Cutoff = (int)ceil($n * 0.50);
            $top75Cutoff = (int)ceil($n * 0.75);

            $slotPrize = [];
            $slotLabel = [];
            for ($k = 0; $k < $n; $k++) {
                if ($k === 0) {
                    $slotPrize[$k] = (int)$scaleArr[0];
                    $slotLabel[$k] = '1.º General';
                } elseif ($k === 1) {
                    $slotPrize[$k] = (int)$scaleArr[1];
                    $slotLabel[$k] = '2.º General';
                } elseif ($k === 2) {
                    $slotPrize[$k] = (int)$scaleArr[2];
                    $slotLabel[$k] = '3.º General';
                } elseif ($k < $top25Cutoff) {
                    $slotPrize[$k] = (int)$scaleArr[3];
                    $slotLabel[$k] = 'Top 25%';
                } elseif ($k < $top50Cutoff) {
                    $slotPrize[$k] = (int)$scaleArr[4];
                    $slotLabel[$k] = 'Percentil 50–75%';
                } elseif ($k < $top75Cutoff) {
                    $slotPrize[$k] = (int)$scaleArr[5];
                    $slotLabel[$k] = 'Percentil 25–50%';
                } else {
                    $slotPrize[$k] = (int)$scaleArr[6];
                    $slotLabel[$k] = 'Percentil 0–25%';
                }
            }

            $awards = [];
            $ranking = [];
            $idx = 0;
            while ($idx < $n) {
                $tieEnd = $idx + 1;
                while ($tieEnd < $n
                    && $promoList[$tieEnd]['ige'] === $promoList[$idx]['ige']
                    && $promoList[$tieEnd]['bestE'] === $promoList[$idx]['bestE']
                    && $promoList[$tieEnd]['maxHeightMm'] === $promoList[$idx]['maxHeightMm']) {
                    $tieEnd++;
                }
                $tieCount = $tieEnd - $idx;
                $pool = 0;
                for ($k = $idx; $k < $tieEnd; $k++) {
                    $pool += $slotPrize[$k];
                }
                $eachAmt = $tieCount > 0 ? round($pool / $tieCount, 2) : 0.0;
                $rankPos = $idx + 1;
                $tLabel = $tieCount > 1 ? ($slotLabel[$idx] . ' (empate)') : $slotLabel[$idx];
                for ($k = $idx; $k < $tieEnd; $k++) {
                    $rowItem = [
                        'cid' => $promoList[$k]['cid'],
                        'name' => $promoList[$k]['name'],
                        'classGroup' => $promoList[$k]['classGroup'],
                        'rank' => $rankPos,
                        'tierLabel' => $tLabel,
                        'ige' => $promoList[$k]['ige'],
                        'bestE' => $promoList[$k]['bestE'],
                        'amount' => $eachAmt
                    ];
                    $ranking[] = $rowItem;
                    if ($eachAmt > 0) {
                        $awards[] = $rowItem;
                    }
                }
                $idx = $tieEnd;
            }
            return ['awards' => $awards, 'ranking' => $ranking, 'phase2FinalIge' => $finalIgeMap, 'totalRanked' => $n];
        };

        if ($dAction === 'preview') {
            $stmt = $pdo->query("SELECT data FROM state WHERE id = 'current'");
            $row = $stmt ? $stmt->fetch() : null;
            if ($stmt) $stmt->closeCursor();
            $currentState = $row ? json_decode($row['data'], true) : [];
            if (!is_array($currentState)) $currentState = [];
            $reconcileCompaniesForDividends($pdo, $currentState);
            $plan = $computeDivPlan($pdo, $currentState, $scale);
            $nowPreviewMs = (int)round(microtime(true) * 1000);
            $totalPayout = round(array_sum(array_map(function ($a) {
                return (float)($a['amount'] ?? 0);
            }, $plan['awards'])), 2);
            echo json_encode([
                'success' => true,
                'alreadyDistributed' => !empty($currentState['dividendHistory']['phase2']['distributedAt']),
                'existing' => $currentState['dividendHistory']['phase2'] ?? null,
                'scale' => $scale,
                'totalRanked' => $plan['totalRanked'],
                'totalPayout' => $totalPayout,
                'computedAt' => getMadridDateTime($nowPreviewMs)->format('c'),
                'ranking' => $plan['ranking'],
                'awards' => $plan['awards']
            ], JSON_UNESCAPED_UNICODE);
            exit;
        }

        if ($dAction !== 'execute') {
            http_response_code(400);
            echo json_encode(['error' => 'INVALID_ACTION']);
            exit;
        }

        beginImmediateTx($pdo);
        $stmt = $pdo->query("SELECT data FROM state WHERE id = 'current'");
        $row = $stmt ? $stmt->fetch() : null;
        if ($stmt) $stmt->closeCursor();
        $currentState = $row ? json_decode($row['data'], true) : [];
        if (!is_array($currentState)) $currentState = [];
        if (!empty($currentState['dividendHistory']['phase2']['distributedAt'])) {
            rollbackQuietly($pdo);
            http_response_code(409);
            echo json_encode(['error' => 'ALREADY_DISTRIBUTED', 'message' => 'Los dividendos de Fase II ya fueron repartidos anteriormente.'], JSON_UNESCAPED_UNICODE);
            exit;
        }

        $reconcileCompaniesForDividends($pdo, $currentState);
        $plan = $computeDivPlan($pdo, $currentState, $scale);
        $nowMs = (int)round(microtime(true) * 1000);
        $nowIso = getMadridDateTime($nowMs)->format('c');
        $awardsByCid = [];
        $modifiedCids = [];
        $calcBalFn = function (array $company): float {
            $b = (isset($company['initialBalance']) && is_numeric($company['initialBalance']))
                ? (float)$company['initialBalance']
                : 2400.0;
            $ledger = $company['ledger'] ?? null;
            if (!is_array($ledger)) return round($b, 2);
            $delSet = array_flip(is_array($company['deletedLedgerTxIds'] ?? null) ? array_map('strval', $company['deletedLedgerTxIds']) : []);
            $seenTx = [];
            foreach ($ledger as $tx) {
                if (!is_array($tx)) continue;
                $txIdKey = (string)($tx['id'] ?? $tx['tx_id'] ?? '');
                if ($txIdKey !== '') {
                    if (isset($delSet[$txIdKey]) || isset($seenTx[$txIdKey])) continue;
                    $seenTx[$txIdKey] = true;
                }
                $b += (float)($tx['delta'] ?? 0);
            }
            return round($b, 2);
        };

        foreach ($plan['ranking'] as $aw) {
            $aCid = $aw['cid'];
            $amt = (float)$aw['amount'];
            if (!isset($currentState['companies'][$aCid]) || !is_array($currentState['companies'][$aCid])) continue;
            $coRef = &$currentState['companies'][$aCid];
            $tierLbl = (string)($aw['tierLabel'] ?? ('#' . $aw['rank'] . ' General'));
            if ($amt > 0) {
                $txId = 'DIV-F2-' . $aCid;
                $coRef['ledger'] = is_array($coRef['ledger'] ?? null) ? $coRef['ledger'] : [];
                $alreadyTx = false;
                foreach ($coRef['ledger'] as $tx) {
                    if (is_array($tx) && (($tx['id'] ?? '') === $txId || ($tx['tx_id'] ?? '') === $txId)) {
                        $alreadyTx = true;
                        break;
                    }
                }
                if (!$alreadyTx) {
                    array_unshift($coRef['ledger'], [
                        'id' => $txId,
                        'tx_id' => $txId,
                        'date' => date('d/m/Y, H:i:s'),
                        'concept' => 'Dividendo Liga Fase II (' . $tierLbl . ' · #' . $aw['rank'] . ' Promoción)',
                        'dept' => 'FINANZAS',
                        'delta' => $amt,
                        'timestamp' => $nowMs
                    ]);
                    $coRef['balance'] = $calcBalFn($coRef);
                    $coRef['ledger'][0]['final'] = $coRef['balance'];
                }
                $coRef['notifications'] = is_array($coRef['notifications'] ?? null) ? $coRef['notifications'] : [];
                array_unshift($coRef['notifications'], [
                    'id' => 'N-' . $nowMs . '-DIV-' . $aCid,
                    'role' => 'FINANZAS',
                    'message' => '💶 ¡Dividendo Liga Fase II recibido! +' . $amt . ' €v (' . $tierLbl . ' · #' . $aw['rank'] . ' General).',
                    'type' => 'success',
                    'date' => date('H:i'),
                    'read' => false,
                    'target' => ['view' => 'contracts']
                ]);
                // Conceder FIN_02 (repetible por fase II) si Medallas y Liga están activas y está en Top 3 General
                if ((int)$aw['rank'] <= 3 && isFeatureEnabledServer('medals', $currentState, $coRef, $aCid) && isFeatureEnabledServer('league', $currentState, $coRef, $aCid)) {
                    grantAchievementToCompany($coRef, 'FIN_02', 'II', ['rank' => $aw['rank'], 'amount' => $amt], true, null, $nowIso);
                }
                $awardsByCid[$aCid] = $aw;
            }
            $coRef['dividendHistory'] = is_array($coRef['dividendHistory'] ?? null) ? $coRef['dividendHistory'] : [];
            $coRef['dividendHistory']['phase2'] = [
                'amount' => $amt,
                'rank' => $aw['rank'],
                'tierLabel' => $tierLbl,
                'classGroup' => $aw['classGroup'],
                'ige' => $aw['ige'],
                'distributedAt' => $nowIso
            ];
            $coRef['updatedAt'] = $nowMs;
            unset($coRef);
            $modifiedCids[] = $aCid;
        }

        $currentState['dividendHistory'] = is_array($currentState['dividendHistory'] ?? null) ? $currentState['dividendHistory'] : [];
        $currentState['dividendHistory']['phase2'] = [
            'distributedAt' => $nowIso,
            'distributedBy' => (string)($auth['teacherKey'] ?? 'COORD'),
            'scale' => $scale,
            'totalRanked' => $plan['totalRanked'],
            'awards' => $plan['awards'],
            'ranking' => $plan['ranking'],
            'phase2FinalIge' => $plan['phase2FinalIge']
        ];
        $currentState['version'] = ((int)($currentState['version'] ?? 0)) + 1;
        $currentState['lastUpdated'] = $nowMs;
        $currentState['sharedUpdatedAt'] = $nowMs;
        finalizeStateMapsForJsonServer($currentState);

        $pdo->prepare("UPDATE state SET data = :data, updated_at = CURRENT_TIMESTAMP WHERE id = 'current'")
            ->execute([':data' => json_encode($currentState, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES)]);
        syncStateMeta($pdo, $currentState);

        if (count($modifiedCids) > 0) {
            $coDivStmt = $pdo->prepare("
                INSERT OR REPLACE INTO company_state (company_id, data, version, updated_at)
                VALUES (:cid, :data, MAX(COALESCE((SELECT version FROM company_state WHERE company_id = :cid), 0) + 1, :gver), :upd)
            ");
            foreach ($modifiedCids as $mCid) {
                $coDivStmt->execute([
                    ':cid' => $mCid,
                    ':data' => json_encode($currentState['companies'][$mCid], JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES),
                    ':gver' => (int)$currentState['version'],
                    ':upd' => $nowMs
                ]);
            }
        }
        commitTx($pdo);

        echo json_encode([
            'success' => true,
            'distributedAt' => $nowIso,
            'awards' => $plan['awards'],
            'version' => $currentState['version']
        ], JSON_UNESCAPED_UNICODE);
        exit;
    }

    // -------------------------------------------------------------------------
    // E2. ENDPOINT: /api/admin/reset-test-company (Purga SQLite para TEST-0000 / TEST-1111)
    // -------------------------------------------------------------------------
    if ($endpoint === 'admin/reset-test-company') {
        if ($method !== 'POST') {
            http_response_code(405);
            echo json_encode(['error' => 'Method Not Allowed']);
            exit;
        }
        $auth = verifySession($pdo);
        if (empty($auth['isCoordinator'])) {
            http_response_code(403);
            echo json_encode(['error' => 'COORD_ONLY', 'message' => 'Solo Coordinación puede resetear empresas TEST.'], JSON_UNESCAPED_UNICODE);
            exit;
        }
        $body = decodeJsonArray($rawInput);
        $targetCid = trim((string)($body['coId'] ?? ''));
        if (!isBuiltinSandboxCid($targetCid)) {
            http_response_code(400);
            echo json_encode(['error' => 'INVALID_TEST_COMPANY', 'message' => 'Solo se permite purgar empresas TEST oficiales (TEST-0000 a TEST-4444).'], JSON_UNESCAPED_UNICODE);
            exit;
        }

        beginImmediateTx($pdo);
        $pdo->prepare("DELETE FROM bitacora_ia_urls WHERE company_id = :cid")->execute([':cid' => $targetCid]);
        $pdo->prepare("DELETE FROM orbita_reads WHERE company_id = :cid")->execute([':cid' => $targetCid]);
        try {
            $pdo->prepare("DELETE FROM moderation_alerts WHERE team_id = :cid")->execute([':cid' => $targetCid]);
        } catch (\Throwable $e) {}

        $stmt = $pdo->query("SELECT data FROM state WHERE id = 'current'");
        $row = $stmt->fetch();
        $stmt->closeCursor();
        $currentState = $row ? json_decode($row['data'], true) : [];
        if (!is_array($currentState)) $currentState = [];
        ensureTestCompaniesInState($currentState);
        // Reconciliar company_state de otras empresas (p. ej. TEST-1111) antes de redistribuir medallas exclusivas
        if (!empty($currentState['companies']) && is_array($currentState['companies'])) {
            $csStmtReset = $pdo->query("SELECT company_id, data FROM company_state");
            if ($csStmtReset) {
                $dismIdsReset = is_array($currentState['dismissedNotificationIds'] ?? null) ? $currentState['dismissedNotificationIds'] : [];
                $recHistReset = is_array($currentState['recordHistory'] ?? null) ? $currentState['recordHistory'] : [];
                while ($csRowReset = $csStmtReset->fetch()) {
                    $csCidReset = (string)($csRowReset['company_id'] ?? '');
                    if ($csCidReset === '' || $csCidReset === $targetCid || empty($csRowReset['data']) || !isset($currentState['companies'][$csCidReset]) || !is_array($currentState['companies'][$csCidReset])) continue;
                    $csCoReset = json_decode($csRowReset['data'], true);
                    if (!is_array($csCoReset)) continue;
                    $currentState['companies'][$csCidReset] = reconcileCompanyFromStateToCompanyState(
                        $currentState['companies'][$csCidReset],
                        $csCoReset,
                        $dismIdsReset,
                        $recHistReset,
                        $csCidReset,
                        true,
                        $currentState
                    );
                }
                $csStmtReset->closeCursor();
            }
        }

        $now = (int)round(microtime(true) * 1000);
        $extraModifiedCids = [$targetCid => true];

        $loadCoReset = function (string $cidLoad) use ($pdo, &$currentState) {
            $cStmt = $pdo->prepare("SELECT data FROM company_state WHERE company_id = :cid");
            $cStmt->execute([':cid' => $cidLoad]);
            $cRow = $cStmt->fetch();
            $cStmt->closeCursor();
            if ($cRow && !empty($cRow['data'])) {
                $dec = json_decode($cRow['data'], true);
                if (is_array($dec)) return $dec;
            }
            return (isset($currentState['companies'][$cidLoad]) && is_array($currentState['companies'][$cidLoad]))
                ? $currentState['companies'][$cidLoad]
                : null;
        };
        $recalcBalReset = function (array &$coR): float {
            $initB = (isset($coR['initialBalance']) && is_numeric($coR['initialBalance'])) ? (float)$coR['initialBalance'] : 2400.0;
            $delSet = array_flip(array_map('strval', is_array($coR['deletedLedgerTxIds'] ?? null) ? $coR['deletedLedgerTxIds'] : []));
            $seen = [];
            $sum = 0.0;
            foreach ((is_array($coR['ledger'] ?? null) ? $coR['ledger'] : []) as $tx) {
                if (!is_array($tx)) continue;
                $tid = (string)($tx['id'] ?? $tx['tx_id'] ?? '');
                if ($tid !== '' && (isset($delSet[$tid]) || isset($seen[$tid]))) continue;
                if ($tid !== '') $seen[$tid] = true;
                $sum += (float)($tx['delta'] ?? 0);
            }
            $coR['balance'] = round($initB + $sum, 2);
            return $coR['balance'];
        };

        // 1. Limpiar contratos B2B PENDIENTE_ADUANA donde TEST era vendedor o comprador
        if (!empty($currentState['b2bContracts']) && is_array($currentState['b2bContracts'])) {
            foreach ($currentState['b2bContracts'] as &$c) {
                if (!is_array($c) || ($c['status'] ?? '') !== 'PENDIENTE_ADUANA') continue;
                $sCid = (string)($c['sellerCoId'] ?? '');
                $bCid = (string)($c['buyerCoId'] ?? '');
                if ($sCid !== $targetCid && $bCid !== $targetCid) continue;

                $c['status'] = 'CANCELADO_BAJA';
                $c['updatedAt'] = $now;
                if ($sCid === $targetCid && $bCid !== '' && $bCid !== $targetCid) {
                    $price = round(max(0.0, (float)($c['price'] ?? 0)), 2);
                    $buyerCo = $loadCoReset($bCid);
                    if (is_array($buyerCo)) {
                        if ($price > 0) {
                            $buyerCo['ledger'] = is_array($buyerCo['ledger'] ?? null) ? $buyerCo['ledger'] : [];
                            $rTxId = 'TX-' . strtoupper(base_convert((string)$now, 10, 36)) . '-' . strtoupper(substr(md5(uniqid('', true)), 0, 5));
                            array_unshift($buyerCo['ledger'], [
                                'id' => $rTxId,
                                'tx_id' => $rTxId,
                                'date' => date('d/m/Y, H:i:s'),
                                'concept' => '[REEMBOLSO B2B] Cancelación por reseteo de sandbox de pruebas: ' . ($c['itemName'] ?? 'Componente'),
                                'dept' => 'ADUANA_B2B',
                                'delta' => $price,
                                'timestamp' => $now,
                                'final' => 0
                            ]);
                            $buyerCo['ledger'][0]['final'] = $recalcBalReset($buyerCo);
                        }
                        if (!empty($buyerCo['orders']) && is_array($buyerCo['orders'])) {
                            foreach ($buyerCo['orders'] as &$bOrd) {
                                if (!is_array($bOrd)) continue;
                                if ((string)($bOrd['b2bContractId'] ?? '') === (string)($c['id'] ?? '') || (!empty($c['offerId']) && (string)($bOrd['offerId'] ?? '') === (string)$c['offerId'])) {
                                    $bOrd['status'] = 'CANCELADO_DOCENTE';
                                    $bOrd['updatedAt'] = $now;
                                }
                            }
                            unset($bOrd);
                        }
                        $buyerCo['notifications'] = is_array($buyerCo['notifications'] ?? null) ? $buyerCo['notifications'] : [];
                        array_unshift($buyerCo['notifications'], [
                            'id' => 'N-' . $now . '-RSTB-' . mt_rand(10, 99),
                            'role' => 'FINANZAS',
                            'message' => 'La compra B2B de "' . ($c['itemName'] ?? 'Componente') . '" ha sido cancelada por reseteo del sandbox de pruebas. Fondos reembolsados (+' . number_format($price, 2, '.', '') . ' €v).',
                            'type' => 'warning',
                            'date' => date('H:i'),
                            'timestamp' => $now,
                            'updatedAt' => $now,
                            'read' => false,
                            'target' => ['view' => 'finance']
                        ]);
                        $buyerCo['notifications'] = array_slice($buyerCo['notifications'], 0, 150);
                        $buyerCo['updatedAt'] = $now;
                        $currentState['companies'][$bCid] = $buyerCo;
                        $extraModifiedCids[$bCid] = true;
                    }
                } elseif ($bCid === $targetCid && $sCid !== '' && $sCid !== $targetCid) {
                    $cOfferId = (string)($c['offerId'] ?? '');
                    $cSourceKey = (string)($c['sourceOrderKey'] ?? '');
                    $hasOther = false;
                    foreach ($currentState['b2bContracts'] as $otherC) {
                        if (!is_array($otherC) || (string)($otherC['id'] ?? '') === (string)($c['id'] ?? '') || ($otherC['status'] ?? '') !== 'PENDIENTE_ADUANA') continue;
                        $sameSellerKeyRst = ($cSourceKey !== '' && $sCid !== '' && (string)($otherC['sellerCoId'] ?? '') === $sCid && (string)($otherC['sourceOrderKey'] ?? '') === $cSourceKey);
                        if (($cOfferId !== '' && (string)($otherC['offerId'] ?? '') === $cOfferId) || $sameSellerKeyRst) {
                            $hasOther = true;
                            break;
                        }
                    }
                    if (!$hasOther) {
                        $sellerCo = $loadCoReset($sCid);
                        if (is_array($sellerCo)) {
                            if ($cSourceKey !== '' && !empty($sellerCo['orders']) && is_array($sellerCo['orders'])) {
                                $lastDash = strrpos($cSourceKey, '-');
                                $sOrdId = $lastDash !== false ? substr($cSourceKey, 0, $lastDash) : $cSourceKey;
                                $sItemIdx = $lastDash !== false ? (int)substr($cSourceKey, $lastDash + 1) : -1;
                                foreach ($sellerCo['orders'] as &$sOrd) {
                                    if (is_array($sOrd) && (string)($sOrd['id'] ?? '') === $sOrdId && isset($sOrd['items'][$sItemIdx]) && is_array($sOrd['items'][$sItemIdx])) {
                                        unset($sOrd['items'][$sItemIdx]['b2bStatus']);
                                        $sOrd['updatedAt'] = $now;
                                        break;
                                    }
                                }
                                unset($sOrd);
                            }
                            $sellerCo['notifications'] = is_array($sellerCo['notifications'] ?? null) ? $sellerCo['notifications'] : [];
                            array_unshift($sellerCo['notifications'], [
                                'id' => 'N-' . $now . '-RSTS-' . mt_rand(10, 99),
                                'role' => 'TECNICO',
                                'message' => 'La venta B2B de "' . ($c['itemName'] ?? 'Componente') . '" fue cancelada por reseteo de empresa de pruebas. Pieza devuelta a Taller.',
                                'type' => 'info',
                                'date' => date('H:i'),
                                'timestamp' => $now,
                                'updatedAt' => $now,
                                'read' => false,
                                'target' => ['view' => 'tech_workshop']
                            ]);
                            $sellerCo['notifications'] = array_slice($sellerCo['notifications'], 0, 150);
                            $sellerCo['updatedAt'] = $now;
                            $currentState['companies'][$sCid] = $sellerCo;
                            $extraModifiedCids[$sCid] = true;
                        }
                        if (!empty($currentState['b2bMarket']) && is_array($currentState['b2bMarket'])) {
                            foreach ($currentState['b2bMarket'] as &$mOff) {
                                if (!is_array($mOff)) continue;
                                $sameSellerKeyRstMkt = ($cSourceKey !== '' && $sCid !== '' && (string)($mOff['sellerCoId'] ?? '') === $sCid && (string)($mOff['sourceOrderKey'] ?? '') === $cSourceKey);
                                if (($cOfferId !== '' && (string)($mOff['id'] ?? '') === $cOfferId) || $sameSellerKeyRstMkt) {
                                    $mOff['status'] = 'CANCELADO';
                                    $mOff['updatedAt'] = $now;
                                    break;
                                }
                            }
                            unset($mOff);
                        }
                    }
                }
            }
            unset($c);
            // Purgar también contratos B2B ya cerrados donde TEST fue comprador o vendedor para no dejar rastro en medallas/IGE
            $currentState['b2bContracts'] = array_values(array_filter($currentState['b2bContracts'], function ($c) use ($targetCid) {
                if (!is_array($c)) return false;
                return (string)($c['sellerCoId'] ?? '') !== $targetCid && (string)($c['buyerCoId'] ?? '') !== $targetCid;
            }));
        }

        // Purgar noticias propias de TEST en state['news'], tombstones y news_views
        if (!empty($currentState['news']) && is_array($currentState['news'])) {
            $removedTestNewsIds = [];
            $keptTestNews = [];
            foreach ($currentState['news'] as $nItem) {
                if (!is_array($nItem)) continue;
                if ((string)($nItem['coId'] ?? '') === $targetCid) {
                    $nid = (string)($nItem['id'] ?? '');
                    if ($nid !== '') $removedTestNewsIds[] = $nid;
                    continue;
                }
                $keptTestNews[] = $nItem;
            }
            if (!empty($removedTestNewsIds)) {
                $currentState['news'] = $keptTestNews;
                $currentState['deletedNewsIds'] = array_values(array_unique(array_merge(
                    is_array($currentState['deletedNewsIds'] ?? null) ? array_map('strval', $currentState['deletedNewsIds']) : [],
                    $removedTestNewsIds
                )));
                $currentState['deletedOfficialNewsIds'] = $currentState['deletedNewsIds'];
                try {
                    $delNvStmt = $pdo->prepare("DELETE FROM news_views WHERE article_id = :aid");
                    foreach ($removedTestNewsIds as $aid) {
                        $delNvStmt->execute([':aid' => $aid]);
                    }
                } catch (\Throwable $e) {}
            }
        }

        // 2. Limpiar ofertas B2B, pendingCustom, pressReleases raíz, telemetría y recordHistory de TEST
        if (!empty($currentState['b2bMarket']) && is_array($currentState['b2bMarket'])) {
            $currentState['b2bMarket'] = array_values(array_filter($currentState['b2bMarket'], function ($item) use ($targetCid) {
                return is_array($item) && (string)($item['sellerCoId'] ?? '') !== $targetCid;
            }));
        }
        if (!empty($currentState['pendingCustom']) && is_array($currentState['pendingCustom'])) {
            $currentState['deletedPendingCustomIds'] = is_array($currentState['deletedPendingCustomIds'] ?? null) ? $currentState['deletedPendingCustomIds'] : [];
            $keptPc = [];
            foreach ($currentState['pendingCustom'] as $req) {
                if (!is_array($req)) continue;
                $reqCid = (string)($req['company'] ?? $req['coId'] ?? '');
                if ($reqCid === $targetCid) {
                    if (isset($req['id']) && $req['id'] !== '') {
                        $rid = (string)$req['id'];
                        if (!in_array($rid, $currentState['deletedPendingCustomIds'], true)) {
                            $currentState['deletedPendingCustomIds'][] = $rid;
                        }
                    }
                    continue;
                }
                $keptPc[] = $req;
            }
            $currentState['pendingCustom'] = $keptPc;
        }
        if (!empty($currentState['suggestionsToAlex']) && is_array($currentState['suggestionsToAlex'])) {
            $currentState['deletedSuggestionIds'] = is_array($currentState['deletedSuggestionIds'] ?? null) ? $currentState['deletedSuggestionIds'] : [];
            $keptSuggs = [];
            foreach ($currentState['suggestionsToAlex'] as $sg) {
                if (!is_array($sg)) continue;
                if ((string)($sg['coId'] ?? '') === $targetCid) {
                    $sgId = (string)($sg['id'] ?? '');
                    if ($sgId !== '' && !in_array($sgId, $currentState['deletedSuggestionIds'], true)) {
                        $currentState['deletedSuggestionIds'][] = $sgId;
                    }
                    continue;
                }
                $keptSuggs[] = $sg;
            }
            $currentState['suggestionsToAlex'] = $keptSuggs;
        }
        if (!empty($currentState['pressReleases']) && is_array($currentState['pressReleases'])) {
            $currentState['pressReleases'] = array_values(array_filter($currentState['pressReleases'], function ($pr) use ($targetCid) {
                if (!is_array($pr)) return true;
                return (string)($pr['authorCoId'] ?? $pr['coId'] ?? '') !== $targetCid;
            }));
        }
        if (!empty($currentState['recordHistory']) && is_array($currentState['recordHistory'])) {
            $currentState['recordHistory'] = array_values(array_filter($currentState['recordHistory'], function ($rh) use ($targetCid) {
                if (!is_array($rh)) return false;
                return (string)($rh['toCoId'] ?? '') !== $targetCid && (string)($rh['fromCoId'] ?? '') !== $targetCid;
            }));
        }
        if (!empty($currentState['telemetry']['sessions']) && is_array($currentState['telemetry']['sessions'])) {
            $coNameTestLow = strtolower(trim((string)($currentState['companies'][$targetCid]['name'] ?? '')));
            $cidTestLow = strtolower($targetCid);
            $currentState['telemetry']['sessions'] = array_values(array_filter($currentState['telemetry']['sessions'], function ($sess) use ($coNameTestLow, $cidTestLow) {
                $ent = strtolower(trim((string)($sess['entity'] ?? '')));
                return $ent !== $coNameTestLow && $ent !== $cidTestLow;
            }));
        }

        // 3. Resetear atómicamente la empresa TEST en state + company_state (manteniendo arrays PHP hasta después de reconciliar medallas)
        if (!empty($currentState['duels']['scopes']['test']['windows']) && is_array($currentState['duels']['scopes']['test']['windows'])) {
            foreach ($currentState['duels']['scopes']['test']['windows'] as &$dwTestRef) {
                if (!is_array($dwTestRef)) continue;
                if (isset($dwTestRef['snapshots']) && is_array($dwTestRef['snapshots'])) {
                    unset($dwTestRef['snapshots'][$targetCid]);
                }
                if (isset($dwTestRef['results']) && is_array($dwTestRef['results'])) {
                    unset($dwTestRef['results'][$targetCid]);
                }
                if (isset($dwTestRef['groups']) && is_array($dwTestRef['groups'])) {
                    foreach ($dwTestRef['groups'] as &$grpTestRef) {
                        if (!is_array($grpTestRef) || !is_array($grpTestRef['memberIds'] ?? null)) continue;
                        $grpTestRef['memberIds'] = array_values(array_filter(
                            $grpTestRef['memberIds'],
                            fn($mid) => (string)$mid !== $targetCid
                        ));
                    }
                    unset($grpTestRef);
                }
            }
            unset($dwTestRef);
        }
        $existingCoReset = is_array($currentState['companies'][$targetCid] ?? null) ? $currentState['companies'][$targetCid] : [];
        $coT = buildSeededTestCompanyPayloadServer($targetCid, $existingCoReset, $now);
        $currentState['companies'][$targetCid] = $coT;

        $curPh = getCurrentPhaseServer($currentState, $now);
        $cardMetricsReset = computeAllCardMetricsServer($pdo, $currentState);
        $recRes = reconcileExclusiveMedalsServer($currentState, true, $now, getMadridDateTime($now)->format('c'), $curPh, true, $cardMetricsReset);
        foreach (($recRes['modifiedCompanyIds'] ?? []) as $mCid) {
            $extraModifiedCids[(string)$mCid] = true;
        }
        finalizeStateMapsForJsonServer($currentState);
        $currentState['version'] = ((int)($currentState['version'] ?? 0)) + 1;
        $currentState['lastUpdated'] = $now;
        $currentState['sharedUpdatedAt'] = $now;

        $pdo->prepare("UPDATE state SET data = :data, updated_at = CURRENT_TIMESTAMP WHERE id = 'current'")
            ->execute([':data' => json_encode($currentState, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES)]);
        syncStateMeta($pdo, $currentState);

        if (!empty($currentState['companies'])) {
            $coUpdStmt = $pdo->prepare("
                INSERT OR REPLACE INTO company_state (company_id, data, version, updated_at)
                VALUES (:cid, :data, MAX(COALESCE((SELECT version FROM company_state WHERE company_id = :cid), 0) + 1, :gver), :upd)
            ");
            foreach (array_keys($extraModifiedCids) as $mCid) {
                if (isset($currentState['companies'][$mCid]) && is_array($currentState['companies'][$mCid])) {
                    $coUpdStmt->execute([
                        ':cid' => $mCid,
                        ':data' => json_encode($currentState['companies'][$mCid], JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES),
                        ':gver' => (int)$currentState['version'],
                        ':upd' => $now
                    ]);
                }
            }
        }
        commitTx($pdo);

        echo json_encode([
            'success' => true,
            'coId' => $targetCid,
            'version' => $currentState['version']
        ], JSON_UNESCAPED_UNICODE);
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
            return resolveSafePublicHttpTargetServer($url) !== null;
        };

        $httpGetServer = function (string $url, int $timeout = 10, bool $isImage = false): array {
            if (!function_exists('curl_init')) {
                return ['ok' => false, 'body' => '', 'code' => 0, 'contentType' => ''];
            }
            $curUrl = $url;
            for ($hop = 0; $hop < 3; $hop++) {
                $target = resolveSafePublicHttpTargetServer($curUrl);
                if ($target === null) break;
                $ch = curl_init($curUrl);
                $curlOpts = [
                    CURLOPT_RETURNTRANSFER => true,
                    CURLOPT_HEADER => true,
                    CURLOPT_FOLLOWLOCATION => false,
                    CURLOPT_TIMEOUT => $timeout,
                    CURLOPT_CONNECTTIMEOUT => 5,
                    CURLOPT_SSL_VERIFYPEER => true,
                    CURLOPT_PROTOCOLS => CURLPROTO_HTTP | CURLPROTO_HTTPS,
                    CURLOPT_REDIR_PROTOCOLS => CURLPROTO_HTTP | CURLPROTO_HTTPS,
                    CURLOPT_USERAGENT => 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36',
                    CURLOPT_HTTPHEADER => $isImage
                        ? ['Accept: image/avif,image/webp,image/apng,image/*,*/*;q=0.8']
                        : ['Accept: text/html,application/xhtml+xml,application/json;q=0.9,*/*;q=0.8', 'Accept-Language: en-US,en;q=0.9,es;q=0.8']
                ];
                if (empty($target['isLiteralIp'])) {
                    $curlOpts[CURLOPT_RESOLVE] = ["{$target['host']}:{$target['port']}:{$target['ip']}"];
                }
                curl_setopt_array($ch, $curlOpts);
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
                    if (resolveSafePublicHttpTargetServer($loc) === null) break;
                    $curUrl = $loc;
                    continue;
                }
                if ($code >= 200 && $code < 300) {
                    return ['ok' => true, 'body' => $body, 'code' => $code, 'contentType' => $ctype];
                }
                break;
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
            $tBody = decodeJsonArray($rawInput);
            $txt = trim((string)($tBody['text'] ?? ''));
            if (mb_strlen($txt, 'UTF-8') > 12000 || substr_count($txt, "\n") > 40) {
                http_response_code(400);
                echo json_encode(['error' => 'TEXT_TOO_LONG', 'message' => 'Texto demasiado largo para traducción automática (máx. 40 bloques / 12 000 caracteres).'], JSON_UNESCAPED_UNICODE);
                exit;
            }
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
            $vBody = decodeJsonArray($rawInput);
            $articleId = trim((string)($vBody['articleId'] ?? ($vBody['article_id'] ?? '')));
            if (!preg_match('/^[A-Za-z0-9_.-]{3,80}$/', $articleId)) {
                http_response_code(400);
                echo json_encode(['error' => 'INVALID_ARTICLE_ID']);
                exit;
            }
            beginImmediateTx($pdo);
            $stNewsRow = $pdo->query("SELECT data FROM state WHERE id = 'current'")->fetch();
            $stNewsArr = ($stNewsRow && !empty($stNewsRow['data'])) ? json_decode($stNewsRow['data'], true) : [];
            $isPublishedArt = false;
            if (is_array($stNewsArr) && !empty($stNewsArr['news']) && is_array($stNewsArr['news'])) {
                foreach ($stNewsArr['news'] as $nChk) {
                    if (is_array($nChk) && (string)($nChk['id'] ?? '') === $articleId && strtoupper((string)($nChk['status'] ?? '')) === 'PUBLISHED') {
                        $isPublishedArt = true;
                        break;
                    }
                }
            }
            if (!$isPublishedArt) {
                rollbackQuietly($pdo);
                http_response_code(404);
                echo json_encode(['error' => 'ARTICLE_NOT_FOUND', 'message' => 'Artículo no publicado o inexistente.'], JSON_UNESCAPED_UNICODE);
                exit;
            }
            $nowSec = time();
            $curReadPh = is_array($stNewsArr) ? getCurrentPhaseServer($stNewsArr) : getCurrentPhaseServer([]);
            $isVipViewer = !empty($vAuth['isVip']) || strtoupper((string)($vAuth['role'] ?? '')) === 'VIP_READER';
            $vipInc = $isVipViewer ? 1 : 0;
            $stmtV = $pdo->prepare("
                INSERT INTO news_views (article_id, views, vip_views, updated_at)
                VALUES (:id, 1, :vip, :u)
                ON CONFLICT(article_id) DO UPDATE SET views = views + 1, vip_views = COALESCE(vip_views, 0) + :vip, updated_at = :u
            ");
            $stmtV->execute([':id' => $articleId, ':vip' => $vipInc, ':u' => $nowSec]);
            if (!empty($vAuth['isStudent']) && !empty($vAuth['coId'])) {
                $stmtRead = $pdo->prepare("
                    INSERT OR IGNORE INTO orbita_reads (article_id, company_id, role, phase, read_at)
                    VALUES (:aid, :cid, :role, :ph, :ts)
                ");
                $stmtRead->execute([
                    ':aid' => $articleId,
                    ':cid' => (string)$vAuth['coId'],
                    ':role' => (string)($vAuth['role'] ?? 'ESTUDIANTE'),
                    ':ph' => $curReadPh,
                    ':ts' => $nowSec
                ]);
                if ($stmtRead->rowCount() > 0) {
                    $nowReadMs = (int)round(microtime(true) * 1000);
                    $pdo->prepare("UPDATE state SET data = json_set(data, '$.sharedUpdatedAt', :su) WHERE id = 'current'")
                        ->execute([':su' => $nowReadMs]);
                    $pdo->prepare("UPDATE state_meta SET shared_updated_at = :su WHERE id = 'current'")
                        ->execute([':su' => $nowReadMs]);
                    // Evaluar medallas horarias si el alumno lee Órbita en franja especial (06-08h / 20-23:59 / finde)
                    try {
                        $rCid = (string)$vAuth['coId'];
                        $dtRead = getMadridDateTime();
                        $hRead = (int)$dtRead->format('G');
                        $dowRead = (int)$dtRead->format('N');
                        if (($hRead >= 6 && $hRead < 8) || ($hRead >= 20 && $hRead <= 23) || ($dowRead >= 6)) {
                            $stRStmt = $pdo->query("SELECT data FROM state WHERE id = 'current'");
                            $stRRow = $stRStmt ? $stRStmt->fetch() : null;
                            if ($stRStmt) $stRStmt->closeCursor();
                            $stRead = ($stRRow && !empty($stRRow['data'])) ? json_decode($stRRow['data'], true) : [];
                            if (is_array($stRead) && isset($stRead['companies'][$rCid]) && is_array($stRead['companies'][$rCid]) && isFeatureEnabledServer('medals', $stRead, $stRead['companies'][$rCid], $rCid)) {
                                $csRStmt = $pdo->prepare("SELECT data FROM company_state WHERE company_id = :cid");
                                $csRStmt->execute([':cid' => $rCid]);
                                $csRRow = $csRStmt->fetch();
                                $csRStmt->closeCursor();
                                if ($csRRow && !empty($csRRow['data'])) {
                                    $csRCo = json_decode($csRRow['data'], true);
                                    if (is_array($csRCo)) {
                                        $stRead['companies'][$rCid] = reconcileCompanyFromStateToCompanyState(
                                            $stRead['companies'][$rCid],
                                            $csRCo,
                                            is_array($stRead['dismissedNotificationIds'] ?? null) ? $stRead['dismissedNotificationIds'] : [],
                                            is_array($stRead['recordHistory'] ?? null) ? $stRead['recordHistory'] : [],
                                            $rCid,
                                            false,
                                            $stRead
                                        );
                                    }
                                }
                                $evRead = evaluateAchievementsServer($pdo, $stRead, $rCid, 'READ_ORBITA', ['isStudentActor' => true]);
                                if (!empty($evRead['modifiedCompanyIds'])) {
                                    $stRead['version'] = ((int)($stRead['version'] ?? 0)) + 1;
                                    $stRead['lastUpdated'] = $nowReadMs;
                                    $csUpdReadStmt = $pdo->prepare("INSERT OR REPLACE INTO company_state (company_id, data, version, updated_at) VALUES (:cid, :data, MAX(COALESCE((SELECT version FROM company_state WHERE company_id = :cid), 0) + 1, :ver), :upd)");
                                    foreach ($evRead['modifiedCompanyIds'] as $mReadCid) {
                                        $mReadCidStr = (string)$mReadCid;
                                        if ($mReadCidStr === '' || !isset($stRead['companies'][$mReadCidStr]) || !is_array($stRead['companies'][$mReadCidStr])) continue;
                                        $stRead['companies'][$mReadCidStr]['updatedAt'] = $nowReadMs;
                                        $csUpdReadStmt->execute([
                                            ':cid' => $mReadCidStr,
                                            ':data' => json_encode($stRead['companies'][$mReadCidStr], JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES),
                                            ':ver' => (int)$stRead['version'],
                                            ':upd' => $nowReadMs
                                        ]);
                                    }
                                    $pdo->prepare("UPDATE state SET data = :d, updated_at = CURRENT_TIMESTAMP WHERE id = 'current'")
                                        ->execute([':d' => json_encode($stRead, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES)]);
                                    syncStateMeta($pdo, $stRead);
                                }
                            }
                        }
                    } catch (\Throwable $e) {
                        error_log('[MARS-KET] news/view medal eval error: ' . $e->getMessage());
                    }
                }
            }
            $stmtGet = $pdo->prepare("SELECT views, COALESCE(vip_views, 0) AS vip_views FROM news_views WHERE article_id = :id");
            $stmtGet->execute([':id' => $articleId]);
            $vRow = $stmtGet->fetch();
            $stmtGet->closeCursor();
            commitTx($pdo);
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
            $wAuth = verifySession($pdo);
            if (empty($wAuth['authorized']) && empty($wAuth['isStudent']) && empty($wAuth['isVip']) && empty($wAuth['isTeacher'])) {
                http_response_code(401);
                echo json_encode(['error' => 'SESSION_REQUIRED', 'message' => 'Sesión requerida para consultar el teletipo de Órbita.'], JSON_UNESCAPED_UNICODE);
                exit;
            }
            $sectionMap = [
                'nasa' => 'nasa',
                'lanzamientos' => 'launch',
                'tecnologia' => 'technology',
                'industria' => 'industry',
                'juguetes' => 'lego'
            ];
            $rawSection = strtolower(trim((string)($_GET['section'] ?? '')));
            $secKey = isset($sectionMap[$rawSection]) ? $rawSection : '';
            $isTeacherWire = !empty($wAuth['isTeacher']) || !empty($wAuth['isCoordinator']) || !empty($wAuth['authorized']);
            if ($secKey === '' && !$isTeacherWire) {
                $secKey = 'lanzamientos';
            }
            $rawQ = trim((string)($_GET['q'] ?? 'rocket'));
            $rawQ = preg_replace('/[^\p{L}\p{N}\s_-]+/u', ' ', $rawQ);
            $rawQ = trim(mb_substr((string)$rawQ, 0, 60, 'UTF-8'));
            $q = $secKey !== '' ? $sectionMap[$secKey] : ($rawQ !== '' ? $rawQ : 'rocket');
            $forceReq = ((string)($_GET['force'] ?? '0') === '1');
            $nowSec = time();

            if ($forceReq) {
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
    error_log('[MARS-KET] Unhandled API exception [' . ($endpoint ?? '') . ']: ' . $e->getMessage() . ' @ ' . $e->getFile() . ':' . $e->getLine());
    http_response_code(500);
    echo json_encode([
        'error' => 'INTERNAL_SERVER_ERROR',
        'message' => 'Error interno del servidor. Inténtalo de nuevo.'
    ], JSON_UNESCAPED_UNICODE);
}
