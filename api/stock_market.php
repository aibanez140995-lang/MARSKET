<?php
// api/stock_market.php
// Motor Atómico de Bolsa de Fase III («Modo Avanzado» Opcional) — MARS-KET OS
// Tablas SQLite dedicadas: stock_sessions, stock_portfolios, stock_orders (PRAGMA user_version = 1142)

declare(strict_types=1);

const STOCK_MARKET_INITIAL_CASH = 1000.0;
const STOCK_MARKET_BASE_IPO_PRICE = 10.0;
const STOCK_MARKET_MIN_PRICE = 2.0;
const STOCK_MARKET_MAX_SESSION_MOVE_PCT = 8.0;
const STOCK_MARKET_DEFAULT_DEMAND_VOL_FLOOR = 500.0;
const STOCK_MARKET_IGE_CORE_FACTOR = 1.2;
const STOCK_MARKET_ORBITA_PUB_PCT = 1.5;
const STOCK_MARKET_SCARCITY_OCCUPANCY_THRESHOLD = 0.75;

function ensureStockMarketTablesServer(\PDO $pdo): void {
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
}

function getStockMarketDefaultConfigServer(): array {
    return [
        'engine' => 'mixed',
        'demandWeightPct' => 15,
        'demandCapPct' => 2.0,
        'selfInvestPolicy' => 'forbid',
        'diversificationCapPct' => 40,
        'supplyMode' => 'unlimited',
        'supplyTotalShares' => 1000,
        'duelScale' => 'zerosum',
        'feePct' => 1.0,
        'minBuysForRanking' => 2,
        'minInvestedUsdForRanking' => 500
    ];
}

function normalizeStockMarketConfigServer($raw): array {
    $def = getStockMarketDefaultConfigServer();
    if (!is_array($raw)) {
        return $def;
    }
    $engine = strtolower(trim((string)($raw['engine'] ?? $def['engine'])));
    if (!in_array($engine, ['mixed', 'fundamentals'], true)) $engine = 'mixed';

    $demandWeightPct = isset($raw['demandWeightPct']) && is_numeric($raw['demandWeightPct'])
        ? (int)round((float)$raw['demandWeightPct'])
        : $def['demandWeightPct'];
    $demandWeightPct = max(5, min(30, $demandWeightPct));

    $demandCapPct = isset($raw['demandCapPct']) && is_numeric($raw['demandCapPct'])
        ? round((float)$raw['demandCapPct'], 2)
        : $def['demandCapPct'];
    $demandCapPct = max(0.5, min(4.0, $demandCapPct));

    $selfPolicy = strtolower(trim((string)($raw['selfInvestPolicy'] ?? $def['selfInvestPolicy'])));
    if (!in_array($selfPolicy, ['forbid', 'low', 'std'], true)) $selfPolicy = 'forbid';

    $divCapPct = isset($raw['diversificationCapPct']) && is_numeric($raw['diversificationCapPct'])
        ? (int)round((float)$raw['diversificationCapPct'])
        : $def['diversificationCapPct'];
    $divCapPct = max(25, min(50, $divCapPct));

    $supplyMode = strtolower(trim((string)($raw['supplyMode'] ?? $def['supplyMode'])));
    if (!in_array($supplyMode, ['unlimited', 'limited'], true)) $supplyMode = 'unlimited';

    $supplyTotal = isset($raw['supplyTotalShares']) && is_numeric($raw['supplyTotalShares'])
        ? (int)round((float)$raw['supplyTotalShares'])
        : $def['supplyTotalShares'];
    $supplyTotal = max(500, min(10000, $supplyTotal));

    $duelScale = strtolower(trim((string)($raw['duelScale'] ?? $def['duelScale'])));
    if (!in_array($duelScale, ['zerosum', 'v2173'], true)) $duelScale = 'zerosum';

    $feePct = isset($raw['feePct']) && is_numeric($raw['feePct'])
        ? round((float)$raw['feePct'], 2)
        : $def['feePct'];
    $feePct = max(0.0, min(3.0, $feePct));

    $minBuys = isset($raw['minBuysForRanking']) && is_numeric($raw['minBuysForRanking'])
        ? (int)round((float)$raw['minBuysForRanking'])
        : $def['minBuysForRanking'];
    $minBuys = max(1, min(10, $minBuys));

    $minInv = isset($raw['minInvestedUsdForRanking']) && is_numeric($raw['minInvestedUsdForRanking'])
        ? round((float)$raw['minInvestedUsdForRanking'], 2)
        : $def['minInvestedUsdForRanking'];
    $minInv = max(0.0, min(1000.0, $minInv));

    return [
        'engine' => $engine,
        'demandWeightPct' => $demandWeightPct,
        'demandCapPct' => $demandCapPct,
        'selfInvestPolicy' => $selfPolicy,
        'diversificationCapPct' => $divCapPct,
        'supplyMode' => $supplyMode,
        'supplyTotalShares' => $supplyTotal,
        'duelScale' => $duelScale,
        'feePct' => $feePct,
        'minBuysForRanking' => $minBuys,
        'minInvestedUsdForRanking' => $minInv
    ];
}

function computeStockIpoPriceServer(float $igeVal): float {
    $raw = STOCK_MARKET_BASE_IPO_PRICE + (($igeVal - 50.0) * 0.12);
    return round(max(4.0, min(16.0, $raw)), 2);
}

function getStockDuelBridgeBonusPctServer(int $rank, int $groupSize, string $duelScale = 'zerosum'): float {
    if ($rank <= 0) return 0.0;
    $isZeroSum = ($duelScale !== 'v2173');
    if ($groupSize > 4) {
        $table = $isZeroSum
            ? [4.0, 2.0, 1.0, 0.0, 0.0, -1.0, -2.0, -4.0]
            : [6.0, 4.0, 2.0, 1.0, 0.0, 0.0, -2.0, -4.0];
    } elseif ($groupSize === 3) {
        $table = $isZeroSum
            ? [3.0, 0.0, -3.0]
            : [6.0, 2.0, -3.0];
    } else {
        $table = $isZeroSum
            ? [3.0, 1.0, -1.0, -3.0]
            : [6.0, 2.0, 0.0, -3.0];
    }
    return (float)($table[$rank - 1] ?? 0.0);
}

function getStockSelfCapPctServer(array $cfg): int {
    $p = (string)($cfg['selfInvestPolicy'] ?? 'forbid');
    if ($p === 'forbid') return 0;
    if ($p === 'low') return 20;
    return (int)($cfg['diversificationCapPct'] ?? 40);
}

function formatMadridWeekdayLabelEs(int $isoDow): string {
    $names = [
        1 => 'Lunes',
        2 => 'Martes',
        3 => 'Miércoles',
        4 => 'Jueves',
        5 => 'Viernes',
        6 => 'Sábado',
        7 => 'Domingo'
    ];
    return $names[$isoDow] ?? 'Lunes';
}

function getNextScheduledStockCutoffServer(int $nowMs): array {
    $tz = new \DateTimeZone('Europe/Madrid');
    $nowSec = (int)floor($nowMs / 1000);
    $dt = (new \DateTimeImmutable('@' . $nowSec))->setTimezone($tz);
    $dow = (int)$dt->format('N');
    $hour = (int)$dt->format('G');
    $minute = (int)$dt->format('i');

    $cursor = $dt->setTime(8, 0, 0);
    if (!in_array($dow, [1, 3, 5], true) || ($hour > 8) || ($hour === 8 && $minute >= 0)) {
        $cursor = $cursor->modify('+1 day');
        $guard = 0;
        while (!in_array((int)$cursor->format('N'), [1, 3, 5], true) && $guard < 7) {
            $cursor = $cursor->modify('+1 day');
            $guard++;
        }
    }
    $cutDow = (int)$cursor->format('N');
    $cutMs = $cursor->getTimestamp() * 1000;
    return [
        'cutoffMs' => $cutMs,
        'sessionKey' => 'CUT-' . $cursor->format('Y-m-d'),
        'labelEs' => formatMadridWeekdayLabelEs($cutDow) . ' 08:00',
        'shortLabelEs' => mb_substr(formatMadridWeekdayLabelEs($cutDow), 0, 3, 'UTF-8') . ' 08:00',
        'dateIso' => $cursor->format('Y-m-d')
    ];
}

function getScheduledStockCutoffsBetweenServer(int $afterMs, int $upToMs): array {
    if ($upToMs <= $afterMs) return [];
    $tz = new \DateTimeZone('Europe/Madrid');
    $startSec = (int)floor(max(0, $afterMs) / 1000);
    $endSec = (int)floor($upToMs / 1000);
    $cursor = (new \DateTimeImmutable('@' . $startSec))->setTimezone($tz)->setTime(8, 0, 0);
    $endDt = (new \DateTimeImmutable('@' . $endSec))->setTimezone($tz);

    $out = [];
    $guard = 0;
    while ($cursor->getTimestamp() <= $endDt->getTimestamp() && $guard < 400) {
        $dow = (int)$cursor->format('N');
        $cMs = $cursor->getTimestamp() * 1000;
        if (in_array($dow, [1, 3, 5], true) && $cMs > $afterMs && $cMs <= $upToMs) {
            $out[] = [
                'cutoffMs' => $cMs,
                'sessionKey' => 'CUT-' . $cursor->format('Y-m-d'),
                'labelEs' => formatMadridWeekdayLabelEs($dow) . ' 08:00',
                'dateIso' => $cursor->format('Y-m-d')
            ];
        }
        $cursor = $cursor->modify('+1 day');
        $guard++;
    }
    return $out;
}

function allocateProportionalSharesServer(array $requests, int $availableShares): array {
    $avail = max(0, $availableShares);
    $result = [];
    $totalReq = 0;
    foreach ($requests as $req) {
        $id = (string)($req['id'] ?? '');
        $qty = max(0, (int)($req['desiredQty'] ?? 0));
        $result[$id] = 0;
        $totalReq += $qty;
    }
    if ($avail <= 0 || $totalReq <= 0) {
        return $result;
    }
    if ($totalReq <= $avail) {
        foreach ($requests as $req) {
            $result[(string)$req['id']] = max(0, (int)($req['desiredQty'] ?? 0));
        }
        return $result;
    }

    $assigned = 0;
    $remainders = [];
    foreach ($requests as $req) {
        $id = (string)$req['id'];
        $qty = max(0, (int)($req['desiredQty'] ?? 0));
        if ($qty <= 0) continue;
        $exact = ($avail * $qty) / $totalReq;
        $base = (int)floor($exact);
        if ($base > $qty) $base = $qty;
        $result[$id] = $base;
        $assigned += $base;
        $remainders[] = [
            'id' => $id,
            'rem' => $exact - $base,
            'qty' => $qty,
            'createdAt' => (int)($req['createdAt'] ?? 0)
        ];
    }

    $leftover = $avail - $assigned;
    usort($remainders, function (array $a, array $b): int {
        $diff = $b['rem'] <=> $a['rem'];
        if ($diff !== 0) return $diff;
        $tsDiff = $a['createdAt'] <=> $b['createdAt'];
        if ($tsDiff !== 0) return $tsDiff;
        return strcmp($a['id'], $b['id']);
    });

    foreach ($remainders as $item) {
        if ($leftover <= 0) break;
        $id = $item['id'];
        if ($result[$id] < $item['qty']) {
            $result[$id]++;
            $leftover--;
        }
    }
    return $result;
}

function getStockRoleLabelForInvestorServer(string $roleKey): string {
    $norm = strtoupper(trim($roleKey));
    if ($norm === 'OPERACIONES_IA') return 'OPS';
    return $norm !== '' ? $norm : 'ROL';
}

function sanitizeStockDisplayLabelServer(string $raw, int $maxLen = 80): string {
    $clean = trim(preg_replace('/\s+/', ' ', strip_tags($raw)) ?? '');
    if ($maxLen > 0 && mb_strlen($clean, 'UTF-8') > $maxLen) {
        $clean = mb_substr($clean, 0, $maxLen, 'UTF-8');
    }
    return $clean;
}

function resolveStockCompanyDisplayNameServer(string $cid, array $co): string {
    $rawName = trim((string)($co['name'] ?? ''));
    $ncr = is_array($co['nameChangeRequest'] ?? null) ? $co['nameChangeRequest'] : null;
    if ($ncr && strtoupper(trim((string)($ncr['status'] ?? ''))) === 'APROBADO') {
        $prop = trim((string)($ncr['proposedName'] ?? ''));
        $ncrTs = max((int)($ncr['resolvedAt'] ?? 0), (int)($ncr['updatedAt'] ?? 0));
        $nameTs = (int)($co['nameUpdatedAt'] ?? 0);
        if ($prop !== '' && $prop !== 'Propuesta en Documento Drive' && ($rawName === '' || $rawName === $cid || $ncrTs >= $nameTs)) {
            $rawName = $prop;
        }
    }
    $clean = sanitizeStockDisplayLabelServer($rawName, 80);
    if ($clean !== '') {
        return $clean;
    }
    return sanitizeStockDisplayLabelServer($cid, 80);
}

function normalizeStockAsciiUpperServer(string $raw): string {
    $s = mb_strtoupper(trim($raw), 'UTF-8');
    $s = strtr($s, [
        'Á' => 'A', 'À' => 'A', 'Ä' => 'A', 'Â' => 'A', 'Ã' => 'A',
        'É' => 'E', 'È' => 'E', 'Ë' => 'E', 'Ê' => 'E',
        'Í' => 'I', 'Ì' => 'I', 'Ï' => 'I', 'Î' => 'I',
        'Ó' => 'O', 'Ò' => 'O', 'Ö' => 'O', 'Ô' => 'O', 'Õ' => 'O',
        'Ú' => 'U', 'Ù' => 'U', 'Ü' => 'U', 'Û' => 'U',
        'Ñ' => 'N', 'Ç' => 'C'
    ]);
    $ascii = @iconv('UTF-8', 'ASCII//TRANSLIT//IGNORE', $s);
    if (is_string($ascii) && $ascii !== '') {
        $s = strtoupper($ascii);
    }
    return $s;
}

function enrichStockPricesWithLiveCompaniesServer(array $prices, array $state): array {
    $companies = is_array($state['companies'] ?? null) ? $state['companies'] : [];
    foreach ($prices as $cid => &$entry) {
        if (!is_array($entry)) continue;
        $cStr = (string)$cid;
        $co = is_array($companies[$cStr] ?? null) ? $companies[$cStr] : null;
        if (!$co) continue;
        $liveName = resolveStockCompanyDisplayNameServer($cStr, $co);
        if ($liveName !== '') {
            $entry['name'] = $liveName;
        }
        $entry['ticker'] = buildStockTickerFromCompanyServer($cStr, $co);
        $liveCls = strtoupper(trim((string)($co['classGroup'] ?? '')));
        if ($liveCls !== '') {
            $entry['classGroup'] = $liveCls;
        }
    }
    unset($entry);
    return $prices;
}

