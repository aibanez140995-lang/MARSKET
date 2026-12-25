<?php
declare(strict_types=1);

/**
 * MARS-KET OS — Coevaluación Zero-Text por Fase (Bloque 4)
 * Tabla SQLite separada (`peer_evaluations`), sin texto libre (RGPD),
 * 1 único envío definitivo por rol/fase (reapertura exclusiva de Coordinación),
 * y Mapa de Calor docente con 3 detectores orientativos (TRIZ).
 * NUNCA modifica automáticamente el Acta ni el IGE.
 */

const PEER_EVAL_VALID_PHASES = ['I', 'II', 'III', 'IV'];
const PEER_EVAL_BASE_ROLES = ['CEO', 'TECNICO', 'FINANZAS', 'MARKETING', 'OPERACIONES_IA'];
const PEER_EVAL_ALL_ROLES = ['CEO', 'TECNICO', 'FINANZAS', 'MARKETING', 'OPERACIONES_IA', 'AUXILIAR'];
const PEER_EVAL_REASONS = [
    'PUNTUALIDAD' => 'Plazos / puntualidad en entregas',
    'CALIDAD' => 'Calidad del trabajo entregado',
    'APOYO' => 'Colaboración y comunicación en equipo'
];

function ensurePeerEvaluationsTableServer(\PDO $pdo): void {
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
        )
    ");
    $pdo->exec("CREATE INDEX IF NOT EXISTS idx_peer_eval_phase_co ON peer_evaluations(phase, company_id)");
}

function normalizePeerEvalPhaseServer($phase): string {
    if (!is_scalar($phase)) return 'OFF';
    $up = strtoupper(trim((string)$phase));
    return in_array($up, PEER_EVAL_VALID_PHASES, true) ? $up : 'OFF';
}

function normalizePeerEvalRoleServer($role): string {
    if (!is_scalar($role)) return '';
    $up = strtoupper(trim((string)$role));
    if ($up === 'OPERACIONES') return 'OPERACIONES_IA';
    return in_array($up, PEER_EVAL_ALL_ROLES, true) ? $up : '';
}

function parseStrictPeerEvalIntScoreServer($raw): int {
    if (is_int($raw)) return $raw;
    if (is_string($raw) && preg_match('/^[0-3]$/', trim($raw)) === 1) {
        return (int)trim($raw);
    }
    return -1;
}

function hasActiveAuxiliarForCompanyServer(array $co, string $coId = ''): bool {
    $isTestCo = !empty($co['isTestCompany'])
        || strtoupper(trim((string)($co['classGroup'] ?? ''))) === 'TEST'
        || str_starts_with(strtoupper(trim($coId)), 'TEST-');

    $reqSt = strtoupper(trim((string)($co['auxRoleRequest']['status'] ?? '')));
    $auxPin = trim((string)($co['authVault']['roles']['AUXILIAR'] ?? ''));

    // Si el auxiliar fue explícitamente desactivado y no tiene PIN real, ignorar cualquier auxRoleDept residual
    if ($reqSt === 'INACTIVO' && ($isTestCo || $auxPin === '')) {
        return false;
    }

    if ($reqSt === 'APROBADO') return true;
    $auxDept = trim((string)($co['auxRoleDept'] ?? ''));
    if ($auxDept !== '') return true;
    if (!$isTestCo && $auxPin !== '') return true;
    return false;
}

function getExpectedPeerEvalRolesForCompanyServer(array $co, string $coId = ''): array {
    $roles = PEER_EVAL_BASE_ROLES;
    if (hasActiveAuxiliarForCompanyServer($co, $coId)) {
        $roles[] = 'AUXILIAR';
    }
    return $roles;
}

