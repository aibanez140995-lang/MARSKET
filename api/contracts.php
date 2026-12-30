<?php
// api/contracts.php
// Motor de Evaluación y Auto-Liquidación de Contratos Comerciales (Modo 1) — MARS-KET OS

declare(strict_types=1);

/**
 * Devuelve el timestamp en milisegundos (zona Europe/Madrid) de la fecha límite oficial de un entregable o hito.
 */
function getContractDeliverableDeadlineMsServer(string $delivKey, array $config): int {
    $defaults = [
        'budgetInitial' => '2026-11-20T23:59',
        'preliminaryReport' => '2026-12-15T23:59',
        'brandIdentity_dec' => '2026-12-15T23:59',
        'budgetPostProto' => '2027-02-15T23:59',
        'balanceSheet' => '2027-03-31T23:59',
        'businessModelCanvas' => '2027-04-23T23:59',
        'phase3Close' => '2027-03-31T23:59'
    ];
    $sched = (isset($config['deliverableSchedule'][$delivKey]) && is_array($config['deliverableSchedule'][$delivKey]))
        ? $config['deliverableSchedule'][$delivKey]
        : [];
    $deadlinesMap = (isset($config['deadlines']) && is_array($config['deadlines'])) ? $config['deadlines'] : [];
    $phase3CloseCfg = '';
    if ($delivKey === 'phase3Close') {
        $p3Sched = (isset($config['phaseSchedule']['III']) && is_array($config['phaseSchedule']['III']))
            ? $config['phaseSchedule']['III']
            : [];
        $p3Legacy = (isset($config['phaseDeadlines']['III']) && is_array($config['phaseDeadlines']['III']))
            ? $config['phaseDeadlines']['III']
            : [];
        $phase3CloseCfg = trim((string)($p3Sched['end'] ?? $p3Sched['closeDate'] ?? $p3Sched['deadline'] ?? $p3Legacy['closeDate'] ?? $p3Legacy['deadline'] ?? ''));
    }
    $candidates = [
        $sched['deadline'] ?? '',
        $sched['dueDate'] ?? '',
        $sched['date'] ?? '',
        $deadlinesMap[$delivKey] ?? '',
        $phase3CloseCfg,
        $defaults[$delivKey] ?? ''
    ];
    $rawDate = '';
    foreach ($candidates as $cand) {
        $s = trim((string)$cand);
        if ($s !== '') {
            $rawDate = $s;
            break;
        }
    }
    if ($rawDate === '') return 0;
    try {
        $tz = new \DateTimeZone('Europe/Madrid');
        if (preg_match('/^\d{4}-\d{2}-\d{2}$/', $rawDate)) {
            $rawDate .= 'T23:59:59';
        } elseif (preg_match('/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/', $rawDate)) {
            $rawDate .= ':59';
        }
        $dt = new \DateTimeImmutable($rawDate, $tz);
        return ((int)$dt->getTimestamp()) * 1000 + 999;
    } catch (\Throwable $e) {
        return 0;
    }
}

/**
 * Comprueba si un entregable ha sido entregado oficialmente (no borrador ni devuelto) y devuelve su marca temporal de entrega en ms.
 */
function getContractDeliverableSubmissionInfoServer($deliv): array {
    if (is_string($deliv)) {
        $url = trim($deliv);
        return [
            'delivered' => $url !== '' && isValidDriveUrlServer($url),
            'tsMs' => 0,
            'deliveredDateLabel' => '',
            'needsSubsanacion' => false,
            'returnCount' => 0,
            'resubmitted' => false,
            'status' => $url !== '' ? 'DELIVERED_TO_TEACHER' : ''
        ];
    }
    if (!is_array($deliv)) {
        return [
            'delivered' => false,
            'tsMs' => 0,
            'deliveredDateLabel' => '',
            'needsSubsanacion' => false,
            'returnCount' => 0,
            'resubmitted' => false,
            'status' => ''
        ];
    }
    $url = trim((string)($deliv['driveUrl'] ?? $deliv['url'] ?? ''));
    $status = strtoupper(trim((string)($deliv['status'] ?? '')));
    $deliveredStatuses = ['DELIVERED_TO_TEACHER', 'EVALUATED', 'GRADED', 'APPROVED'];
    $isDelivered = ($url !== '' && isValidDriveUrlServer($url)) && ($status === '' || in_array($status, $deliveredStatuses, true));
    $needsSubsanacion = in_array($status, ['CEO_REVISION', 'RETURNED_BY_TEACHER'], true)
        || (!empty($deliv['returnByTeacher']) && !$isDelivered);
    $tsRaw = '';
    foreach (['firstDeliveredAt', 'deliveredAt', 'updatedAt'] as $tsField) {
        if (!empty($deliv[$tsField]) && trim((string)$deliv[$tsField]) !== '') {
            $tsRaw = $deliv[$tsField];
            break;
        }
    }
    $tsMs = parseMsTimestamp($tsRaw);
    $deliveredDateLabel = ($tsMs > 0 && function_exists('formatMadridShortDateServer'))
        ? formatMadridShortDateServer($tsMs)
        : '';
    return [
        'delivered' => $isDelivered,
        'tsMs' => $tsMs,
        'deliveredDateLabel' => $deliveredDateLabel,
        'needsSubsanacion' => $needsSubsanacion,
        'returnCount' => (int)($deliv['returnCount'] ?? 0),
        'resubmitted' => !empty($deliv['resubmittedAfterTeacherReturn']) || !empty($deliv['wasTeacherReturned']),
        'status' => $status
    ];
}