function resolveStockMarketScopeForCallerServer(array $auth, array $state, ?string $requestedScope = null): array {
    if (!empty($auth['isVip'])) {
        return ['ok' => false, 'status' => 403, 'error' => 'VIP_NO_STOCK', 'message' => 'El acceso VIP-0000 no incluye la Bolsa.'];
    }

    $flags = normalizeFeatureFlagsServer($state['config']['featureFlags'] ?? null);
    $smFlag = (string)($flags['stockMarket'] ?? 'off');
    $isCoord = !empty($auth['isCoordinator']);
    $isTeacher = $isCoord || !empty($auth['isTeacher']) || !empty($auth['isAdmin']);
    $isStudent = !empty($auth['isStudent']) && !empty($auth['coId']);
    $isGuest = !empty($auth['isStockGuest']) && !empty($auth['guestId']);

    if ($isStudent) {
        $coId = (string)$auth['coId'];
        $co = is_array($state['companies'][$coId] ?? null) ? $state['companies'][$coId] : null;
        if (!$co) {
            return ['ok' => false, 'status' => 404, 'error' => 'COMPANY_NOT_FOUND', 'message' => 'Startup no encontrada.'];
        }
        $isTest = isTestCompanyArr($co, $coId);
        $enabledForCo = isFeatureEnabledServer('stockMarket', $state, $co, $coId);
        if (!$enabledForCo) {
            return ['ok' => false, 'status' => 403, 'error' => 'STOCK_DISABLED', 'message' => 'La Bolsa no está activada para tu grupo en este momento.'];
        }
        $rawRole = function_exists('normalizeStudentRawRoleServer')
            ? normalizeStudentRawRoleServer((string)($auth['role'] ?? ''))
            : strtoupper(trim((string)($auth['role'] ?? '')));
        if ($rawRole === '') {
            return ['ok' => false, 'status' => 403, 'error' => 'INVALID_ROLE', 'message' => 'Rol no autorizado.'];
        }
        $coName = resolveStockCompanyDisplayNameServer($coId, $co);
        $roleShort = getStockRoleLabelForInvestorServer($rawRole);
        return [
            'ok' => true,
            'scope' => $isTest ? 'test' : 'promo',
            'investorId' => 'S:' . $coId . ':' . $rawRole,
            'investorKind' => 'student',
            'companyId' => $coId,
            'roleKey' => $rawRole,
            'displayLabel' => $coName . '-' . $roleShort,
            'classGroup' => strtoupper(trim((string)($co['classGroup'] ?? 'A'))),
            'isCoord' => false,
            'isTeacher' => false,
            'isGuest' => false,
            'featureMode' => $smFlag
        ];
    }

    if ($isGuest) {
        if ($smFlag !== 'all') {
            return ['ok' => false, 'status' => 403, 'error' => 'STOCK_DISABLED', 'message' => 'La Bolsa no está abierta para la promoción en este momento.'];
        }
        $guestId = preg_replace('/[^A-Za-z0-9_-]/', '', (string)$auth['guestId']);
        $guestAlias = sanitizeStockDisplayLabelServer((string)($auth['guestAlias'] ?? $guestId));
        return [
            'ok' => true,
            'scope' => 'promo',
            'investorId' => 'G:' . $guestId,
            'investorKind' => 'guest',
            'companyId' => null,
            'roleKey' => 'GUEST',
            'displayLabel' => $guestAlias !== '' ? $guestAlias : $guestId,
            'classGroup' => 'CLAUSTRO',
            'isCoord' => false,
            'isTeacher' => false,
            'isGuest' => true,
            'featureMode' => $smFlag
        ];
    }

    if ($isTeacher) {
        $req = ($requestedScope !== null) ? strtolower(trim($requestedScope)) : '';
        if ($smFlag === 'off' && !$isCoord) {
            return ['ok' => false, 'status' => 403, 'error' => 'STOCK_DISABLED', 'message' => 'La Bolsa está desactivada por Coordinación.'];
        }
        $scope = 'promo';
        if ($smFlag === 'test' || $smFlag === 'off') {
            $scope = 'test';
        } elseif ($req === 'test' && $isCoord) {
            $scope = 'test';
        } elseif ($req === 'promo' && $isCoord) {
            $scope = 'promo';
        }
        $tRole = strtoupper(trim((string)($auth['role'] ?? 'DOCENTE')));
        $tName = sanitizeStockDisplayLabelServer((string)($state['config']['teachers'][$tRole]['name'] ?? ('PROFE-' . $tRole)));
        return [
            'ok' => true,
            'scope' => $scope,
            'investorId' => 'T:' . $tRole,
            'investorKind' => 'teacher',
            'companyId' => null,
            'roleKey' => $tRole,
            'displayLabel' => $tName !== '' ? $tName : ('PROFE-' . $tRole),
            'classGroup' => 'CLAUSTRO',
            'isCoord' => $isCoord,
            'isTeacher' => true,
            'isGuest' => false,
            'featureMode' => $smFlag
        ];
    }

    return ['ok' => false, 'status' => 401, 'error' => 'UNAUTHORIZED', 'message' => 'Sesión requerida para acceder a la Bolsa.'];
}

function loadReconciledStateForStockServer(\PDO $pdo): array {
    $stmt = $pdo->query("SELECT data FROM state WHERE id = 'current'");
    $row = $stmt ? $stmt->fetch() : null;
    if ($stmt) $stmt->closeCursor();
    $state = ($row && !empty($row['data'])) ? json_decode($row['data'], true) : [];
    if (!is_array($state)) $state = [];
    if (function_exists('ensureTestCompaniesInState')) {
        ensureTestCompaniesInState($state);
    }
    if (!empty($state['companies']) && is_array($state['companies']) && function_exists('reconcileCompanyFromStateToCompanyState')) {
        try {
            $csStmt = $pdo->query("SELECT company_id, data FROM company_state");
            if ($csStmt) {
                $dismIds = is_array($state['dismissedNotificationIds'] ?? null) ? $state['dismissedNotificationIds'] : [];
                $recHist = is_array($state['recordHistory'] ?? null) ? $state['recordHistory'] : [];
                while ($csRow = $csStmt->fetch()) {
                    $csCid = (string)($csRow['company_id'] ?? '');
                    if ($csCid === '' || empty($csRow['data']) || !isset($state['companies'][$csCid]) || !is_array($state['companies'][$csCid])) continue;
                    $csCo = json_decode($csRow['data'], true);
                    if (is_array($csCo)) {
                        $state['companies'][$csCid] = reconcileCompanyFromStateToCompanyState(
                            $state['companies'][$csCid],
                            $csCo,
                            $dismIds,
                            $recHist,
                            $csCid,
                            true,
                            $state
                        );
                    }
                }
                $csStmt->closeCursor();
            }
        } catch (\Throwable $e) {}
    }
    return $state;
}

function computeStockActiveSanctionMapServer(array $co): array {
    $revIds = array_flip(is_array($co['revokedSanctionIds'] ?? null) ? array_map('strval', $co['revokedSanctionIds']) : []);
    $map = [];
    foreach (($co['sanctions'] ?? []) as $idx => $sanc) {
        if (!is_array($sanc)) continue;
        $sid = trim((string)($sanc['id'] ?? ('IDX-' . $idx)));
        if ($sid === '' || !empty($sanc['revoked']) || isset($revIds[$sid])) continue;
        $amt = abs((float)($sanc['amount'] ?? 0));
        $tier = ($amt >= 200.0) ? 'grave' : (($amt >= 100.0) ? 'mod' : 'leve');
        $map[$sid] = $tier;
    }
    return $map;
}

function stockSanctionTierToPctServer(string $tier): float {
    if ($tier === 'grave') return 6.0;
    if ($tier === 'mod') return 4.0;
    return 2.0;
}

function buildStockTickerFromCompanyServer(string $cid, array $co): string {
    $displayName = resolveStockCompanyDisplayNameServer($cid, $co);
    if ($displayName !== '' && $displayName !== $cid) {
        $upper = normalizeStockAsciiUpperServer($displayName);
        $words = preg_split('/[^A-Z0-9]+/', $upper, -1, PREG_SPLIT_NO_EMPTY) ?: [];
        if (!empty($words)) {
            $first = (string)$words[0];
            if (strlen($first) >= 3) {
                return substr($first, 0, 8);
            }
            $joined = implode('', $words);
            if ($joined !== '') {
                return substr($joined, 0, 8);
            }
        }
    }
    $fallbackUpper = normalizeStockAsciiUpperServer((string)($co['name'] ?? $cid));
    $fallbackWords = preg_split('/[^A-Z0-9]+/', $fallbackUpper, -1, PREG_SPLIT_NO_EMPTY) ?: [];
    if (!empty($fallbackWords)) {
        $joinedFallback = implode('', $fallbackWords);
        if ($joinedFallback !== '') {
            return substr($joinedFallback, 0, 8);
        }
    }
    $clean = preg_replace('/[^A-Z0-9]/', '', strtoupper($cid)) ?? '';
    return substr($clean !== '' ? $clean : 'STAR', 0, 7);
}

function computeCompanyStockFundamentalsSnapshotServer(\PDO $pdo, array $state, string $scope): array {
    $deletedSet = array_flip(is_array($state['deletedCompanyIds'] ?? null) ? array_map('strval', $state['deletedCompanyIds']) : []);
    $cardMetrics = function_exists('computeAllCardMetricsServer') ? computeAllCardMetricsServer($pdo, $state) : [];

    // División actual en Duelos 4x8 (ruta real: duels.scopes.<scope>.windows + memberIds)
    $duelDivByCo = [];
    $duelsNorm = function_exists('normalizeDuelsStateServer')
        ? normalizeDuelsStateServer($state['duels'] ?? [])
        : (is_array($state['duels'] ?? null) ? $state['duels'] : []);
    $duelWins = $duelsNorm['scopes'][$scope]['windows'] ?? ($state['duels'][$scope]['windows'] ?? []);
    if (is_array($duelWins)) {
        foreach ($duelWins as $dw) {
            if (!is_array($dw)) continue;
            foreach (($dw['groups'] ?? []) as $grp) {
                if (!is_array($grp)) continue;
                $divNum = (int)($grp['division'] ?? 0);
                $mIds = is_array($grp['memberIds'] ?? null) ? $grp['memberIds'] : [];
                if (empty($mIds) && is_array($grp['members'] ?? null)) {
                    $mIds = $grp['members'];
                }
                foreach ($mIds as $mEntry) {
                    $mCid = is_array($mEntry) ? (string)($mEntry['coId'] ?? '') : (is_scalar($mEntry) ? (string)$mEntry : '');
                    if ($mCid !== '' && $mCid !== 'AEE_INDEX_VIRTUAL' && $divNum > 0) {
                        $duelDivByCo[$mCid] = $divNum;
                    }
                }
            }
        }
    }

    $out = [];
    foreach (($state['companies'] ?? []) as $cid => $co) {
        $cidStr = (string)$cid;
        if (!is_array($co) || isset($deletedSet[$cidStr])) continue;
        $isTest = isTestCompanyArr($co, $cidStr);
        if ($scope === 'test' && !$isTest) continue;
        if ($scope === 'promo' && $isTest) continue;

        $cm = is_array($cardMetrics[$cidStr] ?? null) ? $cardMetrics[$cidStr] : [];
        $coordBd = is_array($cm['coordBreakdown'] ?? null) ? $cm['coordBreakdown'] : [];
        $igePublic = round((float)($coordBd['finalIgePublic'] ?? $cm['private']['igePublic'] ?? $cm['public']['ige'] ?? 50.0), 2);
        $penaltyPts = (float)($coordBd['penalties']['totalPts'] ?? $cm['private']['penaltyPts'] ?? 0.0);
        $rawIgeNoSanctions = isset($coordBd['rawIgeExact']) && is_numeric($coordBd['rawIgeExact'])
            ? (float)$coordBd['rawIgeExact']
            : (isset($coordBd['rawIge']) && is_numeric($coordBd['rawIge'])
                ? (float)$coordBd['rawIge']
                : ($igePublic + $penaltyPts));
        $wTotal = isset($coordBd['wTotal']) && is_numeric($coordBd['wTotal'])
            ? max(1.0, (float)$coordBd['wTotal'])
            : 100.0;
        $scaleW = 100.0 / $wTotal;

        // Extraer impacto de publicaciones en Órbita. (con escala real $scaleW) para que igeCore sea ortogonal a +1,5 %/publicación
        $prPubCount = (int)($cm['private']['brandSummary']['prPubCount'] ?? 0);
        $orbitaPubPts = 0.0;
        $blocks = $coordBd['blocks'] ?? [];
        if (is_array($blocks)) {
            foreach ($blocks as $blk) {
                if (($blk['key'] ?? '') === 'brand' && is_array($blk['detail'] ?? null)) {
                    $prPubCount = (int)($blk['detail']['prPubCount'] ?? $prPubCount);
                    $wBrand = (float)($blk['weight'] ?? 15.0);
                    $orbitaRatio = min(1.0, $prPubCount / 4.0);
                    $orbitaPubPts = $wBrand * (3.5 / 15.0) * $orbitaRatio * $scaleW;
                    break;
                }
            }
        }
        $igeCore = round(max(0.0, min(100.0, $rawIgeNoSanctions - $orbitaPubPts)), 2);

        $verFlights = 0;
        foreach (($co['flightTests'] ?? []) as $ft) {
            if (is_array($ft) && !empty($ft['verified'])) $verFlights++;
        }

        $out[$cidStr] = [
            'cid' => $cidStr,
            'ticker' => buildStockTickerFromCompanyServer($cidStr, $co),
            'name' => resolveStockCompanyDisplayNameServer($cidStr, $co),
            'classGroup' => strtoupper(trim((string)($co['classGroup'] ?? 'A'))),
            'division' => (int)($duelDivByCo[$cidStr] ?? 0),
            'igePublic' => $igePublic,
            'igeCore' => $igeCore,
            'prPubCount' => $prPubCount,
            'verifiedFlights' => $verFlights,
            'penaltyMap' => computeStockActiveSanctionMapServer($co)
        ];
    }
    return $out;
}

function collectSettledDuelStockBridgesServer(array $state, string $scope): array {
    $out = [];
    $duelsNorm = function_exists('normalizeDuelsStateServer')
        ? normalizeDuelsStateServer($state['duels'] ?? [])
        : (is_array($state['duels'] ?? null) ? $state['duels'] : []);
    $wins = $duelsNorm['scopes'][$scope]['windows'] ?? ($state['duels'][$scope]['windows'] ?? []);
    if (!is_array($wins)) return $out;
    foreach ($wins as $w) {
        if (!is_array($w) || empty($w['settledAt'])) continue;
        $wId = (string)($w['id'] ?? '');
        $groupSizeByCo = [];
        if (is_array($w['groups'] ?? null)) {
            foreach ($w['groups'] as $grp) {
                if (!is_array($grp)) continue;
                $mIds = is_array($grp['memberIds'] ?? null) ? $grp['memberIds'] : [];
                $gSize = count($mIds) > 0 ? count($mIds) : (int)($grp['groupSize'] ?? 0);
                foreach ($mIds as $mEntry) {
                    $mCid = is_array($mEntry) ? (string)($mEntry['coId'] ?? '') : (is_scalar($mEntry) ? (string)$mEntry : '');
                    if ($mCid !== '' && $mCid !== 'AEE_INDEX_VIRTUAL' && $gSize > 0) {
                        $groupSizeByCo[$mCid] = $gSize;
                    }
                }
            }
        }
        $results = is_array($w['results'] ?? null) ? $w['results'] : [];
        foreach ($results as $cid => $res) {
            if (!is_array($res) || !empty($res['retired'])) continue;
            $cStr = (string)$cid;
            $bridgeKey = trim((string)($res['stockBridgeKey'] ?? ''));
            if ($bridgeKey === '' && $wId !== '') {
                $bridgeKey = 'DUEL_STOCK_' . $wId . '_' . $cStr;
            }
            if ($bridgeKey === '') continue;
            $groupSize = max(1, (int)($res['groupSize'] ?? ($groupSizeByCo[$cStr] ?? ($w['groupSize'] ?? 8))));
            $rank = (int)($res['rank'] ?? 0);
            if ($rank <= 0) continue;
            $out[$bridgeKey] = [
                'bridgeKey' => $bridgeKey,
                'windowId' => $wId,
                'cid' => $cStr,
                'rank' => $rank,
                'groupSize' => $groupSize
            ];
        }
    }
    return $out;
}

function resolveStockSessionPhaseServer(array $state, int $atMs): string {
    if (function_exists('getCurrentPhaseServer')) {
        $ph = strtoupper(trim((string)getCurrentPhaseServer($state, $atMs)));
        if ($ph !== '') return $ph;
    }
    $manual = strtoupper(trim((string)($state['config']['currentPhase'] ?? ($state['config']['phase'] ?? 'III'))));
    return $manual !== '' ? $manual : 'III';
}

function evaluateStockIpoMedalsIfNeededServer(\PDO $pdo, array &$state, string $scope, int $nowMs): array {
    $modifiedCompanyIds = [];
    if (!function_exists('evaluateAchievementsServer')) {
        return ['mutated' => false, 'modifiedCompanyIds' => []];
    }
    $deletedSet = array_flip(is_array($state['deletedCompanyIds'] ?? null) ? array_map('strval', $state['deletedCompanyIds']) : []);
    foreach (($state['companies'] ?? []) as $cid => $co) {
        $cidStr = (string)$cid;
        if (!is_array($co) || isset($deletedSet[$cidStr])) continue;
        $isTest = isTestCompanyArr($co, $cidStr);
        if ($scope === 'test' && !$isTest) continue;
        if ($scope === 'promo' && $isTest) continue;
        if (!isFeatureEnabledServer('medals', $state, $co, $cidStr)) continue;
        $ev = evaluateAchievementsServer($pdo, $state, $cidStr, 'STOCK_IPO', ['cutoffMs' => $nowMs]);
        if (!empty($ev['unlocked'])) {
            $modifiedCompanyIds[$cidStr] = true;
        }
        if (!empty($ev['modifiedCompanyIds']) && is_array($ev['modifiedCompanyIds'])) {
            foreach ($ev['modifiedCompanyIds'] as $mCid) {
                $modifiedCompanyIds[(string)$mCid] = true;
            }
        }
    }
    return ['mutated' => !empty($modifiedCompanyIds), 'modifiedCompanyIds' => array_keys($modifiedCompanyIds)];
}