function getMyPeerEvalSubmittedPhasesServer(\PDO $pdo, string $coId, string $rawRole): array {
    $role = normalizePeerEvalRoleServer($rawRole);
    if ($coId === '' || $role === '') return [];
    try {
        ensurePeerEvaluationsTableServer($pdo);
        $stmt = $pdo->prepare("
            SELECT DISTINCT phase
            FROM peer_evaluations
            WHERE company_id = :cid AND rater_role = :rr
        ");
        $stmt->execute([':cid' => $coId, ':rr' => $role]);
        $rows = $stmt->fetchAll(\PDO::FETCH_COLUMN);
        $stmt->closeCursor();
        $out = [];
        foreach (is_array($rows) ? $rows : [] as $ph) {
            $norm = normalizePeerEvalPhaseServer($ph);
            if ($norm !== 'OFF') $out[] = $norm;
        }
        return array_values(array_unique($out));
    } catch (\Throwable $e) {
        return [];
    }
}

function submitPeerEvaluationServer(\PDO $pdo, array $state, string $coId, string $rawRole, array $body, int $nowMs): array {
    ensurePeerEvaluationsTableServer($pdo);
    $raterRole = normalizePeerEvalRoleServer($rawRole);
    if ($raterRole === '') {
        return ['ok' => false, 'status' => 403, 'error' => 'INVALID_ROLE', 'message' => 'Rol de alumnado no válido.'];
    }
    $co = is_array($state['companies'][$coId] ?? null) ? $state['companies'][$coId] : null;
    if (!$co) {
        return ['ok' => false, 'status' => 404, 'error' => 'COMPANY_NOT_FOUND', 'message' => 'Startup no encontrada.'];
    }

    $activePhase = normalizePeerEvalPhaseServer($state['config']['peerEvalPhase'] ?? 'OFF');
    $reqPhase = normalizePeerEvalPhaseServer($body['phase'] ?? $activePhase);
    if ($activePhase === 'OFF' || $reqPhase === 'OFF' || $reqPhase !== $activePhase) {
        return ['ok' => false, 'status' => 409, 'error' => 'PEER_EVAL_CLOSED', 'message' => 'La ventana de coevaluación para esta fase no está abierta.'];
    }

    // 1 único envío definitivo por puesto y fase
    $chkStmt = $pdo->prepare("SELECT COUNT(*) FROM peer_evaluations WHERE company_id = :cid AND phase = :ph AND rater_role = :rr");
    $chkStmt->execute([':cid' => $coId, ':ph' => $activePhase, ':rr' => $raterRole]);
    $existingCnt = (int)$chkStmt->fetchColumn();
    $chkStmt->closeCursor();
    if ($existingCnt > 0) {
        return ['ok' => false, 'status' => 409, 'error' => 'PEER_EVAL_ALREADY_SUBMITTED', 'message' => "Ya enviaste tu coevaluación de la Fase {$activePhase} (envío definitivo)."];
    }

    $expectedRoles = getExpectedPeerEvalRolesForCompanyServer($co, $coId);
    if (!in_array($raterRole, $expectedRoles, true)) {
        $expectedRoles[] = $raterRole;
    }

    $rawRatings = is_array($body['ratings'] ?? null) ? $body['ratings'] : [];
    $mvpRole = normalizePeerEvalRoleServer($body['mvpRole'] ?? '');
    if ($mvpRole === '' || $mvpRole === $raterRole || !in_array($mvpRole, $expectedRoles, true)) {
        return ['ok' => false, 'status' => 400, 'error' => 'INVALID_MVP', 'message' => 'Debes elegir un compañero distinto de ti como ⭐ MVP de la fase.'];
    }

    $rowsToInsert = [];
    $nonVacantTeammates = 0;
    foreach ($expectedRoles as $targetRole) {
        $entry = is_array($rawRatings[$targetRole] ?? null) ? $rawRatings[$targetRole] : null;
        if (!$entry) {
            return ['ok' => false, 'status' => 400, 'error' => 'INCOMPLETE_RATINGS', 'message' => "Falta evaluar el puesto {$targetRole}."];
        }
        $score = array_key_exists('score', $entry) ? parseStrictPeerEvalIntScoreServer($entry['score']) : -1;
        $isSelf = ($targetRole === $raterRole);
        if ($isSelf && !in_array($score, [1, 2, 3], true)) {
            return ['ok' => false, 'status' => 400, 'error' => 'INVALID_SELF_SCORE', 'message' => 'Tu autoevaluación debe ser 🟢, 🟡 o 🔴 (no puede ser puesto vacante).'];
        }
        if (!$isSelf && !in_array($score, [0, 1, 2, 3], true)) {
            return ['ok' => false, 'status' => 400, 'error' => 'INVALID_SCORE', 'message' => "Valoración no válida para {$targetRole}."];
        }
        if (!$isSelf && $score > 0) {
            $nonVacantTeammates++;
        }
        if ($targetRole === $mvpRole && $score === 0) {
            return ['ok' => false, 'status' => 400, 'error' => 'MVP_VACANT', 'message' => 'No puedes marcar como ⭐ MVP a un puesto vacante.'];
        }
        $reasonCode = null;
        if ($score === 1 || $score === 2) {
            $rc = is_scalar($entry['reasonCode'] ?? null) ? strtoupper(trim((string)$entry['reasonCode'])) : '';
            if (!isset(PEER_EVAL_REASONS[$rc])) {
                return ['ok' => false, 'status' => 400, 'error' => 'REASON_REQUIRED', 'message' => "Selecciona un motivo tipificado (Puntualidad, Calidad o Apoyo) para {$targetRole}."];
            }
            $reasonCode = $rc;
        }
        $rowsToInsert[] = [
            'target_role' => $targetRole,
            'score' => $score,
            'reason_code' => $reasonCode,
            'is_mvp' => ($targetRole === $mvpRole) ? 1 : 0
        ];
    }

    if ($nonVacantTeammates === 0) {
        return ['ok' => false, 'status' => 400, 'error' => 'ALL_VACANT', 'message' => 'Al menos un compañero debe estar activo (no vacante).'];
    }

    $insStmt = $pdo->prepare("
        INSERT INTO peer_evaluations (company_id, phase, rater_role, target_role, score, reason_code, is_mvp, created_at)
        VALUES (:cid, :ph, :rr, :tr, :sc, :rc, :mvp, :ts)
    ");
    foreach ($rowsToInsert as $rIns) {
        $insStmt->execute([
            ':cid' => $coId,
            ':ph' => $activePhase,
            ':rr' => $raterRole,
            ':tr' => $rIns['target_role'],
            ':sc' => $rIns['score'],
            ':rc' => $rIns['reason_code'],
            ':mvp' => $rIns['is_mvp'],
            ':ts' => $nowMs
        ]);
    }

    return [
        'ok' => true,
        'status' => 200,
        'phase' => $activePhase,
        'submittedPhases' => getMyPeerEvalSubmittedPhasesServer($pdo, $coId, $raterRole)
    ];
}

function reopenPeerEvaluationRoleServer(\PDO $pdo, string $coId, string $phase, string $raterRole): array {
    ensurePeerEvaluationsTableServer($pdo);
    $ph = normalizePeerEvalPhaseServer($phase);
    $rr = normalizePeerEvalRoleServer($raterRole);
    if ($coId === '' || $ph === 'OFF' || $rr === '') {
        return ['ok' => false, 'status' => 400, 'error' => 'INVALID_PARAMS', 'message' => 'Parámetros inválidos para reabrir coevaluación.'];
    }
    $delStmt = $pdo->prepare("DELETE FROM peer_evaluations WHERE company_id = :cid AND phase = :ph AND rater_role = :rr");
    $delStmt->execute([':cid' => $coId, ':ph' => $ph, ':rr' => $rr]);
    return ['ok' => true, 'status' => 200, 'deletedRows' => $delStmt->rowCount(), 'companyId' => $coId, 'phase' => $ph, 'raterRole' => $rr];
}

function exportPeerEvaluationsBackupServer(\PDO $pdo): array {
    try {
        ensurePeerEvaluationsTableServer($pdo);
        $stmt = $pdo->query("SELECT company_id, phase, rater_role, target_role, score, reason_code, is_mvp, created_at FROM peer_evaluations");
        $rows = $stmt ? $stmt->fetchAll(\PDO::FETCH_ASSOC) : [];
        if ($stmt) $stmt->closeCursor();
        return is_array($rows) ? $rows : [];
    } catch (\Throwable $e) {
        return [];
    }
}

function restorePeerEvaluationsBackupServer(\PDO $pdo, array $rows): void {
    ensurePeerEvaluationsTableServer($pdo);
    $pdo->exec("DELETE FROM peer_evaluations");
    if (empty($rows)) return;
    $ins = $pdo->prepare("
        INSERT OR REPLACE INTO peer_evaluations (company_id, phase, rater_role, target_role, score, reason_code, is_mvp, created_at)
        VALUES (:cid, :ph, :rr, :tr, :sc, :rc, :mvp, :ts)
    ");
    foreach ($rows as $r) {
        if (!is_array($r)) continue;
        $cid = trim((string)($r['company_id'] ?? ''));
        $ph = normalizePeerEvalPhaseServer($r['phase'] ?? 'OFF');
        $rr = normalizePeerEvalRoleServer($r['rater_role'] ?? '');
        $tr = normalizePeerEvalRoleServer($r['target_role'] ?? '');
        $sc = array_key_exists('score', $r) ? parseStrictPeerEvalIntScoreServer($r['score']) : -1;
        if ($cid === '' || $ph === 'OFF' || $rr === '' || $tr === '' || $sc < 0 || $sc > 3) continue;
        $rc = null;
        if ($sc === 1 || $sc === 2) {
            $rcRaw = is_scalar($r['reason_code'] ?? null) ? strtoupper(trim((string)$r['reason_code'])) : '';
            $rc = isset(PEER_EVAL_REASONS[$rcRaw]) ? $rcRaw : null;
        }
        $mvp = !empty($r['is_mvp']) ? 1 : 0;
        $ts = isset($r['created_at']) && is_numeric($r['created_at']) ? (int)$r['created_at'] : (int)round(microtime(true) * 1000);
        $ins->execute([
            ':cid' => $cid,
            ':ph' => $ph,
            ':rr' => $rr,
            ':tr' => $tr,
            ':sc' => $sc,
            ':rc' => $rc,
            ':mvp' => $mvp,
            ':ts' => $ts
        ]);
    }
}

function parsePeerEvalDeadlineEndMsServer($dateStr): ?int {
    if (!is_scalar($dateStr)) return null;
    $s = trim((string)$dateStr);
    if ($s === '') return null;
    try {
        $tz = new \DateTimeZone('Europe/Madrid');
        if (preg_match('/^\d{4}-\d{2}-\d{2}$/', $s) === 1) {
            $dt = new \DateTimeImmutable($s . ' 23:59:59', $tz);
            return $dt->getTimestamp() * 1000;
        }
        if (preg_match('/^\d{4}-\d{2}-\d{2}[T ]\d{2}:\d{2}(:\d{2})?$/', $s) === 1) {
            $norm = str_replace('T', ' ', $s);
            if (strlen($norm) === 16) $norm .= ':59';
            $dt = new \DateTimeImmutable($norm, $tz);
            return $dt->getTimestamp() * 1000;
        }
        $dt = new \DateTimeImmutable($s, $tz);
        return $dt->getTimestamp() * 1000;
    } catch (\Throwable $e) {
        return null;
    }
}

function parsePeerEvalTsMsServer($raw): ?int {
    if (is_int($raw) || is_float($raw)) {
        $v = (int)$raw;
        return $v > 0 ? $v : null;
    }
    if (!is_scalar($raw)) return null;
    $s = trim((string)$raw);
    if ($s === '') return null;
    if (ctype_digit($s)) {
        $v = (int)$s;
        return $v > 0 ? $v : null;
    }
    try {
        $dt = new \DateTimeImmutable($s);
        $ms = $dt->getTimestamp() * 1000;
        return $ms > 0 ? $ms : null;
    } catch (\Throwable $e) {
        return null;
    }
}

function hasPendingHrForCompanyServer(array $co): bool {
    if (!is_array($co['inactivityReports'] ?? null)) return false;
    foreach ($co['inactivityReports'] as $hr) {
        if (!is_array($hr)) continue;
        $st = strtoupper(trim((string)($hr['status'] ?? 'PENDIENTE')));
        if ($st !== 'RESUELTO' && $st !== 'CERRADO' && $st !== 'ARCHIVADO') {
            return true;
        }
    }
    return false;
}

function hasLateOrOverdueDeliverableServer(array $co, array $state, int $nowMs): bool {
    $cfg = is_array($state['config'] ?? null) ? $state['config'] : [];
    $sched = is_array($cfg['deliverableSchedule'] ?? null) ? $cfg['deliverableSchedule'] : [];
    $deadlines = is_array($cfg['deadlines'] ?? null) ? $cfg['deadlines'] : [];
    $delivs = is_array($co['deliverables'] ?? null) ? $co['deliverables'] : [];

    $allKeys = array_unique(array_merge(array_keys($sched), array_keys($deadlines)));
    $deliveredStatuses = ['DELIVERED_TO_TEACHER', 'DOCENTE_REVIEW_DELIVERABLE', 'GRADED', 'REVIEWED', 'ACCEPTED', 'APPROVED', 'PUBLISHED'];

    foreach ($allKeys as $docKey) {
        $dlRaw = (is_array($sched[$docKey] ?? null) && !empty($sched[$docKey]['deadline']))
            ? $sched[$docKey]['deadline']
            : ($deadlines[$docKey] ?? '');
        $dlMs = parsePeerEvalDeadlineEndMsServer($dlRaw);
        if ($dlMs === null || $dlMs > $nowMs) continue;

        $dObj = $delivs[$docKey] ?? null;
        if (!is_array($dObj)) {
            return true;
        }
        $dSt = strtoupper(trim((string)($dObj['status'] ?? '')));
        if (!in_array($dSt, $deliveredStatuses, true)) {
            return true;
        }
        $tsCandidates = [];
        foreach (['firstDeliveredAt', 'submittedAt', 'updatedAt'] as $tk) {
            if (array_key_exists($tk, $dObj)) {
                $parsedMs = parsePeerEvalTsMsServer($dObj[$tk]);
                if ($parsedMs !== null) {
                    $tsCandidates[] = $parsedMs;
                }
            }
        }
        if (!empty($tsCandidates) && min($tsCandidates) > $dlMs) {
            return true;
        }
    }
    return false;
}

function buildPeerEvaluationReportServer(\PDO $pdo, array $state, string $phase, bool $includeTest = false): array {
    ensurePeerEvaluationsTableServer($pdo);
    $ph = normalizePeerEvalPhaseServer($phase);
    if ($ph === 'OFF') {
        $ph = 'I';
    }

    $stmt = $pdo->prepare("
        SELECT company_id, rater_role, target_role, score, reason_code, is_mvp, created_at
        FROM peer_evaluations
        WHERE phase = :ph
    ");
    $stmt->execute([':ph' => $ph]);
    $allRows = $stmt->fetchAll(\PDO::FETCH_ASSOC);
    $stmt->closeCursor();

    $byCompany = [];
    foreach (is_array($allRows) ? $allRows : [] as $r) {
        $cid = (string)($r['company_id'] ?? '');
        if ($cid === '') continue;
        $byCompany[$cid][] = $r;
    }

    $nowMs = (int)round(microtime(true) * 1000);
    $companies = is_array($state['companies'] ?? null) ? $state['companies'] : [];
    $reportCompanies = [];

    foreach ($companies as $cid => $co) {
        if (!is_array($co)) continue;
        $cidStr = (string)$cid;
        $isTest = !empty($co['isTestCompany'])
            || strtoupper(trim((string)($co['classGroup'] ?? ''))) === 'TEST'
            || str_starts_with(strtoupper($cidStr), 'TEST-');
        if (!$includeTest && $isTest) continue;

        $expectedRoles = getExpectedPeerEvalRolesForCompanyServer($co, $cidStr);
        $coRows = $byCompany[$cidStr] ?? [];

        // Agrupar por emisor y por objetivo
        $byRater = [];
        $byTarget = [];
        $hasAuxInRows = false;
        foreach ($coRows as $r) {
            $rr = normalizePeerEvalRoleServer($r['rater_role'] ?? '');
            $tr = normalizePeerEvalRoleServer($r['target_role'] ?? '');
            if ($rr === '' || $tr === '') continue;
            if ($rr === 'AUXILIAR' || $tr === 'AUXILIAR') {
                $hasAuxInRows = true;
            }
            $rowItem = [
                'raterRole' => $rr,
                'targetRole' => $tr,
                'score' => (int)($r['score'] ?? 0),
                'reasonCode' => is_scalar($r['reason_code'] ?? null) && trim((string)$r['reason_code']) !== '' ? strtoupper(trim((string)$r['reason_code'])) : null,
                'isMvp' => !empty($r['is_mvp'])
            ];
            $byRater[$rr][$tr] = $rowItem;
            $byTarget[$tr][$rr] = $rowItem;
        }
        if ($hasAuxInRows && !in_array('AUXILIAR', $expectedRoles, true)) {
            $expectedRoles[] = 'AUXILIAR';
        }

        $submittedRaters = [];
        foreach ($expectedRoles as $er) {
            if (isset($byRater[$er])) $submittedRaters[] = $er;
        }
        foreach (array_keys($byRater) as $extraRr) {
            if (!in_array($extraRr, $submittedRaters, true)) {
                $submittedRaters[] = $extraRr;
            }
        }
        $submittedCount = count($submittedRaters);

        // Detector TRIZ #2 (Emisor Atípico):
        // Media emitida a compañeros (score > 0) <= 1.25 con >= 3 compañeros evaluados,
        // mientras el resto del equipo (con >= 3 emisores en la startup) promedia >= 2.25.
        // Sus notas a compañeros se ponderan al 50 % (0.5x) en la media robusta.
        $outlierRatersMap = [];
        $outlierRatersList = [];
        if ($submittedCount >= 3) {
            foreach ($byRater as $rr => $targets) {
                $givenPeerScores = [];
                foreach ($targets as $tr => $item) {
                    if ($tr !== $rr && $item['score'] > 0) {
                        $givenPeerScores[] = $item['score'];
                    }
                }
                if (count($givenPeerScores) < 3) continue;
                $givenMean = array_sum($givenPeerScores) / count($givenPeerScores);
                if ($givenMean > 1.25) continue;

                // Media de las valoraciones a compañeros emitidas por el RESTO de emisores
                $otherPeerScores = [];
                foreach ($byRater as $otherRr => $otherTargets) {
                    if ($otherRr === $rr) continue;
                    foreach ($otherTargets as $oTr => $oItem) {
                        if ($oTr !== $otherRr && $oItem['score'] > 0) {
                            $otherPeerScores[] = $oItem['score'];
                        }
                    }
                }
                if (count($otherPeerScores) === 0) continue;
                $teamMean = array_sum($otherPeerScores) / count($otherPeerScores);
                if ($teamMean >= 2.25) {
                    $outlierRatersMap[$rr] = true;
                    $outlierRatersList[] = [
                        'raterRole' => $rr,
                        'givenMean' => round($givenMean, 2),
                        'teamMean' => round($teamMean, 2)
                    ];
                }
            }
        }

        $roleStats = [];
        $redAlertRoles = [];
        $selfGapAlerts = [];
        $allPeerScoresNonVacant = [];
        $allGreenZero = true;

        foreach ($expectedRoles as $role) {
            $incoming = $byTarget[$role] ?? [];
            $selfScore = null;
            $weightedSum = 0.0;
            $weightSum = 0.0;
            $peerCount = 0;
            $normalPeerCount = 0;
            $vacantCount = 0;
            $mvpVotes = 0;
            $distinctRedPeersNormal = [];
            $distinctRedPeersAll = [];
            $reasonCountsNormal = [];
            $reasonCountsAll = [];

            foreach ($incoming as $rr => $item) {
                $sc = (int)$item['score'];
                if ($rr === $role) {
                    if ($sc > 0) {
                        $selfScore = $sc;
                        if ($sc !== 3) $allGreenZero = false;
                    }
                    continue;
                }
                if (!empty($item['isMvp'])) {
                    $mvpVotes++;
                }
                if ($sc === 0) {
                    $vacantCount++;
                    continue;
                }
                $allPeerScoresNonVacant[] = $sc;
                if ($sc !== 3) $allGreenZero = false;

                $isOutlier = !empty($outlierRatersMap[$rr]);
                $w = $isOutlier ? 0.5 : 1.0;
                $weightedSum += ($sc * $w);
                $weightSum += $w;
                $peerCount++;
                if (!$isOutlier) {
                    $normalPeerCount++;
                }

                if ($sc === 1) {
                    $distinctRedPeersAll[$rr] = true;
                    if (!$isOutlier) {
                        $distinctRedPeersNormal[$rr] = true;
                    }
                }
                if (!empty($item['reasonCode']) && isset(PEER_EVAL_REASONS[$item['reasonCode']])) {
                    $rcKey = $item['reasonCode'];
                    $reasonCountsAll[$rcKey] = ($reasonCountsAll[$rcKey] ?? 0) + 1;
                    if (!$isOutlier) {
                        $reasonCountsNormal[$rcKey] = ($reasonCountsNormal[$rcKey] ?? 0) + 1;
                    }
                }
            }

            $robustPeerMean = ($weightSum > 0.0) ? round($weightedSum / $weightSum, 2) : null;
            $hasNormalPeers = ($normalPeerCount > 0);
            $redPeerCount = $hasNormalPeers ? count($distinctRedPeersNormal) : count($distinctRedPeersAll);

            $effectiveReasons = !empty($reasonCountsNormal) ? $reasonCountsNormal : ($hasNormalPeers ? [] : $reasonCountsAll);
            $topReason = null;
            if (!empty($effectiveReasons)) {
                arsort($effectiveReasons);
                $topReason = (string)array_key_first($effectiveReasons);
            }

            $selfGap = ($selfScore !== null && $robustPeerMean !== null) ? round($selfScore - $robustPeerMean, 2) : null;
            $gapType = null;
            if ($selfScore === 3 && $robustPeerMean !== null && $robustPeerMean <= 1.5) {
                $gapType = 'HIGH_GAP';
                $selfGapAlerts[] = [
                    'role' => $role,
                    'type' => 'HIGH_GAP',
                    'selfScore' => $selfScore,
                    'robustPeerMean' => $robustPeerMean
                ];
            } elseif ($selfScore === 1 && $robustPeerMean !== null && $robustPeerMean >= 2.5) {
                $gapType = 'MODEST';
                $selfGapAlerts[] = [
                    'role' => $role,
                    'type' => 'MODEST',
                    'selfScore' => $selfScore,
                    'robustPeerMean' => $robustPeerMean
                ];
            }

            if ($redPeerCount >= 2) {
                $redAlertRoles[] = $role;
            }

            $roleStats[$role] = [
                'robustPeerMean' => $robustPeerMean,
                'peerAvg' => $robustPeerMean,
                'peerCount' => $peerCount,
                'selfScore' => $selfScore,
                'selfGap' => $selfGap,
                'gapType' => $gapType,
                'redPeerCount' => $redPeerCount,
                'vacantCount' => $vacantCount,
                'mvpVotes' => $mvpVotes,
                'topReason' => $topReason,
                'submitted' => isset($byRater[$role])
            ];
        }

        // Detector TRIZ #3 (Pacto de Silencio):
        // >= 3 emisores y 100 % verde en todas las puntuaciones emitidas,
        // cruzado con señal externa objetiva (HR pendiente, entrega vencida/retrasada o socio sin accesos con nota 3).
        $silencePact = false;
        $silencePactReasons = [];
        if ($submittedCount >= 3 && $allGreenZero && count($allPeerScoresNonVacant) >= 3) {
            if (hasPendingHrForCompanyServer($co)) {
                $silencePactReasons[] = 'HR_PENDIENTE';
            }
            if (hasLateOrOverdueDeliverableServer($co, $state, $nowMs)) {
                $silencePactReasons[] = 'ENTREGAS_RETRASADAS';
            }
            $loginRoles = is_array($co['loginStats']['roles'] ?? null) ? $co['loginStats']['roles'] : [];
            if (!empty($loginRoles)) {
                foreach ($expectedRoles as $chkRole) {
                    $lKey = ($chkRole === 'OPERACIONES_IA' && !isset($loginRoles['OPERACIONES_IA']) && isset($loginRoles['OPERACIONES']))
                        ? 'OPERACIONES'
                        : $chkRole;
                    $cnt = (int)($loginRoles[$lKey]['count'] ?? 0);
                    if ($cnt === 0 && ($roleStats[$chkRole]['robustPeerMean'] ?? 0) >= 3.0) {
                        $silencePactReasons[] = 'SIN_ACCESO_CON_VERDE';
                        break;
                    }
                }
            }
            if (!empty($silencePactReasons)) {
                $silencePact = true;
            }
        }

        $reportCompanies[$cidStr] = [
            'companyId' => $cidStr,
            'name' => (string)($co['name'] ?? $cidStr),
            'classGroup' => (string)($co['classGroup'] ?? 'A'),
            'expectedRoles' => $expectedRoles,
            'expectedCount' => count($expectedRoles),
            'submittedCount' => $submittedCount,
            'submittedRaters' => $submittedRaters,
            'roles' => $roleStats,
            'redAlertRoles' => $redAlertRoles,
            'selfGapAlerts' => $selfGapAlerts,
            'outlierRaters' => $outlierRatersList,
            'silencePact' => $silencePact,
            'silencePactReasons' => $silencePactReasons
        ];
    }

    return [
        'ok' => true,
        'phase' => $ph,
        'activePhase' => normalizePeerEvalPhaseServer($state['config']['peerEvalPhase'] ?? 'OFF'),
        'generatedAt' => $nowMs,
        'totalCompanies' => count($reportCompanies),
        'companies' => empty($reportCompanies) ? new \stdClass() : $reportCompanies
    ];
}