/**
 * Evalúa el estado de cumplimiento de un contrato suscrito por la empresa en una fase dada.
 * Devuelve: ['mode' => 'AUTO'|'PARTIAL'|'MANUAL'|'NONE', 'met' => bool|null, 'progressText' => string, 'reasonNote' => string]
 */
function evaluateCompanyContractServer(array $co, string $cid, string $phase, array $fullState, array $config): array {
    $cRecord = (isset($co['contracts'][$phase]) && is_array($co['contracts'][$phase])) ? $co['contracts'][$phase] : null;
    if (!$cRecord || empty($cRecord['contractId'])) {
        return ['mode' => 'NONE', 'met' => false, 'progressText' => '', 'reasonNote' => ''];
    }

    $contractId = strtoupper(trim((string)$cRecord['contractId']));
    $grades = is_array($co['grades'] ?? null) ? $co['grades'] : [];
    $deliverables = is_array($co['deliverables'] ?? null) ? $co['deliverables'] : [];

    switch ($contractId) {
        case 'F1-C02': {
            $tier = strtoupper(trim((string)($co['sponsorData']['tier'] ?? $co['sponsorAwarded'] ?? '')));
            $met = in_array($tier, ['ORO', 'PLATA'], true);
            return [
                'mode' => 'AUTO',
                'met' => $met,
                'progressText' => $met ? "Patrocinio {$tier} asignado ✓" : ($tier !== '' ? "Nivel actual: {$tier} (requiere ORO o PLATA)" : 'Pendiente de patrocinio ORO o PLATA'),
                'reasonNote' => "Auto-validado: Patrocinio nivel {$tier} obtenido en micro-pitch."
            ];
        }

        case 'F1-C03': {
            $sub = getContractDeliverableSubmissionInfoServer($deliverables['brandIdentity_dec'] ?? null);
            $deadlineMs = getContractDeliverableDeadlineMsServer('brandIdentity_dec', $config);
            $earlyCutoffMs = $deadlineMs > 0
                ? (function_exists('subtractEffectiveHoursMsServer') ? subtractEffectiveHoursMsServer($deadlineMs, 48.0) : ($deadlineMs - (48 * 3600 * 1000)))
                : 0;
            $met = ($sub['delivered'] && $sub['tsMs'] > 0 && $earlyCutoffMs > 0 && $sub['tsMs'] <= $earlyCutoffMs);
            $dateSuffix = $sub['deliveredDateLabel'] !== '' ? " ({$sub['deliveredDateLabel']})" : '';
            $txt = 'Pendiente entrega Identidad Dic (≥ 48 h antes)';
            if ($sub['needsSubsanacion']) {
                $txt = "Subsanación solicitada · corregir{$dateSuffix}";
            } elseif ($met) {
                $txt = "Entregado ≥ 48 h antes del cierre{$dateSuffix} ✓";
            } elseif ($sub['delivered'] && $sub['tsMs'] > 0 && $earlyCutoffMs > 0) {
                $txt = "Entregado fuera de margen 48 h{$dateSuffix}";
            }
            return [
                'mode' => 'AUTO',
                'met' => $met,
                'needsSubsanacion' => $sub['needsSubsanacion'],
                'deliveredDateLabel' => $sub['deliveredDateLabel'],
                'progressText' => $txt,
                'reasonNote' => 'Auto-validado: Identidad Corporativa inicial registrada al menos 48 horas antes del límite oficial.'
            ];
        }

        case 'F1-C04': {
            $prompts = is_array($co['aiPrompts'] ?? null) ? $co['aiPrompts'] : [];
            $uniqueUrls = [];
            foreach ($prompts as $p) {
                if (!is_array($p)) continue;
                $stP = strtoupper(trim((string)($p['status'] ?? '')));
                if ($stP !== 'APROBADO') continue;
                $url = trim((string)($p['bitacoraUrl'] ?? ''));
                if ($url === '' || !isValidDriveUrlServer($url)) continue;
                $norm = normalizeDriveUrlServer($url);
                if ($norm !== '') $uniqueUrls[$norm] = true;
            }
            $cnt = count($uniqueUrls);
            $met = $cnt >= 4;
            return [
                'mode' => 'AUTO',
                'met' => $met,
                'progressText' => "{$cnt}/4 registros IA aprobados",
                'reasonNote' => "Auto-validado: {$cnt} consultas a IA válidas y aprobadas en Bitácora."
            ];
        }

        case 'F2-C01': {
            $flights = is_array($co['flightTests'] ?? null) ? $co['flightTests'] : [];
            $bestMm = 0.0;
            $met = false;
            foreach ($flights as $ft) {
                if (!is_array($ft) || empty($ft['verified'])) continue;
                $fPh = strtoupper(trim((string)($ft['phase'] ?? 'II')));
                if ($fPh !== 'II') continue;
                $vid = trim((string)($ft['videoUrl'] ?? ''));
                if ($vid === '' || !isValidDriveUrlServer($vid)) continue;
                $hVer = (float)($ft['heightVerifiedMm'] ?? $ft['heightMm'] ?? 0);
                if ($hVer > $bestMm) $bestMm = $hVer;
                if ($hVer >= 8000.0) $met = true;
            }
            $bestM = number_format($bestMm / 1000.0, 2, ',', '');
            return [
                'mode' => 'AUTO',
                'met' => $met,
                'progressText' => $met ? "Apogeo verificado {$bestM} m (≥ 8,00 m ✓)" : "Mejor vuelo verificado F2: {$bestM} m / 8,00 m",
                'reasonNote' => "Auto-validado: Lanzamiento verificado en Fase II con apogeo de {$bestM} m y vídeo Drive."
            ];
        }

        case 'F2-C02': {
            $flights = is_array($co['flightTests'] ?? null) ? $co['flightTests'] : [];
            $cnt = 0;
            foreach ($flights as $ft) {
                if (!is_array($ft) || empty($ft['verified'])) continue;
                $fPh = strtoupper(trim((string)($ft['phase'] ?? 'II')));
                if ($fPh !== 'II') continue;
                $h1 = (float)($ft['trigH1Mm'] ?? 0);
                $h2 = (float)($ft['trigH2Mm'] ?? 0);
                if ($h1 > 0 && $h2 > 0) $cnt++;
            }
            $met = $cnt >= 3;
            return [
                'mode' => 'AUTO',
                'met' => $met,
                'progressText' => "{$cnt}/3 vuelos F2 con 2 estaciones",
                'reasonNote' => "Auto-validado: {$cnt} lanzamientos verificados en Fase II con triangulación desde dos estaciones."
            ];
        }

        case 'F2-C03': {
            $flights = is_array($co['flightTests'] ?? null) ? $co['flightTests'] : [];
            $uniqueVideos = [];
            foreach ($flights as $ft) {
                if (!is_array($ft) || empty($ft['verified'])) continue;
                $fPh = strtoupper(trim((string)($ft['phase'] ?? 'II')));
                if ($fPh !== 'II') continue;
                $vid = trim((string)($ft['videoUrl'] ?? ''));
                if ($vid === '' || !isValidDriveUrlServer($vid)) continue;
                $norm = normalizeDriveUrlServer($vid);
                if ($norm !== '') $uniqueVideos[$norm] = true;
            }
            $cnt = count($uniqueVideos);
            $met = $cnt >= 2;
            return [
                'mode' => 'AUTO',
                'met' => $met,
                'progressText' => "{$cnt}/2 vuelos F2 con vídeo único",
                'reasonNote' => "Auto-validado: {$cnt} vuelos verificados en Fase II con grabación en Google Drive."
            ];
        }

        case 'F2-C04': {
            $sub = getContractDeliverableSubmissionInfoServer($deliverables['budgetPostProto'] ?? null);
            $deadlineMs = getContractDeliverableDeadlineMsServer('budgetPostProto', $config);
            $onTime = ($sub['delivered'] && $sub['tsMs'] > 0 && ($deadlineMs <= 0 || $sub['tsMs'] <= $deadlineMs));
            $rawScore = $grades['ECO']['scores']['c4'] ?? null;
            $hasScore = is_numeric($rawScore);
            $score = $hasScore ? (float)$rawScore : 0.0;
            $met = $onTime && $hasScore && $score >= 5.0;
            $dateSuffix = $sub['deliveredDateLabel'] !== '' ? " ({$sub['deliveredDateLabel']})" : '';
            $lateLabel = '';
            if ($sub['delivered'] && !$onTime && $deadlineMs > 0 && $sub['tsMs'] > $deadlineMs && function_exists('computeEffectiveDelayMsServer')) {
                $effDelay = computeEffectiveDelayMsServer($deadlineMs, $sub['tsMs']);
                $lateLabel = ' +' . formatEffectiveDelayLabelServer($effDelay);
            }
            $parts = [];
            if ($sub['needsSubsanacion']) {
                $parts[] = "Subsanación solicitada{$dateSuffix}";
            } else {
                $parts[] = $onTime ? "Entrega en plazo{$dateSuffix} ✓" : ($sub['delivered'] ? "Fuera de plazo{$lateLabel}{$dateSuffix} ✗" : 'Sin entregar');
            }
            $parts[] = $hasScore ? ('ECO ' . number_format($score, 2, ',', '') . '/10') : 'Sin nota ECO';
            return [
                'mode' => 'AUTO',
                'met' => $met,
                'needsSubsanacion' => $sub['needsSubsanacion'],
                'deliveredDateLabel' => $sub['deliveredDateLabel'],
                'progressText' => implode(' · ', $parts),
                'reasonNote' => 'Auto-validado: Libro de registro de ingresos y gastos FII entregado en plazo y aprobado en Economía (' . number_format($score, 2, ',', '') . '/10).'
            ];
        }

        case 'F3-C01': {
            $sub = getContractDeliverableSubmissionInfoServer($deliverables['hoja_taller_fyq'] ?? null);
            $rawScore = $grades['FYQ']['scores']['c_ws'] ?? null;
            $hasScore = is_numeric($rawScore);
            $score = $hasScore ? (float)$rawScore : 0.0;
            $zeroReturns = ($sub['returnCount'] === 0 && !$sub['resubmitted'] && $sub['status'] !== 'CEO_REVISION');
            $met = $hasScore && $score >= 8.0 && $zeroReturns;
            $txt = ($hasScore ? ('FYQ ' . number_format($score, 2, ',', '') . '/10') : 'Sin nota Taller FYQ')
                . ($zeroReturns ? ' · 0 devoluciones ✓' : ' · Tuvo devolución ✗');
            return [
                'mode' => 'AUTO',
                'met' => $met,
                'progressText' => $txt,
                'reasonNote' => 'Auto-validado: Hoja de Taller calificada con ' . number_format($score, 2, ',', '') . '/10 en FyQ y sin devoluciones.'
            ];
        }

        case 'F3-C03': {
            $b2bContracts = is_array($fullState['b2bContracts'] ?? null) ? $fullState['b2bContracts'] : [];
            $b2bSum = 0.0;
            foreach ($b2bContracts as $bc) {
                if (!is_array($bc)) continue;
                if ((string)($bc['sellerCoId'] ?? '') !== $cid) continue;
                $stB = strtoupper(trim((string)($bc['status'] ?? '')));
                if (!in_array($stB, ['APROBADO', 'COMPLETADO'], true)) continue;
                $b2bSum += max(0.0, (float)($bc['price'] ?? 0));
            }
            $ledgerSum = 0.0;
            foreach (($co['ledger'] ?? []) as $tx) {
                if (!is_array($tx)) continue;
                if (strtoupper(trim((string)($tx['dept'] ?? ''))) !== 'ADUANA_B2B') continue;
                $d = (float)($tx['delta'] ?? 0);
                $concept = (string)($tx['concept'] ?? '');
                if ($d > 0 && strpos($concept, '[VENTA B2B') === 0) {
                    $ledgerSum += $d;
                }
            }
            $salesTotal = round(max($b2bSum, $ledgerSum), 2);
            $met = $salesTotal >= 90.0;
            return [
                'mode' => 'AUTO',
                'met' => $met,
                'progressText' => 'Ventas B2B: ' . number_format($salesTotal, 2, ',', '') . ' / 90,00 €v',
                'reasonNote' => 'Auto-validado: Ingresos de ' . number_format($salesTotal, 2, ',', '') . ' €v en ventas B2B aprobadas en Aduana.'
            ];
        }

        case 'F3-C05': {
            $camps = is_array($co['marketingCampaigns'] ?? null) ? $co['marketingCampaigns'] : [];
            $f3CloseMs = getContractDeliverableDeadlineMsServer('phase3Close', $config);
            $reqMap = ['MK-TRA' => 3, 'MK-HYB' => 4];
            $bestDone = 0;
            $bestReq = 3;
            $met = false;
            foreach ($camps as $mc) {
                if (!is_array($mc)) continue;
                $pkg = strtoupper(trim((string)($mc['packageId'] ?? '')));
                if (!isset($reqMap[$pkg])) continue;
                $stM = strtoupper(trim((string)($mc['status'] ?? '')));
                if (in_array($stM, ['PENDIENTE_FINANZAS', 'RECHAZADO_FINANZAS', 'RECHAZADA', 'DENEGADO'], true)) continue;
                $req = $reqMap[$pkg];
                $doneInTime = 0;
                foreach (($mc['executedActions'] ?? []) as $act) {
                    if (!is_array($act)) continue;
                    if (strtoupper(trim((string)($act['status'] ?? ''))) !== 'APROBADO_DOCENTE') continue;
                    $actTs = parseMsTimestamp($act['approvedByCoordAt'] ?? $act['gradedAt'] ?? $act['updatedAt'] ?? 0);
                    if ($f3CloseMs <= 0 || $actTs <= 0 || $actTs <= $f3CloseMs) {
                        $doneInTime++;
                    }
                }
                if ($doneInTime >= $req) {
                    $met = true;
                    $bestDone = $doneInTime;
                    $bestReq = $req;
                    break;
                }
                if ($doneInTime > $bestDone) {
                    $bestDone = $doneInTime;
                    $bestReq = $req;
                }
            }
            return [
                'mode' => 'AUTO',
                'met' => $met,
                'progressText' => $met ? "Pack válido {$bestDone}/{$bestReq} acciones ✓" : "MK-TRA/MK-HYB: {$bestDone}/{$bestReq} acciones aprobadas",
                'reasonNote' => "Auto-validado: Campaña de Marketing ejecutada al 100% ({$bestDone}/{$bestReq} acciones aprobadas en plazo)."
            ];
        }

        case 'F4-C01': {
            $raw = $grades['FYQ']['scores']['c2'] ?? null;
            $has = is_numeric($raw);
            $val = $has ? (float)$raw : 0.0;
            $met = $has && $val > 8.5;
            return [
                'mode' => 'AUTO',
                'met' => $met,
                'progressText' => $has ? ('Informe Final FYQ: ' . number_format($val, 2, ',', '') . ' (> 8,5)') : 'Pendiente nota Informe Final FYQ',
                'reasonNote' => 'Auto-validado: Nota de ' . number_format($val, 2, ',', '') . '/10 en Informe Técnico Final de FyQ (> 8,5).'
            ];
        }

        case 'F4-C02': {
            $raw = $grades['ECO']['scores']['c5'] ?? null;
            $has = is_numeric($raw);
            $val = $has ? (float)$raw : 0.0;
            $met = $has && $val > 8.5;
            return [
                'mode' => 'AUTO',
                'met' => $met,
                'progressText' => $has ? ('Análisis y reflexión económica: ' . number_format($val, 2, ',', '') . ' (> 8,5)') : 'Pendiente nota Análisis y reflexión económica',
                'reasonNote' => 'Auto-validado: Nota de ' . number_format($val, 2, ',', '') . '/10 en Análisis y reflexión económica (> 8,5).'
            ];
        }

        case 'F4-C03': {
            $raw = $grades['LEN']['scores']['c2'] ?? null;
            $has = is_numeric($raw);
            $val = $has ? (float)$raw : 0.0;
            $met = $has && $val >= 8.5;
            return [
                'mode' => 'AUTO',
                'met' => $met,
                'progressText' => $has ? ('Dossier LEN: ' . number_format($val, 2, ',', '') . ' (≥ 8,5)') : 'Pendiente nota Dossier LEN',
                'reasonNote' => 'Auto-validado: Nota de ' . number_format($val, 2, ',', '') . '/10 en Dossier de Inversores (LEN ≥ 8,5).'
            ];
        }

        case 'F4-C04': {
            $sub = getContractDeliverableSubmissionInfoServer($deliverables['businessModelCanvas'] ?? null);
            $deadlineMs = getContractDeliverableDeadlineMsServer('businessModelCanvas', $config);
            $onTime = ($sub['delivered'] && $sub['tsMs'] > 0 && ($deadlineMs <= 0 || $sub['tsMs'] <= $deadlineMs));
            $raw = $grades['LYE']['scores']['c4'] ?? null;
            $has = is_numeric($raw);
            $val = $has ? (float)$raw : 0.0;
            $met = $onTime && $has && $val >= 8.5;
            $dateSuffix = $sub['deliveredDateLabel'] !== '' ? " ({$sub['deliveredDateLabel']})" : '';
            $lateLabel = '';
            if ($sub['delivered'] && !$onTime && $deadlineMs > 0 && $sub['tsMs'] > $deadlineMs && function_exists('computeEffectiveDelayMsServer')) {
                $effDelay = computeEffectiveDelayMsServer($deadlineMs, $sub['tsMs']);
                $lateLabel = ' +' . formatEffectiveDelayLabelServer($effDelay);
            }
            $p1 = $sub['needsSubsanacion']
                ? "Subsanación solicitada{$dateSuffix}"
                : ($onTime ? "Canvas en plazo{$dateSuffix} ✓" : ($sub['delivered'] ? "Canvas fuera de plazo{$lateLabel}{$dateSuffix} ✗" : 'Sin entrega en plazo'));
            return [
                'mode' => 'AUTO',
                'met' => $met,
                'needsSubsanacion' => $sub['needsSubsanacion'],
                'deliveredDateLabel' => $sub['deliveredDateLabel'],
                'progressText' => $p1 . ' · ' . ($has ? ('LYE ' . number_format($val, 2, ',', '') . ' (≥ 8,5)') : 'Sin nota LYE'),
                'reasonNote' => 'Auto-validado: Business Model Canvas entregado en plazo y calificado con ' . number_format($val, 2, ',', '') . '/10 en LYE.'
            ];
        }

        case 'F4-C05': {
            $camps = is_array($co['marketingCampaigns'] ?? null) ? $co['marketingCampaigns'] : [];
            $reqMap = ['MK-SAT' => 3, 'MK-TRA' => 3, 'MK-HYB' => 4, 'MK-SUP' => 6];
            $hasCompleteCampaign = false;
            $scores = [];
            foreach ($camps as $mc) {
                if (!is_array($mc)) continue;
                $stM = strtoupper(trim((string)($mc['status'] ?? '')));
                if (in_array($stM, ['PENDIENTE_FINANZAS', 'RECHAZADO_FINANZAS', 'RECHAZADA', 'DENEGADO'], true)) continue;
                $pkg = strtoupper(trim((string)($mc['packageId'] ?? '')));
                $req = $reqMap[$pkg] ?? 3;
                $approvedCount = 0;
                foreach (($mc['executedActions'] ?? []) as $act) {
                    if (!is_array($act)) continue;
                    if (strtoupper(trim((string)($act['status'] ?? ''))) === 'APROBADO_DOCENTE') {
                        $approvedCount++;
                        if (isset($act['teacherScore']) && $act['teacherScore'] !== '' && is_numeric($act['teacherScore'])) {
                            $scores[] = (float)$act['teacherScore'];
                        }
                    }
                }
                if ($approvedCount >= $req) $hasCompleteCampaign = true;
            }
            $avg = count($scores) > 0 ? (array_sum($scores) / count($scores)) : 0.0;
            $met = $hasCompleteCampaign && count($scores) > 0 && $avg > 8.5;
            return [
                'mode' => 'AUTO',
                'met' => $met,
                'progressText' => count($scores) > 0
                    ? ('Media MKT: ' . number_format($avg, 2, ',', '') . '/10 (> 8,5)' . ($hasCompleteCampaign ? '' : ' · Falta completar campaña'))
                    : 'Sin acciones MKT calificadas',
                'reasonNote' => 'Auto-validado: Campaña completada con media de ' . number_format($avg, 2, ',', '') . '/10 en acciones de Marketing (> 8,5).'
            ];
        }

        case 'F1-C01': {
            $bomCost = calculateBomCostServer($co);
            $okBom = $bomCost > 0 && $bomCost <= 280.0;
            $bomStr = $bomCost > 0 ? (number_format($bomCost, 2, ',', '') . ' €v ' . ($okBom ? '(≤ 280 €v ✓)' : '(> 280 €v ✗)')) : 'BOM vacío';
            return [
                'mode' => 'PARTIAL',
                'met' => null,
                'progressText' => "BOM actual: {$bomStr} · Revisión FyQ/ECO",
                'reasonNote' => ''
            ];
        }

        case 'F3-C02': {
            $bal = (float)($co['balance'] ?? 0);
            $okBal = $bal > 650.0;
            return [
                'mode' => 'PARTIAL',
                'met' => null,
                'progressText' => 'Tesorería: ' . number_format($bal, 2, ',', '') . ' €v ' . ($okBal ? '(> 650 €v ✓)' : '(≤ 650 €v ✗)') . ' · Revisión Fondo de Maniobra ECO',
                'reasonNote' => ''
            ];
        }

        default:
            return [
                'mode' => 'MANUAL',
                'met' => null,
                'progressText' => 'Revisión docente manual',
                'reasonNote' => ''
            ];
    }
}