function getLatestStockSessionRowServer(\PDO $pdo, string $scope): ?array {
    $stmt = $pdo->prepare("
        SELECT scope, session_seq, session_key, cutoff_ms, executed_at, status, phase, prices_json, meta_json
        FROM stock_sessions
        WHERE scope = :scope
        ORDER BY session_seq DESC
        LIMIT 1
    ");
    $stmt->execute([':scope' => $scope]);
    $row = $stmt->fetch(\PDO::FETCH_ASSOC);
    $stmt->closeCursor();
    return is_array($row) ? $row : null;
}

function ensureStockIpoSessionServer(\PDO $pdo, array $state, string $scope, int $nowMs, bool &$ipoInserted = false): array {
    ensureStockMarketTablesServer($pdo);
    $ipoInserted = false;
    $latest = getLatestStockSessionRowServer($pdo, $scope);
    if ($latest !== null) return $latest;

    $snap = computeCompanyStockFundamentalsSnapshotServer($pdo, $state, $scope);
    $p2FinalMap = ($scope === 'promo' && is_array($state['dividendHistory']['phase2']['phase2FinalIge'] ?? null))
        ? $state['dividendHistory']['phase2']['phase2FinalIge']
        : [];
    $bridges = collectSettledDuelStockBridgesServer($state, $scope);
    $curPhase = resolveStockSessionPhaseServer($state, $nowMs);

    $prices = [];
    foreach ($snap as $cid => $info) {
        $hasP2 = isset($p2FinalMap[$cid]) && is_numeric($p2FinalMap[$cid]);
        $ipoIge = $hasP2 ? (float)$p2FinalMap[$cid] : (float)$info['igePublic'];
        $ipoPrice = computeStockIpoPriceServer($ipoIge);
        $prices[$cid] = [
            'price' => $ipoPrice,
            'prevPrice' => $ipoPrice,
            'ipoPrice' => $ipoPrice,
            'changePct' => 0.0,
            'ticker' => $info['ticker'],
            'name' => $info['name'],
            'classGroup' => $info['classGroup'],
            'division' => $info['division'],
            'igePublic' => $info['igePublic'],
            'igeCore' => $info['igeCore'],
            'prPubCount' => $info['prPubCount'],
            'verifiedFlights' => $info['verifiedFlights'],
            'penaltyMap' => $info['penaltyMap'],
            'reason' => 'Salida a Bolsa (IPO) basada en IGE ' . number_format($ipoIge, 1, ',', '')
        ];
    }

    $meta = [
        'consumedDuelBridgeKeys' => array_keys($bridges),
        'ipoSource' => ($scope === 'promo' && !empty($p2FinalMap)) ? 'phase2FinalIge' : 'live_ige',
        'note' => 'Sesión inaugural #0 (IPO)'
    ];
    $pricesJson = json_encode($prices, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
    $metaJson = json_encode($meta, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
    $ins = $pdo->prepare("
        INSERT OR IGNORE INTO stock_sessions (scope, session_seq, session_key, cutoff_ms, executed_at, status, phase, prices_json, meta_json)
        VALUES (:scope, 0, 'IPO', :cutoff_ms, :exec_at, 'EXECUTED', :phase, :prices, :meta)
    ");
    $ins->execute([
        ':scope' => $scope,
        ':cutoff_ms' => $nowMs,
        ':exec_at' => $nowMs,
        ':phase' => $curPhase !== '' ? $curPhase : 'III',
        ':prices' => $pricesJson,
        ':meta' => $metaJson
    ]);
    $ipoInserted = ($ins->rowCount() > 0);
    return getLatestStockSessionRowServer($pdo, $scope) ?? [
        'scope' => $scope,
        'session_seq' => 0,
        'session_key' => 'IPO',
        'cutoff_ms' => $nowMs,
        'executed_at' => $nowMs,
        'status' => 'EXECUTED',
        'phase' => $curPhase,
        'prices_json' => $pricesJson,
        'meta_json' => $metaJson
    ];
}

function getStockStudentSharesByCompanyServer(\PDO $pdo, string $scope): array {
    $stmt = $pdo->prepare("SELECT holdings_json FROM stock_portfolios WHERE scope = :scope AND investor_kind = 'student'");
    $stmt->execute([':scope' => $scope]);
    $totals = [];
    while ($row = $stmt->fetch(\PDO::FETCH_ASSOC)) {
        $h = json_decode((string)($row['holdings_json'] ?? '{}'), true);
        if (!is_array($h)) continue;
        foreach ($h as $cid => $pos) {
            $qty = max(0, (int)($pos['qty'] ?? 0));
            if ($qty <= 0) continue;
            $cStr = (string)$cid;
            $totals[$cStr] = ($totals[$cStr] ?? 0) + $qty;
        }
    }
    $stmt->closeCursor();
    return $totals;
}

function getStockPortfolioRowServer(\PDO $pdo, string $scope, string $investorId): ?array {
    $stmt = $pdo->prepare("SELECT * FROM stock_portfolios WHERE scope = :scope AND investor_id = :iid LIMIT 1");
    $stmt->execute([':scope' => $scope, ':iid' => $investorId]);
    $row = $stmt->fetch(\PDO::FETCH_ASSOC);
    $stmt->closeCursor();
    return is_array($row) ? $row : null;
}

function ensureStockPortfolioRowServer(\PDO $pdo, array $ctx, int $nowMs): array {
    $existing = getStockPortfolioRowServer($pdo, $ctx['scope'], $ctx['investorId']);
    if ($existing !== null) {
        $newLabel = (string)($ctx['displayLabel'] ?? '');
        $newCls = (string)($ctx['classGroup'] ?? '');
        if (($newLabel !== '' && $newLabel !== (string)($existing['display_label'] ?? ''))
            || ($newCls !== '' && $newCls !== (string)($existing['class_group'] ?? ''))) {
            try {
                $updMeta = $pdo->prepare("UPDATE stock_portfolios SET display_label = :lbl, class_group = :cls WHERE scope = :scope AND investor_id = :iid");
                $updMeta->execute([
                    ':lbl' => $newLabel !== '' ? $newLabel : (string)($existing['display_label'] ?? ''),
                    ':cls' => $newCls !== '' ? $newCls : (string)($existing['class_group'] ?? ''),
                    ':scope' => $ctx['scope'],
                    ':iid' => $ctx['investorId']
                ]);
                if ($newLabel !== '') $existing['display_label'] = $newLabel;
                if ($newCls !== '') $existing['class_group'] = $newCls;
            } catch (\Throwable $e) {}
        }
        return $existing;
    }

    $ins = $pdo->prepare("
        INSERT OR IGNORE INTO stock_portfolios (
            scope, investor_id, investor_kind, company_id, role_key, display_label, class_group,
            cash_usd, holdings_json, executed_buys, active_sessions, ui_enabled, welcome_seen, updated_at
        ) VALUES (
            :scope, :iid, :kind, :cid, :rkey, :label, :cls,
            :cash, '{}', 0, 0, 0, 0, :ts
        )
    ");
    $ins->execute([
        ':scope' => $ctx['scope'],
        ':iid' => $ctx['investorId'],
        ':kind' => $ctx['investorKind'],
        ':cid' => $ctx['companyId'],
        ':rkey' => $ctx['roleKey'],
        ':label' => $ctx['displayLabel'],
        ':cls' => $ctx['classGroup'],
        ':cash' => STOCK_MARKET_INITIAL_CASH,
        ':ts' => $nowMs
    ]);
    return getStockPortfolioRowServer($pdo, $ctx['scope'], $ctx['investorId']) ?? [
        'scope' => $ctx['scope'],
        'investor_id' => $ctx['investorId'],
        'investor_kind' => $ctx['investorKind'],
        'company_id' => $ctx['companyId'],
        'role_key' => $ctx['roleKey'],
        'display_label' => $ctx['displayLabel'],
        'class_group' => $ctx['classGroup'],
        'cash_usd' => STOCK_MARKET_INITIAL_CASH,
        'holdings_json' => '{}',
        'executed_buys' => 0,
        'active_sessions' => 0,
        'ui_enabled' => 0,
        'welcome_seen' => 0,
        'updated_at' => $nowMs
    ];
}

function getStockPendingReservedUsdServer(\PDO $pdo, string $scope, string $investorId, ?string $excludeOrderId = null): float {
    $sql = "SELECT COALESCE(SUM(amount_usd), 0) FROM stock_orders WHERE scope = :scope AND investor_id = :iid AND side = 'buy' AND status = 'PENDING'";
    $params = [':scope' => $scope, ':iid' => $investorId];
    if ($excludeOrderId !== null && $excludeOrderId !== '') {
        $sql .= " AND id <> :exid";
        $params[':exid'] = $excludeOrderId;
    }
    $stmt = $pdo->prepare($sql);
    $stmt->execute($params);
    $val = (float)$stmt->fetchColumn();
    $stmt->closeCursor();
    return round(max(0.0, $val), 2);
}

function computeStockPortfolioValuationServer(array $portfolio, array $pricesMap): array {
    $cash = round((float)($portfolio['cash_usd'] ?? STOCK_MARKET_INITIAL_CASH), 2);
    $holdings = json_decode((string)($portfolio['holdings_json'] ?? '{}'), true);
    if (!is_array($holdings)) $holdings = [];
    $holdVal = 0.0;
    $costBasis = 0.0;
    $maxWeight = 0.0;
    $positions = [];
    foreach ($holdings as $cid => $pos) {
        if (!is_array($pos)) continue;
        $qty = max(0, (int)($pos['qty'] ?? 0));
        if ($qty <= 0) continue;
        $cStr = (string)$cid;
        $avg = (float)($pos['avgPrice'] ?? 0.0);
        $curPrice = isset($pricesMap[$cStr]['price']) ? (float)$pricesMap[$cStr]['price'] : $avg;
        $val = round($qty * $curPrice, 2);
        $cb = round((float)($pos['costBasis'] ?? ($qty * $avg)), 2);
        $holdVal += $val;
        $costBasis += $cb;
        $positions[] = [
            'cid' => $cStr,
            'ticker' => (string)($pricesMap[$cStr]['ticker'] ?? $cStr),
            'name' => (string)($pricesMap[$cStr]['name'] ?? $cStr),
            'qty' => $qty,
            'avgPrice' => round($avg, 2),
            'currentPrice' => round($curPrice, 2),
            'valueUsd' => $val,
            'costBasisUsd' => $cb,
            'pnlUsd' => round($val - $cb, 2),
            'pnlPct' => $cb > 0.0 ? round((($val - $cb) / $cb) * 100.0, 2) : 0.0
        ];
    }
    $netWorth = round($cash + $holdVal, 2);
    if ($netWorth > 0.0) {
        foreach ($positions as &$p) {
            $w = round(($p['valueUsd'] / $netWorth) * 100.0, 1);
            $p['weightPct'] = $w;
            if ($w > $maxWeight) $maxWeight = $w;
        }
        unset($p);
    }
    $retPct = round((($netWorth - STOCK_MARKET_INITIAL_CASH) / STOCK_MARKET_INITIAL_CASH) * 100.0, 2);
    return [
        'cashUsd' => $cash,
        'holdingsValueUsd' => round($holdVal, 2),
        'costBasisUsd' => round($costBasis, 2),
        'netWorthUsd' => $netWorth,
        'returnPct' => $retPct,
        'maxWeightPct' => round($maxWeight, 1),
        'positions' => $positions
    ];
}

function liquidateDeletedCompaniesInScopeServer(\PDO $pdo, string $scope, array $deletedSet, array $lastPrices, int $nowMs): void {
    if (empty($deletedSet)) return;
    $cancelStmt = $pdo->prepare("
        UPDATE stock_orders
        SET status = 'CANCELLED', note = 'Startup eliminada del curso', executed_at = :ts
        WHERE scope = :scope AND company_id = :cid AND status = 'PENDING'
    ");
    $cancelByOwnerStmt = $pdo->prepare("
        UPDATE stock_orders
        SET status = 'CANCELLED', note = 'Tu startup fue eliminada del curso', executed_at = :ts
        WHERE scope = :scope AND status = 'PENDING'
          AND (investor_id LIKE :prefix OR investor_id IN (SELECT investor_id FROM stock_portfolios WHERE scope = :scope AND company_id = :cid))
    ");
    $delOwnerPfStmt = $pdo->prepare("DELETE FROM stock_portfolios WHERE scope = :scope AND (company_id = :cid OR investor_id LIKE :prefix)");
    foreach (array_keys($deletedSet) as $delCid) {
        $cStr = (string)$delCid;
        $prefix = 'S:' . $cStr . ':%';
        $cancelStmt->execute([':ts' => $nowMs, ':scope' => $scope, ':cid' => $cStr]);
        $cancelByOwnerStmt->execute([':ts' => $nowMs, ':scope' => $scope, ':prefix' => $prefix, ':cid' => $cStr]);
        $delOwnerPfStmt->execute([':scope' => $scope, ':cid' => $cStr, ':prefix' => $prefix]);
    }

    $pStmt = $pdo->prepare("SELECT investor_id, cash_usd, holdings_json FROM stock_portfolios WHERE scope = :scope");
    $pStmt->execute([':scope' => $scope]);
    $updStmt = $pdo->prepare("UPDATE stock_portfolios SET cash_usd = :cash, holdings_json = :hjson, updated_at = :ts WHERE scope = :scope AND investor_id = :iid");
    while ($pRow = $pStmt->fetch(\PDO::FETCH_ASSOC)) {
        $h = json_decode((string)($pRow['holdings_json'] ?? '{}'), true);
        if (!is_array($h) || empty($h)) continue;
        $changed = false;
        $cash = (float)($pRow['cash_usd'] ?? STOCK_MARKET_INITIAL_CASH);
        foreach (array_keys($deletedSet) as $delCid) {
            $cStr = (string)$delCid;
            if (!isset($h[$cStr])) continue;
            $qty = max(0, (int)($h[$cStr]['qty'] ?? 0));
            $avg = (float)($h[$cStr]['avgPrice'] ?? STOCK_MARKET_BASE_IPO_PRICE);
            $liqPrice = isset($lastPrices[$cStr]['price']) ? (float)$lastPrices[$cStr]['price'] : $avg;
            if ($qty > 0) {
                $cash = round($cash + ($qty * $liqPrice), 2);
            }
            unset($h[$cStr]);
            $changed = true;
        }
        if ($changed) {
            $updStmt->execute([
                ':cash' => $cash,
                ':hjson' => json_encode($h, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES),
                ':ts' => $nowMs,
                ':scope' => $scope,
                ':iid' => (string)$pRow['investor_id']
            ]);
        }
    }
    $pStmt->closeCursor();
}

function executeStockMarketCutTxServer(
    \PDO $pdo,
    array &$state,
    string $scope,
    string $sessionKey,
    int $cutoffMs,
    bool $applyLiveFundamentals,
    bool &$stateMutated
): array {
    ensureStockMarketTablesServer($pdo);
    $chk = $pdo->prepare("SELECT session_seq FROM stock_sessions WHERE scope = :scope AND session_key = :skey LIMIT 1");
    $chk->execute([':scope' => $scope, ':skey' => $sessionKey]);
    $existsSeq = $chk->fetchColumn();
    $chk->closeCursor();
    if ($existsSeq !== false) {
        return ['ok' => true, 'alreadyExecuted' => true, 'sessionKey' => $sessionKey];
    }

    $cfg = normalizeStockMarketConfigServer($state['config']['stockMarket'] ?? null);
    $feeRate = ((float)$cfg['feePct']) / 100.0;
    $prevRow = ensureStockIpoSessionServer($pdo, $state, $scope, $cutoffMs);
    $newSeq = ((int)$prevRow['session_seq']) + 1;
    $prevPrices = json_decode((string)($prevRow['prices_json'] ?? '{}'), true);
    if (!is_array($prevPrices)) $prevPrices = [];
    $prevMeta = json_decode((string)($prevRow['meta_json'] ?? '{}'), true);
    if (!is_array($prevMeta)) $prevMeta = [];
    $consumedBridges = array_flip(is_array($prevMeta['consumedDuelBridgeKeys'] ?? null) ? array_map('strval', $prevMeta['consumedDuelBridgeKeys']) : []);

    $deletedSet = array_flip(is_array($state['deletedCompanyIds'] ?? null) ? array_map('strval', $state['deletedCompanyIds']) : []);
    liquidateDeletedCompaniesInScopeServer($pdo, $scope, $deletedSet, $prevPrices, $cutoffMs);

    $snap = computeCompanyStockFundamentalsSnapshotServer($pdo, $state, $scope);
    $duelBonusByCo = [];
    $newlyConsumedBridges = [];
    if ($applyLiveFundamentals) {
        $bridges = collectSettledDuelStockBridgesServer($state, $scope);
        foreach ($bridges as $bKey => $bInfo) {
            if (isset($consumedBridges[$bKey])) continue;
            $newlyConsumedBridges[] = $bKey;
            $bCid = (string)$bInfo['cid'];
            $bPct = getStockDuelBridgeBonusPctServer((int)$bInfo['rank'], (int)$bInfo['groupSize'], (string)$cfg['duelScale']);
            $duelBonusByCo[$bCid] = ($duelBonusByCo[$bCid] ?? 0.0) + $bPct;
        }
    }

    // Cargar órdenes pendientes vencidas (created_at <= cutoffMs)
    $ordStmt = $pdo->prepare("
        SELECT * FROM stock_orders
        WHERE scope = :scope AND status = 'PENDING' AND created_at <= :cutoff
        ORDER BY created_at ASC, id ASC
    ");
    $ordStmt->execute([':scope' => $scope, ':cutoff' => $cutoffMs]);
    $pendingOrders = $ordStmt->fetchAll(\PDO::FETCH_ASSOC);
    $ordStmt->closeCursor();

    // Cargar todas las carteras del ámbito
    $pfStmt = $pdo->prepare("SELECT * FROM stock_portfolios WHERE scope = :scope");
    $pfStmt->execute([':scope' => $scope]);
    $portfolios = [];
    while ($pRow = $pfStmt->fetch(\PDO::FETCH_ASSOC)) {
        $portfolios[(string)$pRow['investor_id']] = $pRow;
    }
    $pfStmt->closeCursor();

    // 1. Pre-simular ventas de alumnos para medir ocupación y demanda neta sin circularidad
    $studentHeldPreBuy = [];
    foreach ($portfolios as $pRow) {
        if (($pRow['investor_kind'] ?? '') !== 'student') continue;
        $h = json_decode((string)($pRow['holdings_json'] ?? '{}'), true);
        if (!is_array($h)) continue;
        foreach ($h as $cid => $pos) {
            $q = max(0, (int)($pos['qty'] ?? 0));
            if ($q > 0) $studentHeldPreBuy[(string)$cid] = ($studentHeldPreBuy[(string)$cid] ?? 0) + $q;
        }
    }

    $studentBuyUsd = [];
    $studentSellUsd = [];
    foreach ($pendingOrders as $ord) {
        if (($ord['investor_kind'] ?? '') !== 'student') continue;
        $oCid = (string)$ord['company_id'];
        $iid = (string)$ord['investor_id'];
        if (isset($deletedSet[$oCid]) || !isset($snap[$oCid]) || !isset($portfolios[$iid])) continue;
        if (($ord['side'] ?? '') === 'sell') {
            $h = json_decode((string)($portfolios[$iid]['holdings_json'] ?? '{}'), true);
            $owned = max(0, (int)($h[$oCid]['qty'] ?? 0));
            $qSell = min($owned, max(0, (int)($ord['qty_req'] ?? 0)));
            if ($qSell > 0) {
                $pRef = (float)($prevPrices[$oCid]['price'] ?? STOCK_MARKET_BASE_IPO_PRICE);
                $studentSellUsd[$oCid] = ($studentSellUsd[$oCid] ?? 0.0) + ($qSell * $pRef);
                $studentHeldPreBuy[$oCid] = max(0, ($studentHeldPreBuy[$oCid] ?? 0) - $qSell);
            }
        } elseif (($ord['side'] ?? '') === 'buy') {
            $amt = max(0.0, (float)($ord['amount_usd'] ?? 0.0));
            if ($amt > 0.0) {
                $studentBuyUsd[$oCid] = ($studentBuyUsd[$oCid] ?? 0.0) + $amt;
            }
        }
    }

    // 2. Calcular nuevos precios deterministas (sin doble conteo)
    $newPrices = [];
    foreach ($snap as $cid => $info) {
        $prevEntry = is_array($prevPrices[$cid] ?? null) ? $prevPrices[$cid] : null;
        $prevPrice = $prevEntry ? (float)$prevEntry['price'] : computeStockIpoPriceServer((float)$info['igePublic']);
        $ipoPrice = $prevEntry ? (float)($prevEntry['ipoPrice'] ?? $prevPrice) : $prevPrice;

        $fundPct = 0.0;
        $reasons = [];
        if ($applyLiveFundamentals && $prevEntry) {
            $deltaIgeCore = (float)$info['igeCore'] - (float)($prevEntry['igeCore'] ?? $info['igeCore']);
            if (abs($deltaIgeCore) >= 0.05) {
                $igePart = $deltaIgeCore * STOCK_MARKET_IGE_CORE_FACTOR;
                $fundPct += $igePart;
                $reasons[] = ($igePart >= 0 ? 'Mejora IGE' : 'Bajada IGE') . ' (' . ($igePart >= 0 ? '+' : '') . number_format($igePart, 1, ',', '') . '%)';
            }

            $prevPen = is_array($prevEntry['penaltyMap'] ?? null) ? $prevEntry['penaltyMap'] : [];
            $curPen = is_array($info['penaltyMap'] ?? null) ? $info['penaltyMap'] : [];
            $sancPct = 0.0;
            foreach ($curPen as $sid => $tier) {
                if (!isset($prevPen[$sid])) {
                    $sancPct -= stockSanctionTierToPctServer((string)$tier);
                }
            }
            foreach ($prevPen as $sid => $tier) {
                if (!isset($curPen[$sid])) {
                    $sancPct += stockSanctionTierToPctServer((string)$tier);
                }
            }
            if (abs($sancPct) >= 0.01) {
                $fundPct += $sancPct;
                $reasons[] = $sancPct < 0 ? 'Sanción AEE' : 'Rebote sanción revocada';
            }

            $deltaPubs = (int)$info['prPubCount'] - (int)($prevEntry['prPubCount'] ?? $info['prPubCount']);
            if ($deltaPubs > 0) {
                $pubPart = $deltaPubs * STOCK_MARKET_ORBITA_PUB_PCT;
                $fundPct += $pubPart;
                $reasons[] = "Publicación Órbita. (+{$pubPart}%)";
            }

            $duelPart = (float)($duelBonusByCo[$cid] ?? 0.0);
            if (abs($duelPart) >= 0.01) {
                $fundPct += $duelPart;
                $reasons[] = 'Duelo División ' . ($duelPart >= 0 ? '+' : '') . number_format($duelPart, 1, ',', '') . '%';
            }
        }

        $movePct = $fundPct;
        if (($cfg['engine'] ?? 'mixed') === 'mixed') {
            $bUsd = (float)($studentBuyUsd[$cid] ?? 0.0);
            $sUsd = (float)($studentSellUsd[$cid] ?? 0.0);
            $netUsd = $bUsd - $sUsd;
            $totUsd = $bUsd + $sUsd;
            $demWeight = ((float)$cfg['demandWeightPct']) / 100.0;
            $demCap = (float)$cfg['demandCapPct'];
            $demandPct = 0.0;
            if ($totUsd > 0.0) {
                $normFlow = $netUsd / max(STOCK_MARKET_DEFAULT_DEMAND_VOL_FLOOR, $totUsd);
                $demandPct = max(-$demCap, min($demCap, $normFlow * $demCap));
            }
            if (($cfg['supplyMode'] ?? 'unlimited') === 'limited' && $bUsd > $sUsd) {
                $supplyTot = max(1, (int)$cfg['supplyTotalShares']);
                $occ = ((float)($studentHeldPreBuy[$cid] ?? 0)) / $supplyTot;
                if ($occ > STOCK_MARKET_SCARCITY_OCCUPANCY_THRESHOLD) {
                    $scarcityRatio = min(1.0, ($occ - STOCK_MARKET_SCARCITY_OCCUPANCY_THRESHOLD) / (1.0 - STOCK_MARKET_SCARCITY_OCCUPANCY_THRESHOLD));
                    $scarcityBoost = 0.5 + (0.5 * $scarcityRatio);
                    $demandPct = max(-$demCap, min($demCap, $demandPct + $scarcityBoost));
                    $reasons[] = 'Alta demanda/escasez';
                }
            }
            $movePct = ($fundPct * (1.0 - $demWeight)) + $demandPct;
        }

        // Truncamiento puro ±8 % y suelo 2,00 $
        $movePct = max(-STOCK_MARKET_MAX_SESSION_MOVE_PCT, min(STOCK_MARKET_MAX_SESSION_MOVE_PCT, $movePct));
        $newPrice = round(max(STOCK_MARKET_MIN_PRICE, $prevPrice * (1.0 + $movePct / 100.0)), 2);
        $realPct = $prevPrice > 0.0 ? round((($newPrice - $prevPrice) / $prevPrice) * 100.0, 2) : 0.0;

        $sign = $realPct > 0 ? '+' : '';
        $reasonText = !empty($reasons)
            ? "{$sign}" . number_format($realPct, 1, ',', '') . '%: ' . implode(' · ', array_slice($reasons, 0, 2))
            : ($realPct == 0.0 ? '0,0%: Sesión estable sin hitos nuevos' : "{$sign}" . number_format($realPct, 1, ',', '') . '%: Ajuste de flujo del corte');

        $storedIgeCore = ($applyLiveFundamentals || !$prevEntry) ? $info['igeCore'] : (float)($prevEntry['igeCore'] ?? $info['igeCore']);
        $storedPrPubCount = ($applyLiveFundamentals || !$prevEntry) ? $info['prPubCount'] : (int)($prevEntry['prPubCount'] ?? $info['prPubCount']);
        $storedPenaltyMap = ($applyLiveFundamentals || !$prevEntry) ? $info['penaltyMap'] : (is_array($prevEntry['penaltyMap'] ?? null) ? $prevEntry['penaltyMap'] : $info['penaltyMap']);
        $newPrices[$cid] = [
            'price' => $newPrice,
            'prevPrice' => $prevPrice,
            'ipoPrice' => $ipoPrice,
            'changePct' => $realPct,
            'ticker' => $info['ticker'],
            'name' => $info['name'],
            'classGroup' => $info['classGroup'],
            'division' => $info['division'],
            'igePublic' => $info['igePublic'],
            'igeCore' => $storedIgeCore,
            'prPubCount' => $storedPrPubCount,
            'verifiedFlights' => $info['verifiedFlights'],
            'penaltyMap' => $storedPenaltyMap,
            'reason' => $reasonText
        ];
    }

    // 3. Ejecutar órdenes: primero VENTAS
    $activeThisCut = [];
    $updOrdStmt = $pdo->prepare("
        UPDATE stock_orders
        SET status = :status, session_key = :skey, exec_price = :eprice, exec_qty = :eqty,
            fee_usd = :fee, refund_usd = :refund, note = :note, executed_at = :ts
        WHERE id = :id
    ");

    $buyCandidates = [];
    foreach ($pendingOrders as $ord) {
        $oid = (string)$ord['id'];
        $iid = (string)$ord['investor_id'];
        $oCid = (string)$ord['company_id'];
        if (!isset($portfolios[$iid]) || !isset($newPrices[$oCid])) {
            $updOrdStmt->execute([
                ':status' => 'CANCELLED', ':skey' => $sessionKey, ':eprice' => null, ':eqty' => 0,
                ':fee' => 0.0, ':refund' => (float)($ord['amount_usd'] ?? 0.0),
                ':note' => 'Startup no disponible en este corte', ':ts' => $cutoffMs, ':id' => $oid
            ]);
            continue;
        }
        if (($ord['side'] ?? '') === 'sell') {
            $p =& $portfolios[$iid];
            $h = json_decode((string)($p['holdings_json'] ?? '{}'), true);
            if (!is_array($h)) $h = [];
            $owned = max(0, (int)($h[$oCid]['qty'] ?? 0));
            $reqQty = max(0, (int)($ord['qty_req'] ?? 0));
            $execQty = min($owned, $reqQty);
            if ($execQty <= 0) {
                $updOrdStmt->execute([
                    ':status' => 'CANCELLED', ':skey' => $sessionKey, ':eprice' => null, ':eqty' => 0,
                    ':fee' => 0.0, ':refund' => 0.0,
                    ':note' => 'Sin acciones suficientes para vender', ':ts' => $cutoffMs, ':id' => $oid
                ]);
                unset($p);
                continue;
            }
            $execPrice = (float)$newPrices[$oCid]['price'];
            $gross = round($execQty * $execPrice, 2);
            $fee = round($gross * $feeRate, 2);
            $net = round($gross - $fee, 2);
            $p['cash_usd'] = round((float)$p['cash_usd'] + $net, 2);
            $prevBasis = (float)($h[$oCid]['costBasis'] ?? ($owned * (float)($h[$oCid]['avgPrice'] ?? $execPrice)));
            $remQty = $owned - $execQty;
            if ($remQty <= 0) {
                unset($h[$oCid]);
            } else {
                $h[$oCid]['qty'] = $remQty;
                $h[$oCid]['costBasis'] = round($prevBasis * ($remQty / $owned), 2);
                $h[$oCid]['avgPrice'] = round($h[$oCid]['costBasis'] / $remQty, 2);
            }
            $p['holdings_json'] = json_encode($h, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
            $activeThisCut[$iid] = true;
            $updOrdStmt->execute([
                ':status' => 'EXECUTED', ':skey' => $sessionKey, ':eprice' => $execPrice, ':eqty' => $execQty,
                ':fee' => $fee, ':refund' => 0.0, ':note' => 'Venta ejecutada a precio de apertura',
                ':ts' => $cutoffMs, ':id' => $oid
            ]);
            unset($p);
        } elseif (($ord['side'] ?? '') === 'buy') {
            $buyCandidates[] = $ord;
        }
    }

    // 4. Snapshot NAV post-ventas + stock real de alumnos post-ventas (sin circularidad)
    $navSnapshot = [];
    $postSellStudentShares = [];
    foreach ($portfolios as $iid => $pRow) {
        $valInfo = computeStockPortfolioValuationServer($pRow, $newPrices);
        $navSnapshot[$iid] = (float)$valInfo['netWorthUsd'];
        if (($pRow['investor_kind'] ?? '') === 'student') {
            $h = json_decode((string)($pRow['holdings_json'] ?? '{}'), true);
            if (is_array($h)) {
                foreach ($h as $cid => $pos) {
                    $q = max(0, (int)($pos['qty'] ?? 0));
                    if ($q > 0) $postSellStudentShares[(string)$cid] = ($postSellStudentShares[(string)$cid] ?? 0) + $q;
                }
            }
        }
    }

    // 5. Calcular demanda válida entera de cada compra sobre el snapshot NAV único
    $remainingCash = [];
    $remainingRoom = [];
    $desiredByOrder = [];
    $studentReqsByCo = [];

    foreach ($buyCandidates as $ord) {
        $oid = (string)$ord['id'];
        $iid = (string)$ord['investor_id'];
        $oCid = (string)$ord['company_id'];
        $pRow = $portfolios[$iid];
        if (!isset($remainingCash[$iid])) {
            $remainingCash[$iid] = round((float)$pRow['cash_usd'], 2);
        }
        $execPrice = (float)$newPrices[$oCid]['price'];
        $unitCost = $execPrice * (1.0 + $feeRate);
        $amountUsd = max(0.0, (float)($ord['amount_usd'] ?? 0.0));

        $isOwnCo = ($pRow['investor_kind'] === 'student' && (string)($pRow['company_id'] ?? '') === $oCid);
        $maxPct = $isOwnCo ? getStockSelfCapPctServer($cfg) : (int)$cfg['diversificationCapPct'];
        $roomKey = $iid . '|' . $oCid;
        if (!isset($remainingRoom[$roomKey])) {
            $h = json_decode((string)($pRow['holdings_json'] ?? '{}'), true);
            $curPosVal = max(0, (int)($h[$oCid]['qty'] ?? 0)) * $execPrice;
            $capUsd = ($maxPct / 100.0) * ($navSnapshot[$iid] ?? STOCK_MARKET_INITIAL_CASH);
            $remainingRoom[$roomKey] = max(0.0, $capUsd - $curPosVal);
        }

        $budget = min($amountUsd, $remainingCash[$iid], $remainingRoom[$roomKey] * (1.0 + $feeRate));
        $desiredQty = ($unitCost > 0.0 && $budget >= $unitCost) ? (int)floor($budget / $unitCost) : 0;
        $desiredByOrder[$oid] = $desiredQty;
        if ($desiredQty > 0) {
            $estSpent = round($desiredQty * $unitCost, 2);
            $remainingCash[$iid] = max(0.0, round($remainingCash[$iid] - $estSpent, 2));
            $remainingRoom[$roomKey] = max(0.0, round($remainingRoom[$roomKey] - ($desiredQty * $execPrice), 2));
            if (($pRow['investor_kind'] ?? '') === 'student') {
                $studentReqsByCo[$oCid][] = [
                    'id' => $oid,
                    'desiredQty' => $desiredQty,
                    'createdAt' => (int)($ord['created_at'] ?? 0)
                ];
            }
        }
    }

    // 6. Prorrateo entero en modo acciones limitadas (solo alumnos; docentes/invitados no consumen stock)
    $finalQtyByOrder = $desiredByOrder;
    if (($cfg['supplyMode'] ?? 'unlimited') === 'limited') {
        $supplyTot = max(1, (int)$cfg['supplyTotalShares']);
        foreach ($studentReqsByCo as $oCid => $reqs) {
            $avail = max(0, $supplyTot - (int)($postSellStudentShares[$oCid] ?? 0));
            $alloc = allocateProportionalSharesServer($reqs, $avail);
            foreach ($alloc as $oid => $aq) {
                $finalQtyByOrder[$oid] = $aq;
            }
        }
    }

    // 7. Liquidar compras
    foreach ($buyCandidates as $ord) {
        $oid = (string)$ord['id'];
        $iid = (string)$ord['investor_id'];
        $oCid = (string)$ord['company_id'];
        $amountUsd = round(max(0.0, (float)($ord['amount_usd'] ?? 0.0)), 2);
        $execQty = max(0, (int)($finalQtyByOrder[$oid] ?? 0));
        $execPrice = (float)$newPrices[$oCid]['price'];

        if ($execQty <= 0) {
            $note = (($cfg['supplyMode'] ?? 'unlimited') === 'limited')
                ? 'Sin stock disponible o no cabe 1 acción entera al precio de apertura'
                : 'No cabe ni 1 acción entera dentro de tu importe/tope al precio de apertura';
            $updOrdStmt->execute([
                ':status' => 'CANCELLED', ':skey' => $sessionKey, ':eprice' => $execPrice, ':eqty' => 0,
                ':fee' => 0.0, ':refund' => $amountUsd, ':note' => $note,
                ':ts' => $cutoffMs, ':id' => $oid
            ]);
            continue;
        }

        $p =& $portfolios[$iid];
        $gross = round($execQty * $execPrice, 2);
        $fee = round($gross * $feeRate, 2);
        $spent = round($gross + $fee, 2);
        if ($spent > (float)$p['cash_usd'] + 0.001) {
            // Defensa extra ante redondeo a céntimos
            $execQty = max(0, $execQty - 1);
            if ($execQty <= 0) {
                $updOrdStmt->execute([
                    ':status' => 'CANCELLED', ':skey' => $sessionKey, ':eprice' => $execPrice, ':eqty' => 0,
                    ':fee' => 0.0, ':refund' => $amountUsd, ':note' => 'Ajuste por saldo insuficiente tras comisión',
                    ':ts' => $cutoffMs, ':id' => $oid
                ]);
                unset($p);
                continue;
            }
            $gross = round($execQty * $execPrice, 2);
            $fee = round($gross * $feeRate, 2);
            $spent = round($gross + $fee, 2);
        }

        $p['cash_usd'] = round(max(0.0, (float)$p['cash_usd'] - $spent), 2);
        $p['executed_buys'] = ((int)$p['executed_buys']) + 1;
        $h = json_decode((string)($p['holdings_json'] ?? '{}'), true);
        if (!is_array($h)) $h = [];
        $prevPos = is_array($h[$oCid] ?? null) ? $h[$oCid] : ['qty' => 0, 'costBasis' => 0.0, 'avgPrice' => 0.0];
        $newQty = ((int)($prevPos['qty'] ?? 0)) + $execQty;
        $newBasis = round((float)($prevPos['costBasis'] ?? 0.0) + $gross, 2);
        $h[$oCid] = [
            'qty' => $newQty,
            'costBasis' => $newBasis,
            'avgPrice' => round($newBasis / $newQty, 2)
        ];
        $p['holdings_json'] = json_encode($h, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
        $activeThisCut[$iid] = true;
        $refund = round(max(0.0, $amountUsd - $spent), 2);
        $updOrdStmt->execute([
            ':status' => 'EXECUTED', ':skey' => $sessionKey, ':eprice' => $execPrice, ':eqty' => $execQty,
            ':fee' => $fee, ':refund' => $refund, ':note' => 'Compra ejecutada a precio de apertura',
            ':ts' => $cutoffMs, ':id' => $oid
        ]);
        unset($p);
    }

    // Persistir carteras actualizadas
    $updPfStmt = $pdo->prepare("
        UPDATE stock_portfolios
        SET cash_usd = :cash, holdings_json = :hjson, executed_buys = :eb, active_sessions = :as, updated_at = :ts
        WHERE scope = :scope AND investor_id = :iid
    ");
    foreach ($portfolios as $iid => $pRow) {
        $wasActive = !empty($activeThisCut[$iid]);
        $hasHoldings = ($pRow['holdings_json'] ?? '{}') !== '{}' && ($pRow['holdings_json'] ?? '[]') !== '[]';
        $incSess = ($wasActive || $hasHoldings) ? 1 : 0;
        if ($wasActive || $incSess > 0) {
            $updPfStmt->execute([
                ':cash' => (float)$pRow['cash_usd'],
                ':hjson' => (string)$pRow['holdings_json'],
                ':eb' => (int)$pRow['executed_buys'],
                ':as' => ((int)$pRow['active_sessions']) + $incSess,
                ':ts' => $cutoffMs,
                ':scope' => $scope,
                ':iid' => $iid
            ]);
        }
    }

    $curPhase = resolveStockSessionPhaseServer($state, $cutoffMs);
    $allConsumed = array_values(array_unique(array_merge(array_keys($consumedBridges), $newlyConsumedBridges)));
    $meta = [
        'consumedDuelBridgeKeys' => $allConsumed,
        'ordersProcessed' => count($pendingOrders),
        'engine' => $cfg['engine'],
        'supplyMode' => $cfg['supplyMode'],
        'duelScale' => $cfg['duelScale']
    ];
    $insSess = $pdo->prepare("
        INSERT INTO stock_sessions (scope, session_seq, session_key, cutoff_ms, executed_at, status, phase, prices_json, meta_json)
        VALUES (:scope, :seq, :skey, :cutoff_ms, :exec_at, 'EXECUTED', :phase, :prices, :meta)
    ");
    $insSess->execute([
        ':scope' => $scope,
        ':seq' => $newSeq,
        ':skey' => $sessionKey,
        ':cutoff_ms' => $cutoffMs,
        ':exec_at' => (int)round(microtime(true) * 1000),
        ':phase' => $curPhase !== '' ? $curPhase : 'III',
        ':prices' => json_encode($newPrices, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES),
        ':meta' => json_encode($meta, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES)
    ]);

    // Evaluar medallas CEO_04 y GLB_09 si aplica
    $modifiedCompanyIds = [];
    if (function_exists('evaluateAchievementsServer')) {
        foreach ($snap as $cid => $info) {
            $cidStr = (string)$cid;
            if (!isset($state['companies'][$cidStr]) || !is_array($state['companies'][$cidStr])) continue;
            if (!isFeatureEnabledServer('medals', $state, $state['companies'][$cidStr], $cidStr)) continue;
            $ev = evaluateAchievementsServer($pdo, $state, $cidStr, 'STOCK_SESSION_CUT', ['cutoffMs' => $cutoffMs]);
            if (!empty($ev['unlocked'])) {
                $modifiedCompanyIds[$cidStr] = true;
            }
            if (!empty($ev['modifiedCompanyIds']) && is_array($ev['modifiedCompanyIds'])) {
                foreach ($ev['modifiedCompanyIds'] as $mCid) {
                    $modifiedCompanyIds[(string)$mCid] = true;
                }
            }
        }
        if (!empty($modifiedCompanyIds)) {
            $stateMutated = true;
        }
    }

    return [
        'ok' => true,
        'sessionSeq' => $newSeq,
        'sessionKey' => $sessionKey,
        'ordersProcessed' => count($pendingOrders),
        'executedOrders' => count($pendingOrders),
        'stocksUpdated' => count($newPrices),
        'modifiedCompanyIds' => array_keys($modifiedCompanyIds)
    ];
}

function persistStockStateMutationsServer(\PDO $pdo, array &$state, array $modifiedCompanyIds, int $nowMs): void {
    $state['version'] = ((int)($state['version'] ?? 1)) + 1;
    $state['lastUpdated'] = $nowMs;
    $state['sharedUpdatedAt'] = $nowMs;
    $stateForJson = $state;
    if (function_exists('finalizeStateMapsForJsonServer')) {
        finalizeStateMapsForJsonServer($stateForJson);
    }
    $pdo->prepare("INSERT OR REPLACE INTO state (id, data, updated_at) VALUES ('current', :data, CURRENT_TIMESTAMP)")
        ->execute([':data' => json_encode($stateForJson, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES)]);
    if (function_exists('syncStateMeta')) {
        syncStateMeta($pdo, $state);
    }
    if (!empty($modifiedCompanyIds)) {
        $csUpd = $pdo->prepare("INSERT OR REPLACE INTO company_state (company_id, data, version, updated_at) VALUES (:cid, :data, MAX(COALESCE((SELECT version FROM company_state WHERE company_id = :cid), 0) + 1, :ver), :ts)");
        foreach ($modifiedCompanyIds as $mCid) {
            $cStr = (string)$mCid;
            if ($cStr === '' || !isset($state['companies'][$cStr]) || !is_array($state['companies'][$cStr])) continue;
            $coData = $state['companies'][$cStr];
            $coData['updatedAt'] = max((int)($coData['updatedAt'] ?? 0), $nowMs);
            $state['companies'][$cStr]['updatedAt'] = $coData['updatedAt'];
            $coForJson = $coData;
            if (function_exists('finalizeEmptyMapObjectsForJsonServer')) {
                finalizeEmptyMapObjectsForJsonServer($coForJson);
            }
            $csUpd->execute([
                ':cid' => $cStr,
                ':data' => json_encode($coForJson, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES),
                ':ver' => (int)$state['version'],
                ':ts' => (int)$coData['updatedAt']
            ]);
        }
    }
}

function maybeCatchUpStockSessionsServer(\PDO $pdo, array &$state, string $scope, int $nowMs): array {
    ensureStockMarketTablesServer($pdo);
    $ipoCreated = false;
    $latest = ensureStockIpoSessionServer($pdo, $state, $scope, $nowMs, $ipoCreated);
    $stateMutated = false;
    $allModified = [];
    if ($ipoCreated) {
        $ipoMedRes = evaluateStockIpoMedalsIfNeededServer($pdo, $state, $scope, $nowMs);
        if (!empty($ipoMedRes['mutated'])) {
            $stateMutated = true;
            foreach (($ipoMedRes['modifiedCompanyIds'] ?? []) as $mCid) {
                $allModified[(string)$mCid] = true;
            }
        }
    }
    $lastCutMs = (int)($latest['cutoff_ms'] ?? $nowMs);
    $due = getScheduledStockCutoffsBetweenServer($lastCutMs, $nowMs);
    if (empty($due)) {
        return ['mutated' => $stateMutated, 'modifiedCompanyIds' => array_keys($allModified), 'cutsExecuted' => 0, 'ipoCreated' => $ipoCreated];
    }

    $countDue = count($due);
    foreach ($due as $idx => $cut) {
        $isLast = ($idx === $countDue - 1);
        $cutRes = executeStockMarketCutTxServer($pdo, $state, $scope, $cut['sessionKey'], (int)$cut['cutoffMs'], $isLast, $stateMutated);
        if (!empty($cutRes['modifiedCompanyIds']) && is_array($cutRes['modifiedCompanyIds'])) {
            foreach ($cutRes['modifiedCompanyIds'] as $mCid) {
                $allModified[(string)$mCid] = true;
            }
        }
    }
    return ['mutated' => $stateMutated, 'modifiedCompanyIds' => array_keys($allModified), 'cutsExecuted' => $countDue, 'ipoCreated' => $ipoCreated];
}

function getCompanyStockMedalFactsServer(\PDO $pdo, string $scope, string $cid, array $state): array {
    $out = ['ipoAboveBase' => false, 'achievedClassTopInF3' => false];
    try {
        ensureStockMarketTablesServer($pdo);
        $stmt = $pdo->prepare("SELECT session_seq, phase, prices_json FROM stock_sessions WHERE scope = :scope ORDER BY session_seq ASC");
        $stmt->execute([':scope' => $scope]);
        $targetClass = strtoupper(trim((string)($state['companies'][$cid]['classGroup'] ?? '')));
        while ($row = $stmt->fetch(\PDO::FETCH_ASSOC)) {
            $seq = (int)($row['session_seq'] ?? 0);
            $ph = strtoupper(trim((string)($row['phase'] ?? '')));
            $prices = json_decode((string)($row['prices_json'] ?? '{}'), true);
            if (!is_array($prices) || !isset($prices[$cid])) continue;
            $myPrice = (float)($prices[$cid]['price'] ?? 0.0);
            if ($seq === 0 && $myPrice > STOCK_MARKET_BASE_IPO_PRICE) {
                $out['ipoAboveBase'] = true;
            }
            if ($seq > 0 && $ph === 'III' && $myPrice > STOCK_MARKET_BASE_IPO_PRICE) {
                $cls = strtoupper(trim((string)($prices[$cid]['classGroup'] ?? $targetClass)));
                $maxCls = $myPrice;
                $peers = 0;
                foreach ($prices as $pCid => $pEntry) {
                    if (strtoupper(trim((string)($pEntry['classGroup'] ?? ''))) !== $cls) continue;
                    $peers++;
                    $val = (float)($pEntry['price'] ?? 0.0);
                    if ($val > $maxCls) $maxCls = $val;
                }
                if ($peers > 0 && $myPrice >= $maxCls - 0.001) {
                    $out['achievedClassTopInF3'] = true;
                }
            }
        }
        $stmt->closeCursor();
    } catch (\Throwable $e) {}
    return $out;
}

function getStockPriceHistoryByCompanyServer(\PDO $pdo, string $scope, int $limitSessions = 8): array {
    $stmt = $pdo->prepare("
        SELECT session_seq, session_key, cutoff_ms, prices_json
        FROM stock_sessions
        WHERE scope = :scope
        ORDER BY session_seq DESC
        LIMIT :lim
    ");
    $stmt->bindValue(':scope', $scope, \PDO::PARAM_STR);
    $stmt->bindValue(':lim', max(1, min(30, $limitSessions)), \PDO::PARAM_INT);
    $stmt->execute();
    $rows = array_reverse($stmt->fetchAll(\PDO::FETCH_ASSOC));
    $stmt->closeCursor();

    $historyByCo = [];
    foreach ($rows as $row) {
        $prices = json_decode((string)($row['prices_json'] ?? '{}'), true);
        if (!is_array($prices)) continue;
        foreach ($prices as $cid => $p) {
            $historyByCo[(string)$cid][] = round((float)($p['price'] ?? STOCK_MARKET_BASE_IPO_PRICE), 2);
        }
    }
    return $historyByCo;
}

function buildStockRankingsServer(\PDO $pdo, string $scope, array $latestPrices, array $cfg, string $myInvestorId, array $deletedSet = [], array $companiesMap = []): array {
    $inactiveGuests = [];
    try {
        $gStmt = $pdo->query("SELECT id FROM stock_guests WHERE active = 0 OR revoked_at IS NOT NULL");
        if ($gStmt) {
            while ($gRow = $gStmt->fetch(\PDO::FETCH_ASSOC)) {
                $gid = (string)($gRow['id'] ?? '');
                if ($gid !== '') $inactiveGuests['G:' . $gid] = true;
            }
            $gStmt->closeCursor();
        }
    } catch (\Throwable $e) {}

    $stmt = $pdo->prepare("SELECT * FROM stock_portfolios WHERE scope = :scope");
    $stmt->execute([':scope' => $scope]);
    $minBuys = (int)($cfg['minBuysForRanking'] ?? 2);
    $minInv = (float)($cfg['minInvestedUsdForRanking'] ?? 500.0);

    $students = [];
    $faculty = [];
    while ($row = $stmt->fetch(\PDO::FETCH_ASSOC)) {
        $kind = (string)($row['investor_kind'] ?? 'student');
        $invId = (string)$row['investor_id'];
        $pCid = (string)($row['company_id'] ?? '');
        if ($kind === 'guest' && isset($inactiveGuests[$invId])) continue;
        if ($kind === 'student' && $pCid !== '' && isset($deletedSet[$pCid])) continue;
        $val = computeStockPortfolioValuationServer($row, $latestPrices);
        $execBuys = (int)($row['executed_buys'] ?? 0);
        $investedMetric = max((float)$val['holdingsValueUsd'], (float)$val['costBasisUsd']);
        $eligible = ($execBuys >= $minBuys && $investedMetric >= $minInv);
        if (!$eligible) continue;

        $rowLabel = (string)($row['display_label'] ?? '');
        $rowClass = (string)($row['class_group'] ?? '');
        if ($kind === 'student' && $pCid !== '' && isset($companiesMap[$pCid]) && is_array($companiesMap[$pCid])) {
            $liveCo = $companiesMap[$pCid];
            $liveCoName = resolveStockCompanyDisplayNameServer($pCid, $liveCo);
            $roleShort = getStockRoleLabelForInvestorServer((string)($row['role_key'] ?? ''));
            if ($liveCoName !== '') {
                $rowLabel = $liveCoName . '-' . $roleShort;
            }
            $liveCls = strtoupper(trim((string)($liveCo['classGroup'] ?? '')));
            if ($liveCls !== '') {
                $rowClass = $liveCls;
            }
        }

        $entry = [
            'investorId' => (string)$row['investor_id'],
            'label' => $rowLabel,
            'classGroup' => $rowClass,
            'kind' => $kind,
            'netWorthUsd' => $val['netWorthUsd'],
            'returnPct' => $val['returnPct'],
            'maxWeightPct' => $val['maxWeightPct'],
            'activeSessions' => (int)($row['active_sessions'] ?? 0),
            'isMe' => ((string)$row['investor_id'] === $myInvestorId)
        ];
        if ($kind === 'student') $students[] = $entry;
        else $faculty[] = $entry;
    }
    $stmt->closeCursor();

    $cmp = function (array $a, array $b): int {
        $d = $b['returnPct'] <=> $a['returnPct'];
        if ($d !== 0) return $d;
        $w = $a['maxWeightPct'] <=> $b['maxWeightPct'];
        if ($w !== 0) return $w;
        $s = $b['activeSessions'] <=> $a['activeSessions'];
        if ($s !== 0) return $s;
        return strcmp($a['investorId'], $b['investorId']);
    };

    usort($students, $cmp);
    usort($faculty, $cmp);
    foreach ($students as $i => &$st) { $st['rank'] = $i + 1; unset($st['investorId']); }
    unset($st);
    foreach ($faculty as $i => &$fc) { $fc['rank'] = $i + 1; unset($fc['investorId']); }
    unset($fc);

    return ['students' => $students, 'faculty' => $faculty];
}

function getMyStudentStockSummaryServer(\PDO $pdo, array $state, string $coId, string $rawRole, int $nowMs): ?array {
    $co = is_array($state['companies'][$coId] ?? null) ? $state['companies'][$coId] : null;
    if (!$co || !function_exists('isFeatureEnabledServer') || !isFeatureEnabledServer('stockMarket', $state, $co, $coId)) {
        return null;
    }
    $normRole = function_exists('normalizeStudentRawRoleServer')
        ? normalizeStudentRawRoleServer($rawRole)
        : strtoupper(trim($rawRole));
    if ($normRole === '') return null;

    $scope = isTestCompanyArr($co, $coId) ? 'test' : 'promo';
    $investorId = 'S:' . $coId . ':' . $normRole;
    $nextCut = getNextScheduledStockCutoffServer($nowMs);

    try {
        ensureStockMarketTablesServer($pdo);
        $pf = getStockPortfolioRowServer($pdo, $scope, $investorId);
        if ($pf === null) {
            return [
                'uiEnabled' => false,
                'welcomeSeen' => false,
                'netWorthUsd' => STOCK_MARKET_INITIAL_CASH,
                'returnPct' => 0.0,
                'pendingCount' => 0,
                'nextCutoffShortLabel' => (string)$nextCut['shortLabelEs'],
                'nextCutoffLabel' => (string)$nextCut['labelEs']
            ];
        }
        $latestRow = getLatestStockSessionRowServer($pdo, $scope);
        $prices = ($latestRow && !empty($latestRow['prices_json'])) ? json_decode((string)$latestRow['prices_json'], true) : [];
        if (!is_array($prices)) $prices = [];
        $prices = enrichStockPricesWithLiveCompaniesServer($prices, $state);
        $val = computeStockPortfolioValuationServer($pf, $prices);
        $pStmt = $pdo->prepare("SELECT COUNT(*) FROM stock_orders WHERE scope = :scope AND investor_id = :iid AND status = 'PENDING'");
        $pStmt->execute([':scope' => $scope, ':iid' => $investorId]);
        $pendCnt = (int)$pStmt->fetchColumn();
        $pStmt->closeCursor();
        return [
            'uiEnabled' => !empty($pf['ui_enabled']),
            'welcomeSeen' => !empty($pf['welcome_seen']),
            'netWorthUsd' => (float)$val['netWorthUsd'],
            'returnPct' => (float)$val['returnPct'],
            'pendingCount' => $pendCnt,
            'nextCutoffShortLabel' => (string)$nextCut['shortLabelEs'],
            'nextCutoffLabel' => (string)$nextCut['labelEs']
        ];
    } catch (\Throwable $e) {
        return null;
    }
}

function getStockMarketOverviewServer(\PDO $pdo, array $auth, ?string $reqScope, int $nowMs): array {
    $state = loadReconciledStateForStockServer($pdo);
    $ctx = resolveStockMarketScopeForCallerServer($auth, $state, $reqScope);
    if (empty($ctx['ok'])) return $ctx;

    $scope = $ctx['scope'];
    if (($ctx['featureMode'] ?? '') === 'off' && $scope === 'promo') {
        return ['ok' => false, 'status' => 403, 'error' => 'STOCK_DISABLED', 'message' => 'La Bolsa de promoción (A–F) está desactivada.'];
    }
    $cfg = normalizeStockMarketConfigServer($state['config']['stockMarket'] ?? null);
    ensureStockMarketTablesServer($pdo);
    $latestRow = getLatestStockSessionRowServer($pdo, $scope);
    $needsIpoTx = ($latestRow === null);
    $needsCatchUpTx = ($latestRow !== null && !empty(getScheduledStockCutoffsBetweenServer((int)($latestRow['cutoff_ms'] ?? $nowMs), $nowMs)));
    if ($needsIpoTx || $needsCatchUpTx) {
        beginImmediateTx($pdo);
        try {
            $state = loadReconciledStateForStockServer($pdo);
            $catchRes = maybeCatchUpStockSessionsServer($pdo, $state, $scope, $nowMs);
            if (!empty($catchRes['mutated'])) {
                persistStockStateMutationsServer($pdo, $state, $catchRes['modifiedCompanyIds'] ?? [], $nowMs);
            } elseif (!empty($catchRes['cutsExecuted']) || !empty($catchRes['ipoCreated'])) {
                try {
                    $pdo->prepare("UPDATE state_meta SET shared_updated_at = MAX(shared_updated_at + 1, :su) WHERE id = 'current'")
                        ->execute([':su' => $nowMs]);
                } catch (\Throwable $e) {}
            }
            commitTx($pdo);
        } catch (\Throwable $e) {
            rollbackQuietly($pdo);
            throw $e;
        }
        $latestRow = getLatestStockSessionRowServer($pdo, $scope) ?? $latestRow ?? [];
    }

    $prices = json_decode((string)($latestRow['prices_json'] ?? '{}'), true);
    if (!is_array($prices)) $prices = [];
    $prices = enrichStockPricesWithLiveCompaniesServer($prices, $state);
    $historyByCo = getStockPriceHistoryByCompanyServer($pdo, $scope, 8);
    $studentShares = ($cfg['supplyMode'] === 'limited') ? getStockStudentSharesByCompanyServer($pdo, $scope) : [];
    $portfolio = ensureStockPortfolioRowServer($pdo, $ctx, $nowMs);
    $reservedUsd = getStockPendingReservedUsdServer($pdo, $scope, $ctx['investorId']);
    $val = computeStockPortfolioValuationServer($portfolio, $prices);

    $pOrdStmt = $pdo->prepare("SELECT id, company_id, side, amount_usd, qty_req, status, session_key, exec_price, exec_qty, fee_usd, refund_usd, note, created_at, executed_at FROM stock_orders WHERE scope = :scope AND investor_id = :iid ORDER BY created_at DESC LIMIT 40");
    $pOrdStmt->execute([':scope' => $scope, ':iid' => $ctx['investorId']]);
    $orders = $pOrdStmt->fetchAll(\PDO::FETCH_ASSOC);
    $pOrdStmt->closeCursor();

    $deletedSet = array_flip(is_array($state['deletedCompanyIds'] ?? null) ? array_map('strval', $state['deletedCompanyIds']) : []);
    $stocksList = [];
    foreach ($prices as $cid => $p) {
        $cStr = (string)$cid;
        if (isset($deletedSet[$cStr]) || !isset($state['companies'][$cStr])) {
            continue;
        }
        $held = (int)($studentShares[$cStr] ?? 0);
        $stocksList[] = [
            'cid' => $cStr,
            'ticker' => (string)($p['ticker'] ?? $cStr),
            'name' => (string)($p['name'] ?? $cStr),
            'classGroup' => (string)($p['classGroup'] ?? ''),
            'division' => (int)($p['division'] ?? 0),
            'price' => round((float)($p['price'] ?? STOCK_MARKET_BASE_IPO_PRICE), 2),
            'prevPrice' => round((float)($p['prevPrice'] ?? STOCK_MARKET_BASE_IPO_PRICE), 2),
            'ipoPrice' => round((float)($p['ipoPrice'] ?? STOCK_MARKET_BASE_IPO_PRICE), 2),
            'changePct' => round((float)($p['changePct'] ?? 0.0), 2),
            'igePublic' => round((float)($p['igePublic'] ?? 0.0), 1),
            'verifiedFlights' => (int)($p['verifiedFlights'] ?? 0),
            'reason' => (string)($p['reason'] ?? ''),
            'history' => $historyByCo[$cStr] ?? [round((float)($p['price'] ?? STOCK_MARKET_BASE_IPO_PRICE), 2)],
            'availableShares' => ($cfg['supplyMode'] === 'limited') ? max(0, (int)$cfg['supplyTotalShares'] - $held) : null,
            'supplyTotalShares' => ($cfg['supplyMode'] === 'limited') ? (int)$cfg['supplyTotalShares'] : null
        ];
    }

    $rankings = buildStockRankingsServer($pdo, $scope, $prices, $cfg, $ctx['investorId'], $deletedSet, is_array($state['companies'] ?? null) ? $state['companies'] : []);
    $myInvestedMetric = max((float)$val['holdingsValueUsd'], (float)$val['costBasisUsd']);
    $isEligible = (((int)$portfolio['executed_buys']) >= (int)$cfg['minBuysForRanking'] && $myInvestedMetric >= (float)$cfg['minInvestedUsdForRanking']);
    $myList = ($ctx['investorKind'] === 'student') ? $rankings['students'] : $rankings['faculty'];
    $myRank = null;
    foreach ($myList as $rEntry) {
        if (!empty($rEntry['isMe'])) { $myRank = (int)$rEntry['rank']; break; }
    }

    return [
        'ok' => true,
        'status' => 200,
        'scope' => $scope,
        'featureMode' => $ctx['featureMode'],
        'config' => $cfg,
        'session' => [
            'seq' => (int)($latestRow['session_seq'] ?? 0),
            'key' => (string)($latestRow['session_key'] ?? 'IPO'),
            'cutoffMs' => (int)($latestRow['cutoff_ms'] ?? $nowMs),
            'nextCutoff' => getNextScheduledStockCutoffServer($nowMs)
        ],
        'me' => [
            'investorKind' => $ctx['investorKind'],
            'companyId' => $ctx['companyId'],
            'label' => $ctx['displayLabel'],
            'classGroup' => $ctx['classGroup'],
            'uiEnabled' => !empty($portfolio['ui_enabled']),
            'welcomeSeen' => !empty($portfolio['welcome_seen']),
            'cashUsd' => $val['cashUsd'],
            'reservedUsd' => $reservedUsd,
            'freeCashUsd' => round(max(0.0, $val['cashUsd'] - $reservedUsd), 2),
            'holdingsValueUsd' => $val['holdingsValueUsd'],
            'costBasisUsd' => $val['costBasisUsd'],
            'netWorthUsd' => $val['netWorthUsd'],
            'returnPct' => $val['returnPct'],
            'executedBuys' => (int)$portfolio['executed_buys'],
            'eligibleForRanking' => $isEligible,
            'rank' => $myRank,
            'positions' => $val['positions'],
            'orders' => $orders
        ],
        'stocks' => $stocksList,
        'rankings' => $rankings
    ];
}

function toggleStockAdvancedModeServer(\PDO $pdo, array $auth, array $body, int $nowMs): array {
    $state = loadReconciledStateForStockServer($pdo);
    $reqScope = isset($body['scope']) && is_string($body['scope']) ? $body['scope'] : null;
    $ctx = resolveStockMarketScopeForCallerServer($auth, $state, $reqScope);
    if (empty($ctx['ok'])) return $ctx;
    if (($ctx['featureMode'] ?? '') === 'off' && ($ctx['scope'] ?? '') === 'promo') {
        return ['ok' => false, 'status' => 403, 'error' => 'STOCK_DISABLED', 'message' => 'La Bolsa de promoción (A–F) está desactivada.'];
    }

    $pf = ensureStockPortfolioRowServer($pdo, $ctx, $nowMs);
    $uiEnabled = array_key_exists('uiEnabled', $body) ? (!empty($body['uiEnabled']) ? 1 : 0) : (int)$pf['ui_enabled'];
    $welcomeSeen = array_key_exists('welcomeSeen', $body) ? (!empty($body['welcomeSeen']) ? 1 : 0) : (int)$pf['welcome_seen'];

    $upd = $pdo->prepare("UPDATE stock_portfolios SET ui_enabled = :ue, welcome_seen = :ws, updated_at = :ts WHERE scope = :scope AND investor_id = :iid");
    $upd->execute([
        ':ue' => $uiEnabled,
        ':ws' => $welcomeSeen,
        ':ts' => $nowMs,
        ':scope' => $ctx['scope'],
        ':iid' => $ctx['investorId']
    ]);

    return [
        'ok' => true,
        'status' => 200,
        'uiEnabled' => (bool)$uiEnabled,
        'welcomeSeen' => (bool)$welcomeSeen
    ];
}

function placeStockOrderServer(\PDO $pdo, array $auth, array $body, int $nowMs): array {
    $state = loadReconciledStateForStockServer($pdo);
    $reqScope = isset($body['scope']) && is_string($body['scope']) ? $body['scope'] : null;
    $ctx = resolveStockMarketScopeForCallerServer($auth, $state, $reqScope);
    if (empty($ctx['ok'])) return $ctx;

    $scope = $ctx['scope'];
    if (($ctx['featureMode'] ?? '') === 'off' && $scope === 'promo') {
        return ['ok' => false, 'status' => 403, 'error' => 'STOCK_DISABLED', 'message' => 'La Bolsa de promoción (A–F) está desactivada.'];
    }
    $cfg = normalizeStockMarketConfigServer($state['config']['stockMarket'] ?? null);
    ensureStockMarketTablesServer($pdo);
    $latestRow = ensureStockIpoSessionServer($pdo, $state, $scope, $nowMs);
    $prices = json_decode((string)($latestRow['prices_json'] ?? '{}'), true);
    if (!is_array($prices)) $prices = [];

    $targetCid = trim(is_scalar($body['companyId'] ?? null) ? (string)$body['companyId'] : '');
    $side = strtolower(trim(is_scalar($body['side'] ?? null) ? (string)$body['side'] : ''));
    if (!in_array($side, ['buy', 'sell'], true) || $targetCid === '' || !isset($prices[$targetCid])) {
        return ['ok' => false, 'status' => 400, 'error' => 'INVALID_ORDER', 'message' => 'Orden o startup no válida.'];
    }
    $deletedSet = array_flip(is_array($state['deletedCompanyIds'] ?? null) ? array_map('strval', $state['deletedCompanyIds']) : []);
    if (isset($deletedSet[$targetCid]) || !isset($state['companies'][$targetCid])) {
        return ['ok' => false, 'status' => 400, 'error' => 'INVALID_ORDER', 'message' => 'Startup eliminada o no disponible.'];
    }

    // Impedir enviar órdenes si ya hay un corte vencido sin liquidar
    $lastCutMs = (int)($latestRow['cutoff_ms'] ?? $nowMs);
    if (!empty(getScheduledStockCutoffsBetweenServer($lastCutMs, $nowMs))) {
        return ['ok' => false, 'status' => 409, 'error' => 'SESSION_CUTOFF_PASSED', 'message' => 'Se está cerrando el corte de las 08:00. Recarga en unos segundos.'];
    }

    $pf = ensureStockPortfolioRowServer($pdo, $ctx, $nowMs);
    // Bloqueo compra+venta misma startup en el mismo cierre
    $oppSide = ($side === 'buy') ? 'sell' : 'buy';
    $dupStmt = $pdo->prepare("SELECT COUNT(*) FROM stock_orders WHERE scope = :scope AND investor_id = :iid AND company_id = :cid AND side = :opp AND status = 'PENDING'");
    $dupStmt->execute([':scope' => $scope, ':iid' => $ctx['investorId'], ':cid' => $targetCid, ':opp' => $oppSide]);
    $hasOpp = (int)$dupStmt->fetchColumn() > 0;
    $dupStmt->closeCursor();
    if ($hasOpp) {
        return ['ok' => false, 'status' => 409, 'error' => 'SAME_SESSION_OPPOSITE_SIDE', 'message' => 'No puedes comprar y vender la misma startup en el mismo cierre. Cancela primero tu otra orden.'];
    }

    $feeRate = ((float)$cfg['feePct']) / 100.0;
    $curPrice = (float)($prices[$targetCid]['price'] ?? STOCK_MARKET_BASE_IPO_PRICE);
    $amountUsd = null;
    $qtyReq = null;

    if ($side === 'buy') {
        if ($ctx['investorKind'] === 'student' && (string)$ctx['companyId'] === $targetCid && $cfg['selfInvestPolicy'] === 'forbid') {
            return ['ok' => false, 'status' => 403, 'error' => 'INSIDER_TRADING_BLOCKED', 'message' => 'Prohibido invertir en tu propia startup por información privilegiada (insider trading).'];
        }
        $amountUsd = isset($body['amountUsd']) && is_numeric($body['amountUsd']) ? round((float)$body['amountUsd'], 2) : 0.0;
        if ($amountUsd < 1.0) {
            return ['ok' => false, 'status' => 400, 'error' => 'INVALID_AMOUNT', 'message' => 'El importe mínimo es 1,00 $.'];
        }
        $reserved = getStockPendingReservedUsdServer($pdo, $scope, $ctx['investorId']);
        $freeCash = round(max(0.0, (float)$pf['cash_usd'] - $reserved), 2);
        if ($amountUsd > $freeCash + 0.001) {
            return ['ok' => false, 'status' => 400, 'error' => 'INSUFFICIENT_CASH', 'message' => 'No tienes liquidez libre suficiente para esta orden.'];
        }
        $valInfo = computeStockPortfolioValuationServer($pf, $prices);
        $isOwnCo = ($ctx['investorKind'] === 'student' && (string)$ctx['companyId'] === $targetCid);
        $maxPct = $isOwnCo ? getStockSelfCapPctServer($cfg) : (int)$cfg['diversificationCapPct'];
        $h = json_decode((string)($pf['holdings_json'] ?? '{}'), true);
        $curPosVal = max(0, (int)($h[$targetCid]['qty'] ?? 0)) * $curPrice;
        $pBuyStmt = $pdo->prepare("SELECT COALESCE(SUM(amount_usd), 0) FROM stock_orders WHERE scope = :scope AND investor_id = :iid AND company_id = :cid AND side = 'buy' AND status = 'PENDING'");
        $pBuyStmt->execute([':scope' => $scope, ':iid' => $ctx['investorId'], ':cid' => $targetCid]);
        $pendCoUsd = (float)$pBuyStmt->fetchColumn();
        $pBuyStmt->closeCursor();
        $capUsd = ($maxPct / 100.0) * max(1.0, (float)$valInfo['netWorthUsd']);
        $roomUsd = max(0.0, $capUsd - $curPosVal - $pendCoUsd);
        if (($amountUsd / (1.0 + $feeRate)) > $roomUsd + 0.05) {
            $maxOrderUsd = round($roomUsd * (1.0 + $feeRate), 2);
            return [
                'ok' => false,
                'status' => 400,
                'error' => 'DIVERSIFICATION_CAP',
                'maxOrderUsd' => $maxOrderUsd,
                'message' => "Regla de diversificación (máx. {$maxPct} % por empresa): ahora mismo puedes invertir hasta {$maxOrderUsd} $."
            ];
        }
        if ($ctx['investorKind'] === 'student' && $cfg['supplyMode'] === 'limited') {
            $heldMap = getStockStudentSharesByCompanyServer($pdo, $scope);
            $avail = max(0, (int)$cfg['supplyTotalShares'] - (int)($heldMap[$targetCid] ?? 0));
            if ($avail <= 0) {
                return ['ok' => false, 'status' => 409, 'error' => 'NO_STOCK_AVAILABLE', 'message' => 'No quedan acciones libres de esta startup en modo escasez.'];
            }
        }
    } else {
        $qtyReq = isset($body['qty']) && is_numeric($body['qty']) ? (int)floor((float)$body['qty']) : 0;
        $h = json_decode((string)($pf['holdings_json'] ?? '{}'), true);
        $owned = max(0, (int)($h[$targetCid]['qty'] ?? 0));
        $pSellStmt = $pdo->prepare("SELECT COALESCE(SUM(qty_req), 0) FROM stock_orders WHERE scope = :scope AND investor_id = :iid AND company_id = :cid AND side = 'sell' AND status = 'PENDING'");
        $pSellStmt->execute([':scope' => $scope, ':iid' => $ctx['investorId'], ':cid' => $targetCid]);
        $pendSellQty = (int)$pSellStmt->fetchColumn();
        $pSellStmt->closeCursor();
        $availSell = max(0, $owned - $pendSellQty);
        if ($qtyReq < 1 || $qtyReq > $availSell) {
            return ['ok' => false, 'status' => 400, 'error' => 'INVALID_SELL_QTY', 'message' => "Solo tienes {$availSell} acciones disponibles para vender."];
        }
    }

    $orderId = 'STK-' . $nowMs . '-' . bin2hex(random_bytes(3));
    $ins = $pdo->prepare("
        INSERT INTO stock_orders (id, scope, investor_id, investor_kind, company_id, side, amount_usd, qty_req, status, created_at)
        VALUES (:id, :scope, :iid, :kind, :cid, :side, :amt, :qty, 'PENDING', :ts)
    ");
    $ins->execute([
        ':id' => $orderId,
        ':scope' => $scope,
        ':iid' => $ctx['investorId'],
        ':kind' => $ctx['investorKind'],
        ':cid' => $targetCid,
        ':side' => $side,
        ':amt' => $amountUsd,
        ':qty' => $qtyReq,
        ':ts' => $nowMs
    ]);

    return [
        'ok' => true,
        'status' => 200,
        'orderId' => $orderId,
        'nextCutoff' => getNextScheduledStockCutoffServer($nowMs)
    ];
}

function cancelStockOrderServer(\PDO $pdo, array $auth, array $body, int $nowMs): array {
    $state = loadReconciledStateForStockServer($pdo);
    $reqScope = isset($body['scope']) && is_string($body['scope']) ? $body['scope'] : null;
    $ctx = resolveStockMarketScopeForCallerServer($auth, $state, $reqScope);
    if (empty($ctx['ok'])) return $ctx;

    $orderId = trim(is_scalar($body['orderId'] ?? null) ? (string)$body['orderId'] : '');
    if ($orderId === '') {
        return ['ok' => false, 'status' => 400, 'error' => 'MISSING_ORDER_ID', 'message' => 'Falta el ID de la orden.'];
    }
    $latestRow = getLatestStockSessionRowServer($pdo, $ctx['scope']);
    if ($latestRow && !empty(getScheduledStockCutoffsBetweenServer((int)$latestRow['cutoff_ms'], $nowMs))) {
        return ['ok' => false, 'status' => 409, 'error' => 'SESSION_CUTOFF_PASSED', 'message' => 'El corte de las 08:00 está en curso; no puedes cancelar ahora.'];
    }

    $upd = $pdo->prepare("
        UPDATE stock_orders
        SET status = 'CANCELLED', note = 'Cancelada por el usuario', executed_at = :ts
        WHERE id = :id AND scope = :scope AND investor_id = :iid AND status = 'PENDING'
    ");
    $upd->execute([':ts' => $nowMs, ':id' => $orderId, ':scope' => $ctx['scope'], ':iid' => $ctx['investorId']]);
    if ($upd->rowCount() <= 0) {
        return ['ok' => false, 'status' => 404, 'error' => 'ORDER_NOT_FOUND', 'message' => 'Orden pendiente no encontrada.'];
    }
    return ['ok' => true, 'status' => 200, 'orderId' => $orderId];
}

function normalizeStockGuestAliasServer(string $raw): string {
    $clean = trim(preg_replace('/\s+/', ' ', strip_tags($raw)) ?? '');
    if (mb_strlen($clean, 'UTF-8') > 28) {
        $clean = mb_substr($clean, 0, 28, 'UTF-8');
    }
    return $clean;
}

function generateUniqueStockGuestCodeServer(\PDO $pdo): string {
    $chk = $pdo->prepare("SELECT COUNT(*) FROM stock_guests WHERE UPPER(code) = :code");
    for ($i = 0; $i < 40; $i++) {
        $code = 'PROF-' . (string)random_int(1000, 9999);
        $chk->execute([':code' => $code]);
        $exists = (int)$chk->fetchColumn() > 0;
        $chk->closeCursor();
        if (!$exists) return $code;
    }
    return 'PROF-' . strtoupper(bin2hex(random_bytes(3)));
}

function listStockGuestsServer(\PDO $pdo): array {
    ensureStockMarketTablesServer($pdo);
    $stmt = $pdo->query("SELECT id, code, alias, active, revoked_at, token_version, created_at, updated_at FROM stock_guests ORDER BY created_at DESC");
    $rows = $stmt ? $stmt->fetchAll(\PDO::FETCH_ASSOC) : [];
    if ($stmt) $stmt->closeCursor();
    $out = [];
    foreach ($rows as $r) {
        $out[] = [
            'id' => (string)($r['id'] ?? ''),
            'code' => (string)($r['code'] ?? ''),
            'alias' => (string)($r['alias'] ?? ''),
            'active' => !empty($r['active']) && empty($r['revoked_at']),
            'revokedAt' => isset($r['revoked_at']) && $r['revoked_at'] !== null ? (int)$r['revoked_at'] : null,
            'createdAt' => (int)($r['created_at'] ?? 0),
            'updatedAt' => (int)($r['updated_at'] ?? 0)
        ];
    }
    return $out;
}

function createStockGuestServer(\PDO $pdo, string $aliasRaw, ?string $pinRaw, int $nowMs): array {
    ensureStockMarketTablesServer($pdo);
    $alias = normalizeStockGuestAliasServer($aliasRaw);
    if (mb_strlen($alias, 'UTF-8') < 2) {
        return ['ok' => false, 'status' => 400, 'error' => 'INVALID_ALIAS', 'message' => 'El alias debe tener entre 2 y 28 caracteres.'];
    }
    $pinTrim = trim((string)($pinRaw ?? ''));
    if ($pinTrim !== '') {
        if (preg_match('/^\d{4}$/', $pinTrim) !== 1) {
            return ['ok' => false, 'status' => 400, 'error' => 'INVALID_PIN', 'message' => 'El PIN debe ser exactamente 4 dígitos numéricos.'];
        }
        $plainPin = $pinTrim;
    } else {
        $plainPin = str_pad((string)random_int(0, 9999), 4, '0', STR_PAD_LEFT);
    }
    $code = generateUniqueStockGuestCodeServer($pdo);
    $id = 'gst_' . $nowMs . '_' . bin2hex(random_bytes(3));
    $pinHash = password_hash($plainPin, PASSWORD_BCRYPT);
    $ins = $pdo->prepare("
        INSERT INTO stock_guests (id, code, alias, pin_hash, active, revoked_at, token_version, created_at, updated_at)
        VALUES (:id, :code, :alias, :phash, 1, NULL, 1, :ts, :ts)
    ");
    $ins->execute([
        ':id' => $id,
        ':code' => $code,
        ':alias' => $alias,
        ':phash' => $pinHash,
        ':ts' => $nowMs
    ]);
    return [
        'ok' => true,
        'status' => 200,
        'guest' => [
            'id' => $id,
            'code' => $code,
            'alias' => $alias,
            'active' => true,
            'revokedAt' => null,
            'createdAt' => $nowMs,
            'updatedAt' => $nowMs
        ],
        'plainPin' => $plainPin,
        'guests' => listStockGuestsServer($pdo)
    ];
}

function toggleStockGuestServer(\PDO $pdo, string $guestId, bool $active, int $nowMs): array {
    ensureStockMarketTablesServer($pdo);
    $cleanId = preg_replace('/[^A-Za-z0-9_-]/', '', $guestId);
    if ($cleanId === '') {
        return ['ok' => false, 'status' => 400, 'error' => 'INVALID_GUEST_ID', 'message' => 'ID de invitado no válido.'];
    }
    if ($active) {
        $upd = $pdo->prepare("UPDATE stock_guests SET active = 1, revoked_at = NULL, updated_at = :ts WHERE id = :id");
        $upd->execute([':ts' => $nowMs, ':id' => $cleanId]);
    } else {
        $upd = $pdo->prepare("UPDATE stock_guests SET active = 0, revoked_at = :ts, token_version = token_version + 1, updated_at = :ts WHERE id = :id");
        $upd->execute([':ts' => $nowMs, ':id' => $cleanId]);
    }
    if ($upd->rowCount() <= 0) {
        return ['ok' => false, 'status' => 404, 'error' => 'GUEST_NOT_FOUND', 'message' => 'Perfil invitado no encontrado.'];
    }
    return ['ok' => true, 'status' => 200, 'guests' => listStockGuestsServer($pdo)];
}

function resetStockGuestPinServer(\PDO $pdo, string $guestId, ?string $pinRaw, int $nowMs): array {
    ensureStockMarketTablesServer($pdo);
    $cleanId = preg_replace('/[^A-Za-z0-9_-]/', '', $guestId);
    if ($cleanId === '') {
        return ['ok' => false, 'status' => 400, 'error' => 'INVALID_GUEST_ID', 'message' => 'ID de invitado no válido.'];
    }
    $pinTrim = trim((string)($pinRaw ?? ''));
    if ($pinTrim !== '') {
        if (preg_match('/^\d{4}$/', $pinTrim) !== 1) {
            return ['ok' => false, 'status' => 400, 'error' => 'INVALID_PIN', 'message' => 'El PIN debe ser exactamente 4 dígitos numéricos.'];
        }
        $plainPin = $pinTrim;
    } else {
        $plainPin = str_pad((string)random_int(0, 9999), 4, '0', STR_PAD_LEFT);
    }
    $pinHash = password_hash($plainPin, PASSWORD_BCRYPT);
    $upd = $pdo->prepare("UPDATE stock_guests SET pin_hash = :phash, token_version = token_version + 1, updated_at = :ts WHERE id = :id");
    $upd->execute([':phash' => $pinHash, ':ts' => $nowMs, ':id' => $cleanId]);
    if ($upd->rowCount() <= 0) {
        return ['ok' => false, 'status' => 404, 'error' => 'GUEST_NOT_FOUND', 'message' => 'Perfil invitado no encontrado.'];
    }
    $sel = $pdo->prepare("SELECT id, code, alias FROM stock_guests WHERE id = :id");
    $sel->execute([':id' => $cleanId]);
    $gRow = $sel->fetch(\PDO::FETCH_ASSOC);
    $sel->closeCursor();
    return [
        'ok' => true,
        'status' => 200,
        'guest' => $gRow ?: ['id' => $cleanId, 'code' => '', 'alias' => ''],
        'plainPin' => $plainPin,
        'guests' => listStockGuestsServer($pdo)
    ];
}

function deleteStockGuestServer(\PDO $pdo, string $guestId, int $nowMs): array {
    ensureStockMarketTablesServer($pdo);
    $cleanId = preg_replace('/[^A-Za-z0-9_-]/', '', $guestId);
    if ($cleanId === '') {
        return ['ok' => false, 'status' => 400, 'error' => 'INVALID_GUEST_ID', 'message' => 'ID de invitado no válido.'];
    }
    $del = $pdo->prepare("DELETE FROM stock_guests WHERE id = :id");
    $del->execute([':id' => $cleanId]);
    if ($del->rowCount() <= 0) {
        return ['ok' => false, 'status' => 404, 'error' => 'GUEST_NOT_FOUND', 'message' => 'Perfil invitado no encontrado.'];
    }
    $invId = 'G:' . $cleanId;
    $pdo->prepare("UPDATE stock_orders SET status = 'CANCELLED', note = 'Perfil invitado eliminado', executed_at = :ts WHERE investor_id = :iid AND status = 'PENDING'")
        ->execute([':ts' => $nowMs, ':iid' => $invId]);
    $pdo->prepare("DELETE FROM stock_portfolios WHERE investor_id = :iid")
        ->execute([':iid' => $invId]);
    return ['ok' => true, 'status' => 200, 'guests' => listStockGuestsServer($pdo)];
}

function adminStockMarketActionServer(\PDO $pdo, array $auth, array $body, int $nowMs): array {
    if (empty($auth['isCoordinator'])) {
        return ['ok' => false, 'status' => 403, 'error' => 'COORD_ONLY', 'message' => 'Solo Coordinación puede administrar la Bolsa.'];
    }
    $action = strtoupper(trim(is_scalar($body['action'] ?? null) ? (string)$body['action'] : ''));
    $state = loadReconciledStateForStockServer($pdo);
    ensureStockMarketTablesServer($pdo);

    if ($action === 'LIST_GUESTS') {
        return ['ok' => true, 'status' => 200, 'guests' => listStockGuestsServer($pdo)];
    }

    if ($action === 'CREATE_GUEST') {
        $alias = is_scalar($body['alias'] ?? null) ? (string)$body['alias'] : '';
        $pin = isset($body['pin']) && is_scalar($body['pin']) ? (string)$body['pin'] : null;
        return createStockGuestServer($pdo, $alias, $pin, $nowMs);
    }

    if ($action === 'TOGGLE_GUEST') {
        $gid = is_scalar($body['guestId'] ?? null) ? (string)$body['guestId'] : '';
        $active = !empty($body['active']);
        return toggleStockGuestServer($pdo, $gid, $active, $nowMs);
    }

    if ($action === 'RESET_GUEST_PIN') {
        $gid = is_scalar($body['guestId'] ?? null) ? (string)$body['guestId'] : '';
        $pin = isset($body['pin']) && is_scalar($body['pin']) ? (string)$body['pin'] : null;
        return resetStockGuestPinServer($pdo, $gid, $pin, $nowMs);
    }

    if ($action === 'DELETE_GUEST') {
        $gid = is_scalar($body['guestId'] ?? null) ? (string)$body['guestId'] : '';
        return deleteStockGuestServer($pdo, $gid, $nowMs);
    }

    if ($action === 'UPDATE_CONFIG') {
        $newCfg = normalizeStockMarketConfigServer($body['config'] ?? []);
        if (!isset($state['config']) || !is_array($state['config'])) $state['config'] = [];
        $state['config']['stockMarket'] = $newCfg;
        $state['config']['stockMarketUpdatedAt'] = $nowMs;
        $state['version'] = ((int)($state['version'] ?? 1)) + 1;
        $state['lastUpdated'] = $nowMs;
        $state['sharedUpdatedAt'] = $nowMs;
        $stateForJson = $state;
        if (function_exists('finalizeStateMapsForJsonServer')) {
            finalizeStateMapsForJsonServer($stateForJson);
        }
        $pdo->prepare("INSERT OR REPLACE INTO state (id, data, updated_at) VALUES ('current', :data, CURRENT_TIMESTAMP)")
            ->execute([':data' => json_encode($stateForJson, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES)]);
        if (function_exists('syncStateMeta')) syncStateMeta($pdo, $state);
        return ['ok' => true, 'status' => 200, 'config' => $newCfg];
    }

    if ($action === 'FORCE_CUT') {
        $scope = strtolower(trim(is_scalar($body['scope'] ?? null) ? (string)$body['scope'] : 'test'));
        if ($scope !== 'test') {
            return ['ok' => false, 'status' => 403, 'error' => 'TEST_SCOPE_ONLY', 'message' => 'El corte forzado manual solo está permitido en el entorno de pruebas (TEST).'];
        }
        $ipoCreated = false;
        $latest = ensureStockIpoSessionServer($pdo, $state, 'test', $nowMs, $ipoCreated);
        $nextSeq = ((int)($latest['session_seq'] ?? 0)) + 1;
        $sKey = 'MANUAL-TEST-' . $nextSeq . '-' . $nowMs;
        $stateMutated = false;
        $allMod = [];
        if ($ipoCreated) {
            $ipoMed = evaluateStockIpoMedalsIfNeededServer($pdo, $state, 'test', $nowMs);
            if (!empty($ipoMed['mutated'])) {
                $stateMutated = true;
                foreach (($ipoMed['modifiedCompanyIds'] ?? []) as $mc) $allMod[(string)$mc] = true;
            }
        }
        $res = executeStockMarketCutTxServer($pdo, $state, 'test', $sKey, $nowMs, true, $stateMutated);
        foreach (($res['modifiedCompanyIds'] ?? []) as $mc) $allMod[(string)$mc] = true;
        if ($stateMutated) {
            persistStockStateMutationsServer($pdo, $state, array_keys($allMod), $nowMs);
        }
        return ['ok' => true, 'status' => 200, 'result' => $res];
    }

    if ($action === 'RESET_TEST') {
        purgeTestStockMarketServer($pdo);
        return ['ok' => true, 'status' => 200, 'message' => 'Bolsa TEST reiniciada por completo.'];
    }

    return ['ok' => false, 'status' => 400, 'error' => 'UNKNOWN_ACTION', 'message' => 'Acción de administración de Bolsa no reconocida.'];
}

function purgeTestStockMarketServer(\PDO $pdo): void {
    try {
        ensureStockMarketTablesServer($pdo);
        $pdo->exec("DELETE FROM stock_orders WHERE scope = 'test'");
        $pdo->exec("DELETE FROM stock_portfolios WHERE scope = 'test'");
        $pdo->exec("DELETE FROM stock_sessions WHERE scope = 'test'");
    } catch (\Throwable $e) {}
}

function purgeAllStockMarketServer(\PDO $pdo): void {
    try {
        ensureStockMarketTablesServer($pdo);
        $pdo->exec("DELETE FROM stock_orders");
        $pdo->exec("DELETE FROM stock_portfolios");
        $pdo->exec("DELETE FROM stock_sessions");
    } catch (\Throwable $e) {}
}

function handleDeletedCompanyInStockMarketServer(\PDO $pdo, string $delCid, int $nowMs): void {
    $cid = trim($delCid);
    if ($cid === '') return;
    try {
        ensureStockMarketTablesServer($pdo);
        foreach (['promo', 'test'] as $sc) {
            $latest = getLatestStockSessionRowServer($pdo, $sc);
            $lastPrices = ($latest && !empty($latest['prices_json'])) ? json_decode((string)$latest['prices_json'], true) : [];
            if (!is_array($lastPrices)) $lastPrices = [];
            liquidateDeletedCompaniesInScopeServer($pdo, $sc, [$cid => true], $lastPrices, $nowMs);
        }
    } catch (\Throwable $e) {}
}

function exportStockMarketBackupServer(\PDO $pdo): array {
    try {
        ensureStockMarketTablesServer($pdo);
        $sessions = $pdo->query("SELECT scope, session_seq, session_key, cutoff_ms, executed_at, status, phase, prices_json, meta_json FROM stock_sessions")->fetchAll(\PDO::FETCH_ASSOC);
        $portfolios = $pdo->query("SELECT scope, investor_id, investor_kind, company_id, role_key, display_label, class_group, cash_usd, holdings_json, executed_buys, active_sessions, ui_enabled, welcome_seen, updated_at FROM stock_portfolios")->fetchAll(\PDO::FETCH_ASSOC);
        $orders = $pdo->query("SELECT id, scope, investor_id, investor_kind, company_id, side, amount_usd, qty_req, status, session_key, exec_price, exec_qty, fee_usd, refund_usd, note, created_at, executed_at FROM stock_orders")->fetchAll(\PDO::FETCH_ASSOC);
        return [
            'sessions' => is_array($sessions) ? $sessions : [],
            'portfolios' => is_array($portfolios) ? $portfolios : [],
            'orders' => is_array($orders) ? $orders : []
        ];
    } catch (\Throwable $e) {
        return ['sessions' => [], 'portfolios' => [], 'orders' => []];
    }
}

function restoreStockMarketBackupServer(\PDO $pdo, array $bk): void {
    if (!isset($bk['sessions'], $bk['portfolios'], $bk['orders'])
        || !is_array($bk['sessions']) || !is_array($bk['portfolios']) || !is_array($bk['orders'])) {
        return;
    }
    ensureStockMarketTablesServer($pdo);
    $pdo->exec("DELETE FROM stock_orders");
    $pdo->exec("DELETE FROM stock_portfolios");
    $pdo->exec("DELETE FROM stock_sessions");

    if (!empty($bk['sessions']) && is_array($bk['sessions'])) {
        $insS = $pdo->prepare("
            INSERT OR REPLACE INTO stock_sessions (scope, session_seq, session_key, cutoff_ms, executed_at, status, phase, prices_json, meta_json)
            VALUES (:scope, :seq, :skey, :cutoff_ms, :exec_at, :status, :phase, :prices, :meta)
        ");
        foreach ($bk['sessions'] as $r) {
            if (!is_array($r)) continue;
            $insS->execute([
                ':scope' => (string)($r['scope'] ?? 'promo'),
                ':seq' => (int)($r['session_seq'] ?? 0),
                ':skey' => (string)($r['session_key'] ?? 'IPO'),
                ':cutoff_ms' => (int)($r['cutoff_ms'] ?? 0),
                ':exec_at' => (int)($r['executed_at'] ?? 0),
                ':status' => (string)($r['status'] ?? 'EXECUTED'),
                ':phase' => (string)($r['phase'] ?? 'III'),
                ':prices' => (string)($r['prices_json'] ?? '{}'),
                ':meta' => (string)($r['meta_json'] ?? '{}')
            ]);
        }
    }

    if (!empty($bk['portfolios']) && is_array($bk['portfolios'])) {
        $insP = $pdo->prepare("
            INSERT OR REPLACE INTO stock_portfolios (
                scope, investor_id, investor_kind, company_id, role_key, display_label, class_group,
                cash_usd, holdings_json, executed_buys, active_sessions, ui_enabled, welcome_seen, updated_at
            ) VALUES (
                :scope, :iid, :kind, :cid, :rkey, :label, :cls,
                :cash, :hjson, :eb, :as, :ue, :ws, :ts
            )
        ");
        foreach ($bk['portfolios'] as $r) {
            if (!is_array($r)) continue;
            $insP->execute([
                ':scope' => (string)($r['scope'] ?? 'promo'),
                ':iid' => (string)($r['investor_id'] ?? ''),
                ':kind' => (string)($r['investor_kind'] ?? 'student'),
                ':cid' => isset($r['company_id']) ? (string)$r['company_id'] : null,
                ':rkey' => isset($r['role_key']) ? (string)$r['role_key'] : null,
                ':label' => (string)($r['display_label'] ?? ''),
                ':cls' => (string)($r['class_group'] ?? ''),
                ':cash' => (float)($r['cash_usd'] ?? STOCK_MARKET_INITIAL_CASH),
                ':hjson' => (string)($r['holdings_json'] ?? '{}'),
                ':eb' => (int)($r['executed_buys'] ?? 0),
                ':as' => (int)($r['active_sessions'] ?? 0),
                ':ue' => !empty($r['ui_enabled']) ? 1 : 0,
                ':ws' => !empty($r['welcome_seen']) ? 1 : 0,
                ':ts' => (int)($r['updated_at'] ?? 0)
            ]);
        }
    }

    if (!empty($bk['orders']) && is_array($bk['orders'])) {
        $insO = $pdo->prepare("
            INSERT OR REPLACE INTO stock_orders (
                id, scope, investor_id, investor_kind, company_id, side, amount_usd, qty_req,
                status, session_key, exec_price, exec_qty, fee_usd, refund_usd, note, created_at, executed_at
            ) VALUES (
                :id, :scope, :iid, :kind, :cid, :side, :amt, :qty,
                :status, :skey, :eprice, :eqty, :fee, :refund, :note, :cat, :eat
            )
        ");
        foreach ($bk['orders'] as $r) {
            if (!is_array($r)) continue;
            $insO->execute([
                ':id' => (string)($r['id'] ?? ''),
                ':scope' => (string)($r['scope'] ?? 'promo'),
                ':iid' => (string)($r['investor_id'] ?? ''),
                ':kind' => (string)($r['investor_kind'] ?? 'student'),
                ':cid' => (string)($r['company_id'] ?? ''),
                ':side' => (string)($r['side'] ?? 'buy'),
                ':amt' => isset($r['amount_usd']) && $r['amount_usd'] !== null ? (float)$r['amount_usd'] : null,
                ':qty' => isset($r['qty_req']) && $r['qty_req'] !== null ? (int)$r['qty_req'] : null,
                ':status' => (string)($r['status'] ?? 'PENDING'),
                ':skey' => isset($r['session_key']) && $r['session_key'] !== null ? (string)$r['session_key'] : null,
                ':eprice' => isset($r['exec_price']) && $r['exec_price'] !== null ? (float)$r['exec_price'] : null,
                ':eqty' => isset($r['exec_qty']) && $r['exec_qty'] !== null ? (int)$r['exec_qty'] : null,
                ':fee' => isset($r['fee_usd']) && $r['fee_usd'] !== null ? (float)$r['fee_usd'] : null,
                ':refund' => isset($r['refund_usd']) && $r['refund_usd'] !== null ? (float)$r['refund_usd'] : null,
                ':note' => isset($r['note']) && $r['note'] !== null ? (string)$r['note'] : null,
                ':cat' => (int)($r['created_at'] ?? 0),
                ':eat' => isset($r['executed_at']) && $r['executed_at'] !== null ? (int)$r['executed_at'] : null
            ]);
        }
    }
}