/**
 * Liquida automáticamente (Modo 1) los contratos EN_CURSO cuyo evaluador automático devuelva met=true.
 * Nunca sobreescribe contratos ya dictaminados ni penaliza automáticamente.
 */
function autoSettleEligibleContractsServer(array &$co, string $cid, array $fullState, array $config, int $now, callable $calcBalance): array {
    if (empty($co['contracts']) || !is_array($co['contracts'])) return [];
    $catalog = getContractsCatalogServer();
    $settledNow = [];

    foreach (['I', 'II', 'III', 'IV'] as $phase) {
        if (!isset($co['contracts'][$phase]) || !is_array($co['contracts'][$phase])) continue;
        $cRecord = $co['contracts'][$phase];
        if (empty($cRecord['contractId'])) continue;
        $status = strtoupper(trim((string)($cRecord['status'] ?? 'EN_CURSO')));
        if ($status !== 'EN_CURSO' || !empty($cRecord['settledAt'])) continue;

        $eval = evaluateCompanyContractServer($co, $cid, $phase, $fullState, $config);
        if (($eval['mode'] ?? '') !== 'AUTO' || empty($eval['met'])) continue;

        $contractId = (string)$cRecord['contractId'];
        $offContract = $catalog[$contractId] ?? $cRecord;
        $rewardVal = round(max(0.0, (float)($offContract['reward'] ?? $cRecord['reward'] ?? 0)), 2);

        $txId = 'TX-AUTO-CTR-' . $phase . '-' . preg_replace('/[^A-Z0-9_-]/i', '', $contractId);
        $co['ledger'] = is_array($co['ledger'] ?? null) ? $co['ledger'] : [];
        $alreadyInLedger = false;
        foreach ($co['ledger'] as $lTx) {
            if (is_array($lTx) && ((string)($lTx['id'] ?? '') === $txId || (string)($lTx['tx_id'] ?? '') === $txId)) {
                $alreadyInLedger = true;
                break;
            }
        }
        if ($alreadyInLedger) continue;

        $companyName = (string)($offContract['company'] ?? $cRecord['company'] ?? '');
        $title = (string)($offContract['title'] ?? $cRecord['title'] ?? '');
        $concept = '[CONTRATO_COMERCIAL] Cumplimiento automático de misión: ' . $companyName . ' — ' . $title;

        array_unshift($co['ledger'], [
            'id' => $txId,
            'tx_id' => $txId,
            'date' => date('d/m/Y, H:i:s'),
            'concept' => $concept,
            'dept' => 'CONTRATO_COMERCIAL',
            'delta' => $rewardVal,
            'timestamp' => $now,
            'final' => 0
        ]);
        $newBalance = $calcBalance($co['ledger']);
        $co['ledger'][0]['final'] = $newBalance;
        $co['balance'] = $newBalance;

        $cRecord['status'] = 'CUMPLIDO';
        $cRecord['settledAt'] = $now;
        $cRecord['updatedAt'] = $now;
        $cRecord['settledDate'] = date('d/m/Y, H:i:s');
        $cRecord['settledBy'] = 'AUTO_ENGINE';
        $cRecord['autoSettled'] = true;
        $cRecord['settlementNote'] = (string)($eval['reasonNote'] ?? 'Auto-validado por cumplimiento de requisitos oficiales.');
        $cRecord['ledgerTxId'] = $txId;
        $co['contracts'][$phase] = $cRecord;

        $co['notifications'] = is_array($co['notifications'] ?? null) ? $co['notifications'] : [];
        $msg = '🤖 Contrato de Fase ' . $phase . ' (' . $companyName . ') CUMPLIDO automáticamente (+' . number_format($rewardVal, 2, '.', '') . ' €v en el Ledger).';
        foreach ([['role' => 'CEO', 'view' => 'contracts'], ['role' => 'FINANZAS', 'view' => 'finance']] as $idxN => $ntInfo) {
            array_unshift($co['notifications'], [
                'id' => 'N-' . $now . '-AC-' . $phase . '-' . $idxN . '-' . mt_rand(10, 99),
                'role' => $ntInfo['role'],
                'message' => $msg,
                'type' => 'success',
                'date' => date('H:i'),
                'timestamp' => $now,
                'updatedAt' => $now,
                'read' => false,
                'target' => ['view' => $ntInfo['view']]
            ]);
        }
        $co['notifications'] = array_slice($co['notifications'], 0, 150);

        $settledNow[] = [
            'companyId' => $cid,
            'phase' => $phase,
            'contractId' => $contractId,
            'company' => $companyName,
            'reward' => $rewardVal,
            'reasonNote' => $cRecord['settlementNote']
        ];
    }

    return $settledNow;
}

/**
 * Formatea un timestamp en milisegundos como fecha corta dd/mm/YYYY en zona Europe/Madrid.
 */
function formatMadridDateOnlyServer(int $ms): string {
    if ($ms <= 0) return '';
    try {
        $tz = new \DateTimeZone('Europe/Madrid');
        $dt = (new \DateTimeImmutable('@' . intdiv($ms, 1000)))->setTimezone($tz);
        return $dt->format('d/m/Y');
    } catch (\Throwable $e) {
        return '';
    }
}

/**
 * Devuelve el texto de requisitos del contrato sincronizado automáticamente con las fechas reales de entrega en config.
 */
function getContractRequirementsTextServer(string $contractId, string $fallbackText, array $config): string {
    $cid = strtoupper(trim($contractId));
    switch ($cid) {
        case 'F1-C03': {
            $dl = getContractDeliverableDeadlineMsServer('brandIdentity_dec', $config);
            $earlyMs = $dl > 0
                ? (function_exists('subtractEffectiveHoursMsServer') ? subtractEffectiveHoursMsServer($dl, 48.0) : ($dl - (48 * 3600 * 1000)))
                : 0;
            $dStr = formatMadridDateOnlyServer($earlyMs);
            if ($dStr === '') return $fallbackText;
            return "Registrar la Identidad Corporativa inicial completa (Logo, Misión, Visión, Valores) al menos 48 horas antes de la fecha límite oficial (antes del {$dStr}).";
        }
        case 'F1-C05': {
            $s1 = formatMadridDateOnlyServer(getContractDeliverableDeadlineMsServer('budgetInitial', $config));
            $s2 = formatMadridDateOnlyServer(getContractDeliverableDeadlineMsServer('preliminaryReport', $config));
            if ($s1 === '' || $s2 === '') return $fallbackText;
            return "Desviación inferior al 5% entre el presupuesto inicial del {$s1} y los costes reales computados en el prototipo del {$s2}.";
        }
        case 'F2-C04': {
            $dStr = formatMadridDateOnlyServer(getContractDeliverableDeadlineMsServer('budgetPostProto', $config));
            if ($dStr === '') return $fallbackText;
            return "Entregar a tiempo el Libro de registro de ingresos y gastos FII ({$dStr}) reflejando de forma exacta la inyección del patrocinio obtenido y compras sin descuadres.";
        }
        case 'F3-C02': {
            $dStr = formatMadridDateOnlyServer(getContractDeliverableDeadlineMsServer('balanceSheet', $config));
            if ($dStr === '') return $fallbackText;
            return "Presentar el Libro de registro de ingresos y gastos FIII al {$dStr} con Fondo de Maniobra positivo y tesorería disponible superior a 650 €v libres en caja.";
        }
        case 'F3-C05': {
            $dStr = formatMadridDateOnlyServer(getContractDeliverableDeadlineMsServer('phase3Close', $config));
            if ($dStr === '') return $fallbackText;
            return "Contratar el Pack 'Prensa Tradicional' (300 €v) o 'Despegue Híbrido' (375 €v) y justificar en un documento de Drive la ejecución del 100% de las acciones antes del {$dStr}.";
        }
        case 'F4-C04': {
            $dStr = formatMadridDateOnlyServer(getContractDeliverableDeadlineMsServer('businessModelCanvas', $config));
            if ($dStr === '') return $fallbackText;
            return "Presentar el Canvas de Modelo de Negocio el {$dStr} con métricas clave cuantitativas y calificación igual o superior a 8,5/10.";
        }
        default:
            return $fallbackText;
    }
}
