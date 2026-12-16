<?php
// api/gamification.php
// Motor de Gamificación, Liga IGE, Índice Brent, Verificación Científica y 45 Medallas de MARS-KET OS (v2.1.36)

declare(strict_types=1);

const IMPLEMENTED_FEATURES_SERVER = ['medals', 'cards', 'league', 'brent'];

const DELIVERABLE_TO_RUBRIC_MAP = [
    'preliminaryReport' => ['FYQ', 'c1'],
    'hoja_taller_fyq' => ['FYQ', 'c_ws'],
    'technicalReport' => ['FYQ', 'c2'],
    'flightDiary_f2' => ['FYQ', 'c4'],
    'flightDiary_f3' => ['FYQ', 'c5'],
    'budgetInitial' => ['ECO', 'c2'],
    'budgetPostProto' => ['ECO', 'c4'],
    'balanceSheet' => ['ECO', 'c3'],
    'incomeStatement' => ['ECO', 'c5'],
    'brandIdentity_dec' => ['LYE', 'c1'],
    'brandIdentity_apr' => ['LYE', 'c2'],
    'businessModelDoc' => ['LYE', 'c3'],
    'businessModelCanvas' => ['LYE', 'c4'],
    'decisionDiary_dec' => ['LYE', 'c5'],
    'decisionDiary_apr' => ['LYE', 'c6'],
    'investorDossier' => ['LEN', 'c2'],
    'lenPressRelease' => ['LEN', 'c3'],
    'lenAd' => ['LEN', 'c4'],
    'lenReportage' => ['LEN', 'c5'],
    'lenNews' => ['LEN', 'c6'],
    'goniometerEvidence' => ['MAT', 'c1'],
    'mathReportDist' => ['MAT', 'c2'],
    'mathReportTwoPoints' => ['MAT', 'c3'],
    'mathReportFinal' => ['MAT', 'c4']
];

function isBuiltinSandboxCid(string $cId): bool {
    return in_array($cId, ['sandbox_master', 'sandbox_student', 'sandbox_phase2', 'sandbox_phase3', 'sandbox_phase4'], true);
}

function isTestCompanyArr(array $co, string $cid = ''): bool {
    $cId = trim($cid !== '' ? $cid : (string)($co['id'] ?? ''));
    $cls = strtoupper(trim((string)($co['classGroup'] ?? '')));
    return !empty($co['isTestCompany']) || $cls === 'TEST' || isBuiltinSandboxCid($cId);
}

function normalizeFeatureFlagsServer($raw, ?array $defaults = null): array {
    $base = $defaults ?? ['medals' => 'off', 'cards' => 'off', 'league' => 'off', 'brent' => 'off'];
    $validModes = ['off', 'test', 'all'];
    $out = [];
    foreach ($base as $k => $defVal) {
        $v = is_array($raw) ? strtolower(trim((string)($raw[$k] ?? $defVal))) : $defVal;
        $out[(string)$k] = in_array($v, $validModes, true) ? $v : 'off';
    }
    if (is_array($raw)) {
        foreach ($raw as $rk => $rv) {
            $key = preg_replace('/[^a-zA-Z0-9_]/', '', (string)$rk);
            if ($key === '' || isset($out[$key])) continue;
            $val = strtolower(trim((string)$rv));
            if (in_array($val, $validModes, true)) {
                $out[$key] = $val;
            }
        }
    }
    return $out;
}

function isFeatureEnabledServer(string $featureKey, array $state, ?array $co = null, string $cid = ''): bool {
    if (!in_array($featureKey, IMPLEMENTED_FEATURES_SERVER, true)) {
        return false;
    }
    $flags = (isset($state['config']['featureFlags']) && is_array($state['config']['featureFlags']))
        ? $state['config']['featureFlags']
        : [];
    $mode = strtolower(trim((string)($flags[$featureKey] ?? 'off')));
    if ($mode === 'all') return true;
    if ($mode === 'test') {
        $cId = trim($cid !== '' ? $cid : (string)($co['id'] ?? ''));
        if ($co !== null) return isTestCompanyArr($co, $cId);
        return isBuiltinSandboxCid($cId);
    }
    return false;
}

function getAchievementCatalogServer(): array {
    static $catalog = null;
    if ($catalog !== null) return $catalog;
    $catalog = [
        'CEO_01' => ['name' => 'Puntualidad Suiza', 'desc' => 'Cerrar Fase II, III o IV con 0 sanciones AEE y sus entregables entregados en plazo.', 'dept' => 'CEO', 'roleBonusDept' => 'CEO', 'repeatable' => true, 'stealable' => false, 'requiresFeature' => null],
        'CEO_02' => ['name' => 'Desbloqueo Ejecutivo (HR)', 'desc' => 'Abrir un expediente de inactividad en Recursos Humanos que pase a resuelto en menos de 72 horas.', 'dept' => 'CEO', 'roleBonusDept' => 'CEO', 'repeatable' => false, 'stealable' => false, 'requiresFeature' => null],
        'CEO_03' => ['name' => 'Sello de Calidad', 'desc' => 'Lograr 3 entregables seguidos aprobados por el claustro (>= 5) sin haber pasado por estado devuelto.', 'dept' => 'CEO', 'roleBonusDept' => 'CEO', 'repeatable' => false, 'stealable' => false, 'requiresFeature' => null],
        'CEO_04' => ['name' => 'Toque de Campana (IPO)', 'desc' => 'Al entrar en Fase III, obtener una valoración bursátil inicial superior al valor base de salida.', 'dept' => 'CEO', 'roleBonusDept' => 'CEO', 'repeatable' => false, 'stealable' => false, 'requiresFeature' => 'stockMarket'],
        'TEC_01' => ['name' => 'Cero Peso Muerto', 'desc' => 'Registrar un lanzamiento validado con desviación estequiométrica <= ±10 % (NaHCO3, ml de ácido y % concentración).', 'dept' => 'TEC', 'roleBonusDept' => 'TEC', 'repeatable' => false, 'stealable' => false, 'requiresFeature' => null],
        'TEC_02' => ['name' => 'Cazador de Chollos B2B', 'desc' => 'Comprar material excedente en el Mercado Secundario a un precio inferior al del catálogo oficial.', 'dept' => 'TEC', 'roleBonusDept' => 'TEC', 'repeatable' => false, 'stealable' => false, 'requiresFeature' => null],
        'TEC_03' => ['name' => 'Laboratorio Secreto', 'desc' => 'Desbloquear y homologar un componente exclusivo de I+D aprobado por Coordinación.', 'dept' => 'TEC', 'roleBonusDept' => 'TEC', 'repeatable' => false, 'stealable' => false, 'requiresFeature' => null],
        'TEC_04' => ['name' => 'Plano Maestro', 'desc' => 'Aprobar el Informe Técnico Preliminar con nota >= 7,5 sin devoluciones y obtener la Licencia de Lanzamiento AESA aprobada.', 'dept' => 'TEC', 'roleBonusDept' => 'TEC', 'repeatable' => false, 'stealable' => false, 'requiresFeature' => null],
        'FIN_01' => ['name' => 'Tiburón del Brent y Ofertas', 'desc' => 'Aprobar una compra ahorrando respecto al máximo histórico del Brent (≥ 10 % en modo ±15 % o ≥ 15 % en modo completo).', 'dept' => 'FIN', 'roleBonusDept' => 'FIN', 'repeatable' => false, 'stealable' => false, 'requiresFeature' => 'brent'],
        'FIN_02' => ['name' => 'Dividendo Estelar', 'desc' => 'Repartir dividendos en €v al cierre de fase estando en el Top 3 de la Liga.', 'dept' => 'FIN', 'roleBonusDept' => 'FIN', 'repeatable' => true, 'stealable' => false, 'requiresFeature' => 'league'],
        'FIN_03' => ['name' => 'Cuentas Claras', 'desc' => 'Aprobar 2 entregables seguidos de Economía con nota >= 7,5 sin haber pasado por devolución ni subsanación.', 'dept' => 'FIN', 'roleBonusDept' => 'FIN', 'repeatable' => false, 'stealable' => false, 'requiresFeature' => null],
        'FIN_04' => ['name' => 'Reserva Estratégica', 'desc' => 'Alcanzar Fase III o superior con al menos 2 vuelos verificados y un colchón de liquidez >= 1.200 €v.', 'dept' => 'FIN', 'roleBonusDept' => 'FIN', 'repeatable' => false, 'stealable' => false, 'requiresFeature' => null],
        'OPS_01' => ['name' => 'Francotirador Trigonométrico', 'desc' => 'Lograr una desviación < 5 % entre las dos mediciones angulares (h1 y h2) con validación docente.', 'dept' => 'OPS', 'roleBonusDept' => 'OPS', 'repeatable' => false, 'stealable' => false, 'requiresFeature' => null],
        'OPS_02' => ['name' => 'Cadena de Montaje', 'desc' => 'Completar 5 órdenes seguidas aprobadas y ensambladas en taller sin cuellos de botella ni rechazos.', 'dept' => 'OPS', 'roleBonusDept' => 'OPS', 'repeatable' => false, 'stealable' => false, 'requiresFeature' => null],
        'OPS_03' => ['name' => '¿Eres humano o IA?', 'desc' => 'Registrar 7 usos válidos en la Bitácora IA por un mismo rol en una fase, o alcanzar 15 en todo el equipo.', 'dept' => 'OPS', 'roleBonusDept' => 'OPS', 'repeatable' => false, 'stealable' => false, 'requiresFeature' => null],
        'OPS_04' => ['name' => 'Diario de Hangar', 'desc' => 'Registrar al menos 3 entradas de montaje en la Hoja de Taller (DOC_10) y completar al menos 1 vuelo verificado.', 'dept' => 'OPS', 'roleBonusDept' => 'OPS', 'repeatable' => false, 'stealable' => false, 'requiresFeature' => null],
        'MKT_01' => ['name' => 'Ronda de Financiación', 'desc' => 'Captar y validar en la app un patrocinio oficial de nivel PLATA u ORO.', 'dept' => 'MKT', 'roleBonusDept' => 'MKT', 'repeatable' => false, 'stealable' => false, 'requiresFeature' => null],
        'MKT_02' => ['name' => 'Impacto Supernova', 'desc' => 'Adquirir una campaña publicitaria y publicar una de sus acciones en el periódico digital Órbita.', 'dept' => 'MKT', 'roleBonusDept' => 'MKT', 'repeatable' => false, 'stealable' => false, 'requiresFeature' => null],
        'MKT_03' => ['name' => 'Imán de Inversores', 'desc' => 'Situarse entre las 3 startups más votadas en la quiniela «Favorito del Público» durante el Roadshow Final.', 'dept' => 'MKT', 'roleBonusDept' => 'MKT', 'repeatable' => false, 'stealable' => false, 'requiresFeature' => 'quiniela'],
        'MKT_04' => ['name' => 'Portada en Órbita.', 'desc' => 'Conseguir la primera noticia publicada de la startup en el periódico digital Órbita.', 'dept' => 'MKT', 'roleBonusDept' => 'MKT', 'repeatable' => false, 'stealable' => false, 'requiresFeature' => null],
        'MKT_05' => ['name' => 'Identidad Estelar', 'desc' => 'Entregar la Identidad de Marca de diciembre y contar con logotipo y eslogan oficiales asignados por Coordinación.', 'dept' => 'MKT', 'roleBonusDept' => 'MKT', 'repeatable' => false, 'stealable' => false, 'requiresFeature' => null],
        'GLB_01' => ['name' => 'Primer Encendido', 'desc' => 'Validar el primer lanzamiento de prueba con vídeo adjunto en Fase II.', 'dept' => 'GLB', 'roleBonusDept' => null, 'repeatable' => false, 'stealable' => false, 'requiresFeature' => null],
        'GLB_02' => ['name' => 'Salto de Troposfera (10 m)', 'desc' => 'Alcanzar una altura verificada igual o superior a 10.000 mm.', 'dept' => 'GLB', 'roleBonusDept' => null, 'repeatable' => false, 'stealable' => false, 'requiresFeature' => null],
        'GLB_03' => ['name' => 'Vuelo Estratosférico (20 m)', 'desc' => 'Alcanzar una altura verificada igual o superior a 20.000 mm.', 'dept' => 'GLB', 'roleBonusDept' => null, 'repeatable' => false, 'stealable' => false, 'requiresFeature' => null],
        'GLB_04' => ['name' => 'Frontera Kármán (35 m)', 'desc' => 'Alcanzar una altura verificada igual o superior a 35.000 mm.', 'dept' => 'GLB', 'roleBonusDept' => null, 'repeatable' => false, 'stealable' => false, 'requiresFeature' => null],
        'GLB_05' => ['name' => 'Récord Jove · Mayo 2026 (38 m)', 'desc' => 'Superar el récord histórico del colegio del curso pasado (> 38.000 mm verificados).', 'dept' => 'GLB', 'roleBonusDept' => null, 'repeatable' => false, 'stealable' => false, 'requiresFeature' => null],
        'GLB_06' => ['name' => 'Eficiencia Orbital', 'desc' => 'Alcanzar un Índice de Eficiencia verificado (E = Altura / Coste) superior a 20.', 'dept' => 'GLB', 'roleBonusDept' => null, 'repeatable' => false, 'stealable' => false, 'requiresFeature' => null],
        'GLB_07' => ['name' => 'Superviviente del Evento AEE', 'desc' => 'Realizar una operación en < 48 horas tras activarse una alerta de Evento AEE.', 'dept' => 'GLB', 'roleBonusDept' => null, 'repeatable' => false, 'stealable' => false, 'requiresFeature' => 'marketEvents'],
        'GLB_08' => ['name' => 'Liquidez Activa', 'desc' => 'Completar una venta exitosa de excedentes como empresa vendedora en el Mercado Secundario B2B.', 'dept' => 'GLB', 'roleBonusDept' => null, 'repeatable' => false, 'stealable' => false, 'requiresFeature' => null],
        'GLB_09' => ['name' => 'Unicornio de Aula (IPO)', 'desc' => 'Alcanzar la máxima valoración bursátil de su clase durante la Fase III.', 'dept' => 'GLB', 'roleBonusDept' => null, 'repeatable' => false, 'stealable' => false, 'requiresFeature' => 'stockMarket'],
        'GLB_10' => ['name' => 'Línea de Vida Completa', 'desc' => 'Tener todos los entregables obligatorios de Fases I, II y III aprobados antes de iniciar la Fase IV.', 'dept' => 'GLB', 'roleBonusDept' => null, 'repeatable' => false, 'stealable' => false, 'requiresFeature' => null],
        'GLB_11' => ['name' => 'Sinergia Departamental', 'desc' => 'Conseguir que los 5 departamentos (CEO, TEC, FIN, OPS, MKT) tengan al menos 1 medalla individual activa simultáneamente.', 'dept' => 'GLB', 'roleBonusDept' => null, 'repeatable' => false, 'stealable' => false, 'requiresFeature' => null],
        'GLB_12' => ['name' => 'Billete a la Final', 'desc' => 'Clasificarse como la startup finalista de su clase para el Gran Concurso Final del 19 de mayo.', 'dept' => 'GLB', 'roleBonusDept' => null, 'repeatable' => false, 'stealable' => false, 'requiresFeature' => 'final'],
        'GLB_13' => ['name' => 'Leyenda MarsKet Gold', 'desc' => 'Conquistar el Trofeo MarsKet Gold o uno de los 6 Galardones institucionales en la Fase V.', 'dept' => 'GLB', 'roleBonusDept' => null, 'repeatable' => false, 'stealable' => false, 'requiresFeature' => 'final'],
        'EXC_01' => ['name' => 'Primer Contacto (First Flight)', 'desc' => 'Primera startup de su clase en validar un lanzamiento de prueba con vídeo en Fase II.', 'dept' => 'EXC', 'roleBonusDept' => null, 'repeatable' => false, 'stealable' => false, 'requiresFeature' => null],
        'EXC_02' => ['name' => 'Monopolio del Récord (King of the Hill)', 'desc' => 'Robable: pertenece a la startup con la mayor altura verificada de toda la promoción.', 'dept' => 'EXC', 'roleBonusDept' => null, 'repeatable' => false, 'stealable' => true, 'requiresFeature' => null],
        'EXC_03' => ['name' => 'Ingeniero de Reacción Exprés', 'desc' => 'Una de las 3 primeras startups de su clase en validar en Fase II un lanzamiento con ajuste estequiométrico <= ±10 %.', 'dept' => 'EXC', 'roleBonusDept' => null, 'repeatable' => false, 'stealable' => false, 'requiresFeature' => null],
        'EXC_04' => ['name' => 'Edición Especial (Portada n.º 1)', 'desc' => 'Primera startup en lograr que se publique una noticia suya en el periódico Órbita.', 'dept' => 'EXC', 'roleBonusDept' => null, 'repeatable' => false, 'stealable' => false, 'requiresFeature' => null],
        'EXC_05' => ['name' => 'Oro Olimpo', 'desc' => 'Conseguir el patrocinio máximo (ORO: +500 €v) en el Micro-Pitch de Inglés.', 'dept' => 'EXC', 'roleBonusDept' => null, 'repeatable' => false, 'stealable' => false, 'requiresFeature' => null],
        'SEC_01' => ['name' => '¿Qué hace este botón?', 'desc' => 'Todos los miembros de la startup realizan una acción útil dentro de las primeras 48 horas tras lanzarse la Fase II.', 'dept' => 'SEC', 'roleBonusDept' => null, 'repeatable' => false, 'stealable' => false, 'requiresFeature' => null],
        'SEC_02' => ['name' => 'Resiliencia Apolo 13', 'desc' => 'Conseguir 8 o más vuelos verificados acumulados (Fases II–III) con vídeos únicos en Google Drive.', 'dept' => 'SEC', 'roleBonusDept' => null, 'repeatable' => false, 'stealable' => false, 'requiresFeature' => null],
        'SEC_03' => ['name' => 'Broker de Wall Street', 'desc' => 'Completar una compra en el catálogo cuando el Índice Brent esté en su mínimo histórico de la fase.', 'dept' => 'SEC', 'roleBonusDept' => null, 'repeatable' => false, 'stealable' => false, 'requiresFeature' => 'brent'],
        'SEC_04' => ['name' => 'Equipo Sin Fisuras', 'desc' => 'Llegar al cierre de la Fase IV con 0 expedientes de conflicto o queja interna en Recursos Humanos.', 'dept' => 'SEC', 'roleBonusDept' => null, 'repeatable' => false, 'stealable' => false, 'requiresFeature' => null],
        'SEC_05' => ['name' => 'Búho Orbital', 'desc' => 'Acceder o registrar una acción útil en la plataforma fuera del horario escolar (20:00–23:59 o fin de semana, hora servidor).', 'dept' => 'SEC', 'roleBonusDept' => null, 'repeatable' => false, 'stealable' => false, 'requiresFeature' => null],
        'SEC_06' => ['name' => 'A quien madruga, Dios le ayuda', 'desc' => 'Acceder o registrar una acción útil a primera hora de la mañana (06:00–08:00, hora servidor).', 'dept' => 'SEC', 'roleBonusDept' => null, 'repeatable' => false, 'stealable' => false, 'requiresFeature' => null]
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

function isCustomOrIdCatalogItemServer(array $item): bool {
    $id = strtoupper(trim((string)($item['id'] ?? '')));
    $cat = strtoupper(trim((string)($item['category'] ?? '')));
    $orig = strtoupper(trim((string)($item['origin'] ?? '')));
    $name = strtoupper(trim((string)($item['name'] ?? '')));
    return strpos($id, 'CUST-') === 0
        || $cat === 'EXTERNO'
        || $cat === 'I+D'
        || $cat === 'I+D LOCAL'
        || strpos($orig, 'I+D') !== false
        || strpos($name, '[ESP]') === 0
        || !empty($item['exclusiveFor'])
        || !empty($item['isCustom'])
        || !empty($item['isSpecial']);
}

function getBrentSessionKeyServer(?int $nowMs = null): string {
    $dt = getMadridDateTime($nowMs);
    $dow = (int)$dt->format('N'); // 1=Lun .. 7=Dom
    $hour = (int)$dt->format('G');
    // Sesiones oficiales: Lunes (1), Miércoles (3), Viernes (5) a las 08:00 Europe/Madrid
    $cursor = $dt;
    if (!in_array($dow, [1, 3, 5], true) || $hour < 8) {
        $cursor = $cursor->modify('-1 day');
        $guard = 0;
        while (!in_array((int)$cursor->format('N'), [1, 3, 5], true) && $guard < 7) {
            $cursor = $cursor->modify('-1 day');
            $guard++;
        }
    }
    return $cursor->format('Y-m-d');
}

function getEffectiveBrentMultiplierServer(array $state, ?array $co = null, string $cid = ''): array {
    $brent = is_array($state['config']['brent'] ?? null) ? $state['config']['brent'] : [];
    $flagOn = isFeatureEnabledServer('brent', $state, $co, $cid);
    $enabled = !empty($brent['enabled']);
    $baseUsd = (float)($brent['baseUsd'] ?? 0);
    $currentUsd = (float)($brent['currentUsd'] ?? 0);
    $mode = (($brent['mode'] ?? 'capped15') === 'full') ? 'full' : 'capped15';
    $history = is_array($brent['history'] ?? null) ? $brent['history'] : [];

    $minUsd = $currentUsd > 0 ? $currentUsd : 0.0;
    $maxUsd = $currentUsd > 0 ? $currentUsd : 0.0;
    foreach ($history as $hRow) {
        if (!is_array($hRow)) continue;
        $p = (float)($hRow['usd'] ?? 0);
        if ($p <= 0) continue;
        if ($minUsd <= 0 || $p < $minUsd) $minUsd = $p;
        if ($p > $maxUsd) $maxUsd = $p;
    }

    $active = ($flagOn && $enabled && $baseUsd > 0.0 && $currentUsd > 0.0);
    $rawDeltaPct = $active ? (($currentUsd - $baseUsd) / $baseUsd) * 100.0 : 0.0;
    $effDeltaPct = $active
        ? ($mode === 'capped15' ? max(-15.0, min(15.0, $rawDeltaPct)) : max(-80.0, min(200.0, $rawDeltaPct)))
        : 0.0;
    $multiplier = $active ? max(0.20, 1.0 + ($effDeltaPct / 100.0)) : 1.0;

    $savingsVsMaxPct = ($active && $maxUsd > 0.0 && $currentUsd <= $maxUsd)
        ? round((($maxUsd - $currentUsd) / $maxUsd) * 100.0, 2)
        : 0.0;
    $isAtPhaseMin = ($active && count($history) >= 3 && $minUsd > 0.0 && ($maxUsd - $minUsd) >= 0.01 && abs($currentUsd - $minUsd) <= 0.01);

    return [
        'active' => $active,
        'flagOn' => $flagOn,
        'enabled' => $enabled,
        'mode' => $mode,
        'baseUsd' => round($baseUsd, 2),
        'currentUsd' => round($currentUsd, 2),
        'rawDeltaPct' => round($rawDeltaPct, 2),
        'deltaPct' => round($effDeltaPct, 2),
        'multiplier' => round($multiplier, 6),
        'sessionKey' => (string)($brent['sessionKey'] ?? getBrentSessionKeyServer()),
        'historyCount' => count($history),
        'minUsd' => round($minUsd, 2),
        'maxUsd' => round($maxUsd, 2),
        'isAtPhaseMin' => $isAtPhaseMin,
        'savingsVsMaxPct' => $savingsVsMaxPct,
        'updatedAt' => (int)($brent['updatedAt'] ?? 0)
    ];
}

function getEffectiveCatalogPriceServer(array $catItem, array $brentInfo): float {
    $basePrice = max(0.0, (float)($catItem['price'] ?? 0));
    if ($basePrice <= 0.0) {
        return 0.0;
    }
    if (empty($brentInfo['active']) || isCustomOrIdCatalogItemServer($catItem)) {
        return $basePrice;
    }
    return round(max(0.01, $basePrice * (float)($brentInfo['multiplier'] ?? 1.0)), 2);
}

function fetchLiveBrentUsdServer(): array {
    if (!function_exists('curl_init')) {
        return ['usd' => null, 'source' => 'manual', 'warning' => 'cURL no disponible en este servidor PHP.', 'prePhaseHistory' => []];
    }
    // 1. Primario y respaldo: Yahoo Finance BZ=F (query1 y query2, range=1mo para histórico visual previo)
    foreach ([
        'https://query1.finance.yahoo.com/v8/finance/chart/BZ=F?range=1mo&interval=1d',
        'https://query2.finance.yahoo.com/v8/finance/chart/BZ=F?range=1mo&interval=1d'
    ] as $yUrl) {
        $ch = curl_init($yUrl);
        if ($ch === false) continue;
        curl_setopt_array($ch, [
            CURLOPT_RETURNTRANSFER => true,
            CURLOPT_TIMEOUT => 3,
            CURLOPT_CONNECTTIMEOUT => 2,
            CURLOPT_USERAGENT => 'Mozilla/5.0 (compatible; MARS-KET-OS/2.0)',
            CURLOPT_HTTPHEADER => ['Accept: application/json'],
            CURLOPT_FOLLOWLOCATION => false
        ]);
        $respBody = curl_exec($ch);
        $httpCode = (int)curl_getinfo($ch, CURLINFO_HTTP_CODE);
        curl_close($ch);
        if (is_string($respBody) && $httpCode === 200) {
            $yJson = json_decode($respBody, true);
            $result0 = is_array($yJson['chart']['result'][0] ?? null) ? $yJson['chart']['result'][0] : [];
            $meta = is_array($result0['meta'] ?? null) ? $result0['meta'] : [];
            $priceCandidate = $meta['regularMarketPrice'] ?? $meta['chartPreviousClose'] ?? $meta['previousClose'] ?? null;
            if (is_numeric($priceCandidate) && (float)$priceCandidate >= 20.0 && (float)$priceCandidate <= 300.0) {
                $preByDate = [];
                $timestamps = is_array($result0['timestamp'] ?? null) ? $result0['timestamp'] : [];
                $closes = is_array($result0['indicators']['quote'][0]['close'] ?? null) ? $result0['indicators']['quote'][0]['close'] : [];
                try {
                    $madridTz = new \DateTimeZone('Europe/Madrid');
                } catch (\Throwable $e) {
                    $madridTz = null;
                }
                foreach ($timestamps as $tIdx => $tsVal) {
                    if (!is_numeric($tsVal)) continue;
                    $cVal = $closes[$tIdx] ?? null;
                    if (!is_numeric($cVal)) continue;
                    $cNum = (float)$cVal;
                    if ($cNum < 20.0 || $cNum > 300.0) continue;
                    $dKey = $madridTz
                        ? (new \DateTimeImmutable('@' . (int)$tsVal))->setTimezone($madridTz)->format('Y-m-d')
                        : gmdate('Y-m-d', (int)$tsVal);
                    $preByDate[$dKey] = [
                        'date' => $dKey,
                        'usd' => round($cNum, 2),
                        'isPrePhase' => true
                    ];
                }
                if (count($preByDate) > 35) {
                    $preByDate = array_slice($preByDate, -35, 35, true);
                }
                return [
                    'usd' => round((float)$priceCandidate, 2),
                    'source' => 'yahoo',
                    'warning' => null,
                    'prePhaseHistory' => array_values($preByDate)
                ];
            }
        }
    }
    // 2. Respaldo gratuito: Stooq Brent Futures (cb.f)
    $ch2 = curl_init('https://stooq.com/q/l/?s=cb.f&f=sd2t2ohlcv&h&e=csv');
    if ($ch2 !== false) {
        curl_setopt_array($ch2, [
            CURLOPT_RETURNTRANSFER => true,
            CURLOPT_TIMEOUT => 3,
            CURLOPT_CONNECTTIMEOUT => 2,
            CURLOPT_USERAGENT => 'Mozilla/5.0 (compatible; MARS-KET-OS/2.0)',
            CURLOPT_FOLLOWLOCATION => true,
            CURLOPT_MAXREDIRS => 3
        ]);
        $csvBody = curl_exec($ch2);
        $httpCode2 = (int)curl_getinfo($ch2, CURLINFO_HTTP_CODE);
        curl_close($ch2);
        if (is_string($csvBody) && $httpCode2 === 200) {
            $lines = preg_split('/\r\n|\r|\n/', trim($csvBody));
            if (is_array($lines) && count($lines) >= 2) {
                $cols = str_getcsv($lines[1]);
                // Symbol,Date,Time,Open,High,Low,Close,Volume -> index 6 = Close
                $closeVal = $cols[6] ?? null;
                if (is_numeric($closeVal) && (float)$closeVal >= 20.0 && (float)$closeVal <= 300.0) {
                    return ['usd' => round((float)$closeVal, 2), 'source' => 'stooq', 'warning' => null, 'prePhaseHistory' => []];
                }
            }
        }
    }
    return [
        'usd' => null,
        'source' => 'manual',
        'warning' => 'No se pudo obtener la cotización automática (Yahoo/Stooq); introduce o ajusta el precio manualmente.',
        'prePhaseHistory' => []
    ];
}

function maybeAutoRefreshBrentServer(\PDO $pdo, array &$decoded): bool {
    $brentFlag = strtolower(trim((string)($decoded['config']['featureFlags']['brent'] ?? 'off')));
    if ($brentFlag !== 'test' && $brentFlag !== 'all') return false;
    $brent = is_array($decoded['config']['brent'] ?? null) ? $decoded['config']['brent'] : [];
    if (empty($brent['enabled'])) return false;

    $nowMs = (int)round(microtime(true) * 1000);
    $sessionKey = getBrentSessionKeyServer($nowMs);
    if ((string)($brent['sessionKey'] ?? '') === $sessionKey && !empty($brent['currentUsd'])) {
        return false;
    }
    $lastAttempt = (int)($brent['lastAutoAttemptAt'] ?? 0);
    if ($lastAttempt > 0 && ($nowMs - $lastAttempt) < (15 * 60 * 1000)) {
        return false;
    }

    $lockPath = rtrim(sys_get_temp_dir(), '/\\') . DIRECTORY_SEPARATOR . 'marsket_brent_auto.lock';
    $fp = @fopen($lockPath, 'c');
    if (!$fp) return false;
    if (!@flock($fp, LOCK_EX | LOCK_NB)) {
        @fclose($fp);
        return false;
    }

    try {
        // Consulta HTTP SIEMPRE fuera de la transacción SQLite
        $res = fetchLiveBrentUsdServer();
        $fetchedUsd = $res['usd'] ?? null;

        beginImmediateTx($pdo);
        $stmt = $pdo->query("SELECT data FROM state WHERE id = 'current'");
        $row = $stmt ? $stmt->fetch() : null;
        if ($stmt) $stmt->closeCursor();
        $freshState = ($row && !empty($row['data'])) ? json_decode($row['data'], true) : null;
        if (!is_array($freshState)) {
            rollbackQuietly($pdo);
            return false;
        }
        if (!isset($freshState['config']) || !is_array($freshState['config'])) $freshState['config'] = [];
        $bCfg = is_array($freshState['config']['brent'] ?? null) ? $freshState['config']['brent'] : [];
        if (empty($bCfg['enabled']) || ((string)($bCfg['sessionKey'] ?? '') === $sessionKey && !empty($bCfg['currentUsd']))) {
            rollbackQuietly($pdo);
            return false;
        }

        $nowSave = (int)round(microtime(true) * 1000);
        $bCfg['lastAutoAttemptAt'] = $nowSave;
        if (!empty($res['prePhaseHistory']) && is_array($res['prePhaseHistory'])) {
            $bCfg['prePhaseHistory'] = $res['prePhaseHistory'];
        }
        if ($fetchedUsd !== null) {
            $bCfg['currentUsd'] = $fetchedUsd;
            if (empty($bCfg['baseUsd']) || (float)$bCfg['baseUsd'] <= 0) {
                $bCfg['baseUsd'] = $fetchedUsd;
            }
            $bCfg['sessionKey'] = $sessionKey;
            $bCfg['source'] = (string)($res['source'] ?? 'auto');
            $bCfg['updatedAt'] = $nowSave;
            $hist = is_array($bCfg['history'] ?? null) ? $bCfg['history'] : [];
            $foundIdx = null;
            foreach ($hist as $idx => $hItem) {
                if (is_array($hItem) && (string)($hItem['sessionKey'] ?? '') === $sessionKey) {
                    $foundIdx = $idx;
                    break;
                }
            }
            $entry = [
                'sessionKey' => $sessionKey,
                'usd' => $fetchedUsd,
                'source' => $bCfg['source'],
                'updatedAt' => $nowSave
            ];
            if ($foundIdx !== null) $hist[$foundIdx] = $entry;
            else $hist[] = $entry;
            if (count($hist) > 120) $hist = array_slice($hist, -120);
            $bCfg['history'] = array_values($hist);
            $freshState['config']['updatedAt'] = $nowSave;
            $freshState['sharedUpdatedAt'] = $nowSave;
            $freshState['lastUpdated'] = $nowSave;
            $freshState['version'] = ((int)($freshState['version'] ?? 0)) + 1;
        }
        $freshState['config']['brent'] = $bCfg;
        $updStmt = $pdo->prepare("UPDATE state SET data = :data, updated_at = CURRENT_TIMESTAMP WHERE id = 'current'");
        $updStmt->execute([':data' => json_encode($freshState, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES)]);
        if ($updStmt->rowCount() === 0) {
            $pdo->prepare("INSERT OR REPLACE INTO state (id, data, updated_at) VALUES ('current', :data, CURRENT_TIMESTAMP)")
                ->execute([':data' => json_encode($freshState, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES)]);
        }
        syncStateMeta($pdo, $freshState);
        commitTx($pdo);

        if ($fetchedUsd !== null) {
            $decoded['config']['brent'] = $bCfg;
            $decoded['config']['updatedAt'] = $freshState['config']['updatedAt'];
            $decoded['sharedUpdatedAt'] = $freshState['sharedUpdatedAt'];
            $decoded['lastUpdated'] = $freshState['lastUpdated'];
            $decoded['version'] = $freshState['version'];
            return true;
        }
        return false;
    } catch (\Throwable $e) {
        rollbackQuietly($pdo);
        return false;
    } finally {
        @flock($fp, LOCK_UN);
        @fclose($fp);
    }
}

function countActiveAchievementsForCompanyServer(array $state, array $co, string $cid): int {
    if (!isFeatureEnabledServer('medals', $state, $co, $cid)) {
        return 0;
    }
    $owned = (isset($co['achievements']) && is_array($co['achievements'])) ? $co['achievements'] : [];
    if (empty($owned)) return 0;
    $active = getActiveAchievementCodesServer($state, $co, $cid);
    $cnt = 0;
    foreach (array_keys($owned) as $code) {
        if (isset($active[$code])) $cnt++;
    }
    return $cnt;
}

function isValidDriveUrlServer(string $url): bool {
    $u = trim($url);
    if ($u === '') return false;
    if (preg_match('#^https://(docs|drive)\.google\.com/((document|spreadsheets|presentation|file)/(u/\d+/)?(d/)?[a-zA-Z0-9_-]+(/[a-zA-Z0-9_.-]*)*|drive/(u/\d+/)?folders/[a-zA-Z0-9_-]+|open\?id=[a-zA-Z0-9_-]+)(\?[^"\'\s<>]*)?(\#[^"\'\s<>]*)?$#', $u) !== 1) {
        return false;
    }
    if (preg_match('#/(copy|template/preview)(\?|$|\#|/)#i', $u)) {
        return false;
    }
    return true;
}

function normalizeDriveUrlServer(string $url): string {
    $raw = trim($url);
    if ($raw === '') return '';
    if (preg_match('#/folders/([a-zA-Z0-9_-]{10,})#', $raw, $m)) {
        return strtolower('drive_folder:' . $m[1]);
    }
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
    $denom = min($molNa, $molAcid);
    if ($denom <= 0) return null;
    return round((abs($molNa - $molAcid) / $denom) * 100.0, 2);
}

function calcTrigDevPctServer(float $h1, float $h2): ?float {
    if ($h1 <= 0 || $h2 <= 0) return null;
    $denom = ($h1 + $h2) / 2.0;
    if ($denom <= 0) return null;
    return round((abs($h1 - $h2) / $denom) * 100.0, 2);
}

function calculateBomCostServer(array $co): float {
    $rawBom = is_array($co['bom'] ?? null) ? $co['bom'] : [];
    if (empty($rawBom)) return 0.0;
    $bomSet = [];
    foreach ($rawBom as $bk) {
        $bomSet[(string)$bk] = true;
    }
    $blockedB2B = ['VENDIDO' => true, 'EN_VENTA' => true, 'PENDIENTE_FINANZAS' => true, 'RECHAZADO_FINANZAS' => true];
    $total = 0.0;
    foreach (($co['orders'] ?? []) as $o) {
        if (!is_array($o)) continue;
        $st = (string)($o['status'] ?? '');
        $isExec = ($st === 'EJECUTADO');
        $isPartial = (($st === 'APROBADO_FINANZAS' || $st === 'APROBADO_DOCENTE') && !empty($o['partialExecuted']));
        if (!$isExec && !$isPartial) continue;
        $oId = (string)($o['id'] ?? '');
        foreach (($o['items'] ?? []) as $idx => $it) {
            if (!is_array($it)) continue;
            $isRec = $isExec || !empty($it['executed']);
            $b2bSt = (string)($it['b2bStatus'] ?? '');
            $itemKey = $oId . '-' . $idx;
            if ($isRec && !isset($blockedB2B[$b2bSt]) && isset($bomSet[$itemKey])) {
                if (isset($it['lineTotal']) && is_numeric($it['lineTotal'])) {
                    $total += (float)$it['lineTotal'];
                } else {
                    $total += ((float)($it['price'] ?? 0)) * ((float)($it['qty'] ?? 1));
                }
            }
        }
    }
    return round($total, 2);
}

function getMadridDateTime(?int $tsMs = null): \DateTimeImmutable {
    $tz = new \DateTimeZone('Europe/Madrid');
    $sec = $tsMs !== null ? (int)floor($tsMs / 1000) : time();
    return (new \DateTimeImmutable('@' . $sec))->setTimezone($tz);
}

function getCurrentPhaseServer(array $state, ?int $nowMs = null): string {
    $explicit = strtoupper(trim((string)($state['config']['currentPhase'] ?? $state['config']['phase'] ?? '')));
    if (in_array($explicit, ['I', 'II', 'III', 'IV', 'V'], true)) {
        return $explicit;
    }
    $dt = getMadridDateTime($nowMs);
    $ts = $dt->getTimestamp();
    $tz = new \DateTimeZone('Europe/Madrid');
    $sched = is_array($state['config']['phaseSchedule'] ?? null) ? $state['config']['phaseSchedule'] : [];
    $defaults = ['II' => '2026-12-15', 'III' => '2027-02-15', 'IV' => '2027-03-31', 'V' => '2027-05-19'];
    foreach (['V', 'IV', 'III', 'II'] as $ph) {
        $rawStart = trim((string)($sched[$ph]['start'] ?? ''));
        $startStr = preg_match('/^\d{4}-\d{2}-\d{2}$/', $rawStart) ? $rawStart : $defaults[$ph];
        try {
            $phTs = (new \DateTimeImmutable($startStr . ' 00:00:00', $tz))->getTimestamp();
            if ($ts >= $phTs) return $ph;
        } catch (\Throwable $e) {
            $defTs = (new \DateTimeImmutable($defaults[$ph] . ' 00:00:00', $tz))->getTimestamp();
            if ($ts >= $defTs) return $ph;
        }
    }
    return 'I';
}

function getDeliverablesPhaseMapServer(array $state): array {
    $defaults = [
        'I' => ['preliminaryReport', 'brandIdentity_dec', 'decisionDiary_dec', 'lenPressRelease', 'budgetInitial'],
        'II' => ['flightDiary_f2', 'lenAd', 'goniometerEvidence', 'mathReportDist', 'mathReportTwoPoints', 'mathReportFinal', 'budgetPostProto'],
        'III' => ['hoja_taller_fyq', 'flightDiary_f3', 'brandIdentity_apr', 'businessModelDoc', 'lenReportage', 'balanceSheet'],
        'IV' => ['technicalReport', 'businessModelCanvas', 'decisionDiary_apr', 'investorDossier', 'lenNews', 'incomeStatement']
    ];
    $docPhase = [];
    foreach ($defaults as $ph => $keys) {
        foreach ($keys as $dk) {
            $docPhase[$dk] = $ph;
        }
    }
    $sched = is_array($state['config']['deliverableSchedule'] ?? null) ? $state['config']['deliverableSchedule'] : [];
    foreach ($sched as $dk => $cfg) {
        if (!is_array($cfg)) continue;
        $ovPh = strtoupper(trim((string)($cfg['phase'] ?? '')));
        if (in_array($ovPh, ['I', 'II', 'III', 'IV'], true)) {
            $docPhase[(string)$dk] = $ovPh;
        }
    }
    $byPhase = ['I' => [], 'II' => [], 'III' => [], 'IV' => []];
    foreach ($docPhase as $dk => $ph) {
        $byPhase[$ph][] = $dk;
    }
    return $byPhase;
}

function getPhaseOrderServer(string $phase): int {
    $map = ['I' => 1, 'II' => 2, 'III' => 3, 'IV' => 4, 'V' => 5];
    $k = strtoupper(trim($phase));
    return $map[$k] ?? 1;
}

function getMedalsMinPhaseServer(array $state): string {
    $raw = strtoupper(trim((string)($state['config']['medalsMinPhase'] ?? 'II')));
    return in_array($raw, ['I', 'II', 'III', 'IV'], true) ? $raw : 'II';
}

function getDeliverablePhaseLookupServer(array $state): array {
    $byPhase = getDeliverablesPhaseMapServer($state);
    $lookup = [];
    foreach ($byPhase as $ph => $keys) {
        foreach ($keys as $dk) {
            $lookup[$dk] = $ph;
        }
    }
    return $lookup;
}

function computeRadarForCompanyServer(array $state, array $co, string $cid): array {
    if (!isFeatureEnabledServer('medals', $state, $co, $cid)) {
        return [];
    }
    $active = getActiveAchievementCodesServer($state, $co, $cid);
    $owned = (isset($co['achievements']) && is_array($co['achievements'])) ? $co['achievements'] : [];
    $curPhase = getCurrentPhaseServer($state);
    $minPhase = getMedalsMinPhaseServer($state);
    $minPhaseOrd = getPhaseOrderServer($minPhase);
    $docPhaseLookup = getDeliverablePhaseLookupServer($state);
    $nearDepts = [];

    // 1. CEO_03: >= 2 entregables seguidos calificados (>= 5) sin devoluciones
    if (isset($active['CEO_03']) && !isset($owned['CEO_03'])) {
        $gradedDelivs = [];
        $grades = is_array($co['grades'] ?? null) ? $co['grades'] : [];
        foreach (($co['deliverables'] ?? []) as $dk => $dv) {
            if (!is_array($dv) || empty($dv['driveUrl'])) continue;
            $dkPhase = $docPhaseLookup[(string)$dk] ?? 'I';
            if (getPhaseOrderServer($dkPhase) < $minPhaseOrd) continue;
            $map = DELIVERABLE_TO_RUBRIC_MAP[$dk] ?? null;
            if (!$map) continue;
            [$subj, $critId] = $map;
            $sc = $grades[$subj]['scores'][$critId] ?? null;
            if ($sc === null || $sc === '' || !is_numeric($sc)) continue;
            $ts = parseMsTimestamp($dv['firstDeliveredAt'] ?? $dv['updatedAt'] ?? ($grades[$subj]['updatedAt'] ?? 0));
            $gradedDelivs[] = [
                'ts' => $ts,
                'score' => (float)$sc,
                'clean' => ((int)($dv['returnCount'] ?? 0) === 0 && empty($dv['returnByTeacher']))
            ];
        }
        usort($gradedDelivs, fn($a, $b) => $a['ts'] <=> $b['ts']);
        $streak = 0;
        $maxStreak = 0;
        foreach ($gradedDelivs as $gd) {
            if ($gd['clean'] && $gd['score'] >= 5.0) {
                $streak++;
                if ($streak > $maxStreak) $maxStreak = $streak;
            } else {
                $streak = 0;
            }
        }
        if ($maxStreak >= 2) $nearDepts['CEO'] = true;
    }

    // 2. OPS_02: >= 4 órdenes ejecutadas sin rechazos/denegaciones
    if (isset($active['OPS_02']) && !isset($owned['OPS_02'])) {
        $streak = 0;
        foreach (array_reverse(is_array($co['orders'] ?? null) ? $co['orders'] : []) as $ord) {
            if (!is_array($ord)) continue;
            $st = strtoupper((string)($ord['status'] ?? ''));
            if (strpos($st, 'RECHAZ') !== false || strpos($st, 'CANCEL') !== false || strpos($st, 'DENEGAD') !== false) {
                $streak = 0;
            } elseif ($st === 'EJECUTADO' || $st === 'ENTREGADO') {
                $streak++;
            }
        }
        if ($streak >= 4) $nearDepts['OPS'] = true;
    }

    // 3. OPS_03: >= 5 prompts por rol o >= 11 equipo dentro de la fase actual
    if (isset($active['OPS_03']) && !isset($owned['OPS_03'])) {
        $byRole = [];
        $totalValid = 0;
        $seenNearAiUrls = [];
        foreach (($co['aiPrompts'] ?? []) as $p) {
            if (!is_array($p) || ($p['status'] ?? '') !== 'APROBADO') continue;
            $pPh = strtoupper(trim((string)($p['phase'] ?? $curPhase)));
            if ($pPh !== $curPhase || getPhaseOrderServer($pPh) < $minPhaseOrd) continue;
            $rawAiU = trim((string)($p['bitacoraUrl'] ?? $p['prompt'] ?? ''));
            $normAiU = function_exists('normalizeDriveUrlServer') ? normalizeDriveUrlServer($rawAiU) : $rawAiU;
            if ($normAiU !== '') {
                $uKey = $pPh . '|' . $normAiU;
                if (isset($seenNearAiUrls[$uKey])) continue;
                $seenNearAiUrls[$uKey] = true;
            }
            $r = strtoupper(trim((string)($p['role'] ?? 'TEAM')));
            $byRole[$r] = ($byRole[$r] ?? 0) + 1;
            $totalValid++;
        }
        $maxRole = empty($byRole) ? 0 : max($byRole);
        if ($maxRole >= 5 || $totalValid >= 11) $nearDepts['OPS'] = true;
    }

    // 4. Vuelos (solo no-secretas: alturas GLB_02..05 y E GLB_06; nunca SEC_02 ni GLB_11)
    $maxVerifiedH = 0.0;
    $bestVerifiedE = 0.0;
    foreach (($co['flightTests'] ?? []) as $ft) {
        if (!is_array($ft)) continue;
        $rawFtPh = strtoupper(trim((string)($ft['phase'] ?? 'II')));
        $ftPh = ($rawFtPh === 'I') ? 'II' : $rawFtPh;
        if (getPhaseOrderServer($ftPh) < $minPhaseOrd) continue;
        $hasVid = !empty($ft['videoUrl']) && isValidDriveUrlServer((string)$ft['videoUrl']);
        if (!empty($ft['verified']) && $hasVid) {
            $h = (float)($ft['heightVerifiedMm'] ?? $ft['heightMm'] ?? 0);
            $c = (float)($ft['costVerifiedEurV'] ?? $ft['costEurV'] ?? 0);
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
        (isset($active['GLB_06']) && !isset($owned['GLB_06']) && $bestVerifiedE >= 14.0)
    ) {
        $nearDepts['TEC'] = true;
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
    $mDesc = trim((string)($catalog[$code]['desc'] ?? ''));
    $notifMsg = $mDesc !== ''
        ? "🏅 ¡Medalla desbloqueada: «{$mName}»! — {$mDesc}"
        : "🏅 ¡Medalla desbloqueada: «{$mName}»!";
    $co['notifications'] = is_array($co['notifications'] ?? null) ? $co['notifications'] : [];
    array_unshift($co['notifications'], [
        'id' => 'NOTIF-MEDAL-' . $code . '-' . $nowMs . '-' . substr(md5($code . $nowMs), 0, 4),
        'role' => 'ALL',
        'message' => $notifMsg,
        'type' => 'success',
        'date' => date('d/m/Y, H:i:s'),
        'timestamp' => $nowMs,
        'updatedAt' => $nowMs,
        'read' => false,
        'target' => ['view' => 'medal_detail', 'code' => $code]
    ]);
    $co['notifications'] = array_slice($co['notifications'], 0, 150);
    return true;
}

function reconcileExclusiveMedalsServer(array &$state, bool $isTestScope, int $nowMs, string $nowIso, string $curPhase = 'II'): array {
    $unlocked = [];
    $stolen = [];
    $modifiedCos = [];
    $recordHistoryChanged = false;

    $minPhaseOrd = getPhaseOrderServer(getMedalsMinPhaseServer($state));
    // 1. EXC_02: Mayor altura verificada con vídeo del ámbito (TEST vs PROMO)
    $bestGlobalH = 0.0;
    $bestGlobalCid = '';
    $currentHolders = [];
    foreach (($state['companies'] ?? []) as $oCid => $oCo) {
        if (!is_array($oCo)) continue;
        if (isTestCompanyArr($oCo, (string)$oCid) !== $isTestScope) continue;
        if (is_array($oCo['achievements'] ?? null) && isset($oCo['achievements']['EXC_02'])) {
            $currentHolders[] = (string)$oCid;
        }
        if (!isFeatureEnabledServer('medals', $state, $oCo, (string)$oCid)) continue;
        foreach (($oCo['flightTests'] ?? []) as $oFt) {
            if (!is_array($oFt) || empty($oFt['verified'])) continue;
            $rawOFtPh = strtoupper(trim((string)($oFt['phase'] ?? 'II')));
            $oFtPh = ($rawOFtPh === 'I') ? 'II' : $rawOFtPh;
            if (getPhaseOrderServer($oFtPh) < $minPhaseOrd) continue;
            if (empty($oFt['videoUrl']) || !isValidDriveUrlServer((string)$oFt['videoUrl'])) continue;
            $oH = (float)($oFt['heightVerifiedMm'] ?? $oFt['heightMm'] ?? 0);
            if ($oH > $bestGlobalH) {
                $bestGlobalH = $oH;
                $bestGlobalCid = (string)$oCid;
            }
        }
    }

    if ($bestGlobalCid === '' || $bestGlobalH <= 0) {
        // Si ya no queda ningún vuelo verificado en el ámbito (p. ej. revocación o reset), retirar EXC_02 a antiguos titulares
        foreach ($currentHolders as $hCid) {
            if (!is_array($state['companies'][$hCid]['achievements'] ?? null) || !isset($state['companies'][$hCid]['achievements']['EXC_02'])) continue;
            unset($state['companies'][$hCid]['achievements']['EXC_02']);
            $state['companies'][$hCid]['medalsCount'] = countActiveAchievementsForCompanyServer($state, $state['companies'][$hCid], $hCid);
            $state['companies'][$hCid]['updatedAt'] = $nowMs;
            $modifiedCos[$hCid] = true;
        }
    } elseif (!in_array($bestGlobalCid, $currentHolders, true) || count($currentHolders) > 1) {
        $prevHolderName = '';
        $prevHolderCid = '';
        $winnerName = (string)($state['companies'][$bestGlobalCid]['name'] ?? $bestGlobalCid);
        foreach ($currentHolders as $hCid) {
            if ($hCid === $bestGlobalCid) continue;
            $prevHolderCid = $hCid;
            $prevHolderName = (string)($state['companies'][$hCid]['name'] ?? $hCid);
            if (is_array($state['companies'][$hCid]['achievements'] ?? null)) {
                unset($state['companies'][$hCid]['achievements']['EXC_02']);
            }
            $state['companies'][$hCid]['medalsCount'] = countActiveAchievementsForCompanyServer($state, $state['companies'][$hCid], $hCid);
            $state['companies'][$hCid]['notifications'] = is_array($state['companies'][$hCid]['notifications'] ?? null) ? $state['companies'][$hCid]['notifications'] : [];
            array_unshift($state['companies'][$hCid]['notifications'], [
                'id' => 'NOTIF-EXC02-LOST-' . $nowMs,
                'role' => 'ALL',
                'message' => "👑 {$winnerName} ha batido el récord absoluto ({$bestGlobalH} mm) y hereda el «Monopolio del Récord».",
                'type' => 'warning',
                'date' => date('d/m/Y, H:i:s'),
                'timestamp' => $nowMs,
                'updatedAt' => $nowMs,
                'read' => false,
                'target' => ['view' => 'company_card']
            ]);
            $state['companies'][$hCid]['updatedAt'] = $nowMs;
            $modifiedCos[$hCid] = true;
            $stolen[] = ['code' => 'EXC_02', 'from' => $hCid, 'to' => $bestGlobalCid, 'heightMm' => $bestGlobalH];
        }
        if (isset($state['companies'][$bestGlobalCid]) && isFeatureEnabledServer('medals', $state, $state['companies'][$bestGlobalCid], $bestGlobalCid)) {
            $winnerCo = &$state['companies'][$bestGlobalCid];
            if (grantAchievementToCompany($winnerCo, 'EXC_02', $curPhase, ['heightMm' => $bestGlobalH, 'previousHolder' => $prevHolderCid ?: null], false, null, $nowIso)) {
                $unlocked[] = 'EXC_02';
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
                'scope' => $isTestScope ? 'TEST' : 'PROMO',
                'timestamp' => $nowMs,
                'date' => $nowIso
            ]);
            $state['recordHistory'] = array_slice($state['recordHistory'], 0, 100);
            $recordHistoryChanged = true;
            unset($winnerCo);
        }
    }

    // 2. EXC_04: Primera startup del ámbito en publicar noticia en Órbita (ordenada por publishedAt ascendente)
    $alreadyExc04 = false;
    foreach (($state['companies'] ?? []) as $oCid => $oCo) {
        if (!is_array($oCo) || isTestCompanyArr($oCo, (string)$oCid) !== $isTestScope) continue;
        if (is_array($oCo['achievements'] ?? null) && isset($oCo['achievements']['EXC_04'])) {
            $alreadyExc04 = true;
            break;
        }
    }
    if (!$alreadyExc04 && !empty($state['news']) && is_array($state['news'])) {
        $publishedCandidates = [];
        foreach ($state['news'] as $nIdx => $nItem) {
            if (!is_array($nItem) || strtoupper((string)($nItem['status'] ?? '')) !== 'PUBLISHED') continue;
            $nCid = trim((string)($nItem['coId'] ?? ''));
            if ($nCid === '' || !isset($state['companies'][$nCid]) || !is_array($state['companies'][$nCid])) continue;
            if (isTestCompanyArr($state['companies'][$nCid], $nCid) !== $isTestScope) continue;
            if (!isFeatureEnabledServer('medals', $state, $state['companies'][$nCid], $nCid)) continue;
            $pubTs = parseMsTimestamp($nItem['publishedAt'] ?? $nItem['updatedAt'] ?? $nItem['createdAt'] ?? $nItem['date'] ?? 0);
            $publishedCandidates[] = ['cid' => $nCid, 'ts' => $pubTs > 0 ? $pubTs : (PHP_INT_MAX - $nIdx)];
        }
        if (!empty($publishedCandidates)) {
            usort($publishedCandidates, fn($a, $b) => $a['ts'] <=> $b['ts']);
            $firstCid = $publishedCandidates[0]['cid'];
            $targetCo = &$state['companies'][$firstCid];
            if (grantAchievementToCompany($targetCo, 'EXC_04', $curPhase, [], false, null, $nowIso)) {
                $unlocked[] = 'EXC_04';
                $modifiedCos[$firstCid] = true;
            }
            unset($targetCo);
        }
    }

    return [
        'unlocked' => $unlocked,
        'stolen' => $stolen,
        'modifiedCompanyIds' => array_keys($modifiedCos),
        'recordHistoryChanged' => $recordHistoryChanged
    ];
}

function evaluateAchievementsServer(PDO $pdo, array &$state, string $cid, string $triggerEvent, array $ctx = []): array {
    if ($cid === '' || !isset($state['companies'][$cid]) || !is_array($state['companies'][$cid])) {
        return ['unlocked' => [], 'stolen' => [], 'modifiedCompanyIds' => [], 'recordHistoryChanged' => false];
    }
    $co = &$state['companies'][$cid];
    if (!isFeatureEnabledServer('medals', $state, $co, $cid)) {
        return ['unlocked' => [], 'stolen' => [], 'modifiedCompanyIds' => [], 'recordHistoryChanged' => false];
    }

    $active = getActiveAchievementCodesServer($state, $co, $cid);
    $curPhase = getCurrentPhaseServer($state);
    $minPhase = getMedalsMinPhaseServer($state);
    $minPhaseOrd = getPhaseOrderServer($minPhase);
    $docPhaseLookup = getDeliverablePhaseLookupServer($state);
    $madridNow = getMadridDateTime();
    $nowIso = $madridNow->format('c');
    $nowMs = (int)round(microtime(true) * 1000);
    $unlocked = [];
    $stolen = [];
    $modifiedCos = [];
    $recordHistoryChanged = false;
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
    $uniqueVerifiedVideosF23 = [];
    $verifiedF2WithVideo = [];
    $maxVerifiedH = 0.0;
    $bestVerifiedE = 0.0;
    $hasCleanStoichVerified = false;
    $hasValidTrig = false;
    $bomFloor = calculateBomCostServer($co);

    foreach ($flights as $ft) {
        if (!is_array($ft)) continue;
        $rawFtPh = strtoupper(trim((string)($ft['phase'] ?? 'II')));
        $ftPh = ($rawFtPh === 'I') ? 'II' : $rawFtPh;
        if (getPhaseOrderServer($ftPh) < $minPhaseOrd) continue;
        $hasVid = !empty($ft['videoUrl']) && isValidDriveUrlServer((string)$ft['videoUrl']);
        if (!empty($ft['verified']) && $hasVid) {
            $h = (float)($ft['heightVerifiedMm'] ?? $ft['heightMm'] ?? ((float)($ft['heightM'] ?? 0) * 1000.0));
            $verC = (float)($ft['costVerifiedEurV'] ?? 0);
            $c = ($verC > 0.0) ? $verC : max((float)($ft['costEurV'] ?? 0), $bomFloor);
            $e = $c > 0 ? ($h / $c) : (float)($ft['efficiency'] ?? 0);
            if ($ftPh === 'II') {
                $verifiedF2WithVideo[] = $ft;
            }
            if ($ftPh === 'II' || $ftPh === 'III') {
                $normVid = normalizeDriveUrlServer((string)$ft['videoUrl']);
                if ($normVid !== '') {
                    $uniqueVerifiedVideosF23[$normVid] = true;
                }
            }
            if ($h > $maxVerifiedH) $maxVerifiedH = $h;
            if ($e > $bestVerifiedE) $bestVerifiedE = $e;
            if (isset($ft['stoichDevPct']) && $ft['stoichDevPct'] !== null && is_numeric($ft['stoichDevPct']) && (float)$ft['stoichDevPct'] <= 10.0) {
                $hasCleanStoichVerified = true;
            }
            if (!empty($ft['trigValidated'])) {
                $tDev = $ft['trigDevPct'] ?? null;
                if ($tDev === null || !is_numeric($tDev) || (float)$tDev < 5.0) {
                    $hasValidTrig = true;
                }
            }
        } elseif (!empty($ft['verified']) && !empty($ft['trigValidated'])) {
            $tDev = $ft['trigDevPct'] ?? null;
            if ($tDev === null || !is_numeric($tDev) || (float)$tDev < 5.0) {
                $hasValidTrig = true;
            }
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
    if (count($uniqueVerifiedVideosF23) >= 8) {
        $tryGrant('SEC_02', $curPhase, ['verifiedUniqueVideos' => count($uniqueVerifiedVideosF23)]);
    }

    // Exclusivos / Robables de vuelo (evaluación atómica cross-company dentro de BEGIN IMMEDIATE)
    if ($triggerEvent === 'VERIFY_FLIGHT' || $triggerEvent === 'RECALCULATE_MEDALS') {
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
    }

    if ($triggerEvent === 'VERIFY_FLIGHT' || $triggerEvent === 'PUBLISH_ORBITA' || $triggerEvent === 'RECALCULATE_MEDALS') {
        $recRes = reconcileExclusiveMedalsServer($state, $isTestCo, $nowMs, $nowIso, $curPhase);
        foreach (($recRes['unlocked'] ?? []) as $uCode) {
            if (!in_array($uCode, $unlocked, true)) $unlocked[] = $uCode;
        }
        $stolen = array_merge($stolen, $recRes['stolen'] ?? []);
        foreach (($recRes['modifiedCompanyIds'] ?? []) as $mCid) {
            $modifiedCos[$mCid] = true;
        }
        if (!empty($recRes['recordHistoryChanged'])) {
            $recordHistoryChanged = true;
        }
        $co = &$state['companies'][$cid];
    }

    // 2. Órbita (MKT_04, MKT_02)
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
        $seenAiUrls = [];
        foreach (($co['aiPrompts'] ?? []) as $pr) {
            if (!is_array($pr) || ($pr['status'] ?? '') !== 'APROBADO') continue;
            $ph = strtoupper(trim((string)($pr['phase'] ?? $curPhase)));
            if (getPhaseOrderServer($ph) < $minPhaseOrd) continue;
            $rawAiU = trim((string)($pr['bitacoraUrl'] ?? $pr['prompt'] ?? ''));
            $normAiU = function_exists('normalizeDriveUrlServer') ? normalizeDriveUrlServer($rawAiU) : $rawAiU;
            if ($normAiU !== '') {
                $uKey = $ph . '|' . $normAiU;
                if (isset($seenAiUrls[$uKey])) continue;
                $seenAiUrls[$uKey] = true;
            }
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

    // 5. Calidad documental / Entregables (CEO_03: 3 seguidos aprobados por el claustro >= 5 sin devolución)
    if (isset($active['CEO_03']) && !isset($co['achievements']['CEO_03'])) {
        $gradedDelivs = [];
        $grades = is_array($co['grades'] ?? null) ? $co['grades'] : [];
        foreach (($co['deliverables'] ?? []) as $dk => $dv) {
            if (!is_array($dv) || empty($dv['driveUrl'])) continue;
            $dkPhase = $docPhaseLookup[(string)$dk] ?? 'I';
            if (getPhaseOrderServer($dkPhase) < $minPhaseOrd) continue;
            $map = DELIVERABLE_TO_RUBRIC_MAP[$dk] ?? null;
            if (!$map) continue;
            [$subj, $critId] = $map;
            $sc = $grades[$subj]['scores'][$critId] ?? null;
            if ($sc === null || $sc === '' || !is_numeric($sc)) continue;
            $ts = parseMsTimestamp($dv['firstDeliveredAt'] ?? $dv['updatedAt'] ?? ($grades[$subj]['updatedAt'] ?? 0));
            $gradedDelivs[] = [
                'ts' => $ts,
                'score' => (float)$sc,
                'clean' => ((int)($dv['returnCount'] ?? 0) === 0 && empty($dv['returnByTeacher']))
            ];
        }
        usort($gradedDelivs, fn($a, $b) => $a['ts'] <=> $b['ts']);
        $streak = 0;
        $maxStreak = 0;
        foreach ($gradedDelivs as $gd) {
            if ($gd['clean'] && $gd['score'] >= 5.0) {
                $streak++;
                if ($streak > $maxStreak) $maxStreak = $streak;
            } else {
                $streak = 0;
            }
        }
        if ($maxStreak >= 3) $tryGrant('CEO_03', $curPhase, ['cleanApprovedStreak' => $maxStreak]);
    }

    // 6. Operaciones, B2B, I+D, HR y Eventos
    if (isset($active['OPS_02']) && !isset($co['achievements']['OPS_02'])) {
        $ordStreak = 0;
        foreach (array_reverse(is_array($co['orders'] ?? null) ? $co['orders'] : []) as $ord) {
            if (!is_array($ord)) continue;
            $st = strtoupper((string)($ord['status'] ?? ''));
            if (strpos($st, 'RECHAZ') !== false || strpos($st, 'CANCEL') !== false || strpos($st, 'DENEGAD') !== false) {
                $ordStreak = 0;
            } elseif ($st === 'EJECUTADO' || $st === 'ENTREGADO') {
                $ordStreak++;
                if ($ordStreak >= 5) break;
            }
        }
        if ($ordStreak >= 5) $tryGrant('OPS_02', $curPhase);
    }

    if (isset($active['TEC_03']) && !isset($co['achievements']['TEC_03'])) {
        foreach (($co['specialItemRequests'] ?? []) as $sr) {
            if (!is_array($sr)) continue;
            $st = strtoupper((string)($sr['status'] ?? ''));
            if ($st === 'APROBADO' || $st === 'APROBADA') {
                $tryGrant('TEC_03', $curPhase);
                break;
            }
        }
        if (!isset($co['achievements']['TEC_03'])) {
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
            $tEnd = parseMsTimestamp($hr['resolvedAt'] ?? $hr['updatedAt'] ?? 0);
            if ($st === 'RESUELTO' && $tStart > 0 && $tEnd >= $tStart && ($tEnd - $tStart) < (72 * 3600 * 1000)) {
                $tryGrant('CEO_02', $curPhase);
                break;
            }
        }
    }

    // 7. Ventanas horarias oficiales del servidor (Europe/Madrid) — acceso de alumno o acciones productivas reales
    $studentUsefulTriggers = [
        'STUDENT_LOGIN', 'REGISTER_AI_PROMPT', 'REVIEW_AI_PROMPT', 'CREATE_B2C_ORDER', 'APPROVE_B2C_ORDER', 'REJECT_B2C_ORDER',
        'EXECUTE_PURCHASE', 'EXECUTE_PHYSICAL_ORDER', 'RECORD_REAL_SPEND', 'UPDATE_CART', 'UPDATE_BOM',
        'SUBMIT_DELIVERABLE', 'CEO_REVIEW_DELIVERABLE', 'SIGN_CONTRACT',
        'UPDATE_MARKETING', 'APPROVE_MKT_CAMPAIGN', 'REJECT_MKT_CAMPAIGN',
        'SUBMIT_BRAND_PROPOSAL', 'ENDORSE_BRAND_PROPOSAL', 'RETURN_BRAND_PROPOSAL',
        'SAVE_FLIGHT_TEST', 'SUBMIT_HR_REPORT', 'REQUEST_LAUNCH_LICENSE',
        'REQUEST_NAME_CHANGE', 'VOTE_MOTION', 'REQUEST_SANCTION_WITHDRAWAL',
        'REQUEST_AUX_ROLE', 'CLAIM_B2B_OFFER', 'SUBMIT_SUGGESTION', 'READ_ORBITA'
    ];
    $isProductiveAction = in_array($triggerEvent, $studentUsefulTriggers, true)
        || ($triggerEvent === 'STATE_SYNC' && !empty($ctx['hasProductiveAction']));
    if (!empty($ctx['isStudentActor']) && $isProductiveAction) {
        $hour = (int)$madridNow->format('G');
        $dow = (int)$madridNow->format('N'); // 6=Sab, 7=Dom
        if (($hour >= 20 && $hour <= 23) || $dow >= 6) {
            $tryGrant('SEC_05', $curPhase, ['madridTime' => $madridNow->format('Y-m-d H:i')]);
        }
        if ($hour >= 6 && $hour < 8) {
            $tryGrant('SEC_06', $curPhase, ['madridTime' => $madridNow->format('Y-m-d H:i')]);
        }
    }

    // 7b. Logros del Índice Energético Brent (FIN_01 y SEC_03)
    $brentInfoEval = getEffectiveBrentMultiplierServer($state, $co, $cid);
    if (!empty($brentInfoEval['active'])) {
        foreach (($co['orders'] ?? []) as $bOrd) {
            if (!is_array($bOrd) || ($bOrd['type'] ?? '') !== 'B2C_ORDER') continue;
            if (array_key_exists('brentEligible', $bOrd) && empty($bOrd['brentEligible'])) continue;
            $bSt = strtoupper((string)($bOrd['status'] ?? ''));
            if (!in_array($bSt, ['APROBADO_FINANZAS', 'EJECUTADO', 'ENTREGADO'], true)) continue;
            $savPct = (float)($bOrd['brentSavingsVsMaxPct'] ?? 0);
            $histCnt = (int)($bOrd['brentHistoryCount'] ?? 0);
            $ordMode = (($bOrd['brentMode'] ?? $brentInfoEval['mode']) === 'full') ? 'full' : 'capped15';
            $finThreshold = ($ordMode === 'capped15') ? 10.0 : 15.0;
            if (isset($active['FIN_01']) && !isset($co['achievements']['FIN_01']) && $histCnt >= 2 && $savPct >= $finThreshold) {
                $tryGrant('FIN_01', $curPhase, ['savingsPct' => $savPct, 'mode' => $ordMode]);
            }
            if (isset($active['SEC_03']) && !isset($co['achievements']['SEC_03']) && $histCnt >= 3 && !empty($bOrd['brentAtPhaseMin'])) {
                $tryGrant('SEC_03', $curPhase, ['usd' => $bOrd['brentUsd'] ?? null]);
            }
        }
    }

    // 7c. Medallas de rol retroactivas (MKT_05, TEC_04, OPS_04, FIN_03, FIN_04)
    $phaseOrderMap = ['I' => 1, 'II' => 2, 'III' => 3, 'IV' => 4, 'V' => 5];
    $curPhaseOrd = $phaseOrderMap[$curPhase] ?? 1;
    $verifiedFlightsTotal = 0;
    foreach ($flights as $ftTot) {
        if (is_array($ftTot) && !empty($ftTot['verified'])) {
            $verifiedFlightsTotal++;
        }
    }

    // MKT_05: Identidad Estelar (entrega 1A. Marca de diciembre + logo y eslogan oficiales asignados)
    if (isset($active['MKT_05']) && !isset($co['achievements']['MKT_05'])) {
        $brandDecDv = $co['deliverables']['brandIdentity_dec'] ?? null;
        $hasBrandDecDelivered = is_array($brandDecDv)
            && !empty($brandDecDv['driveUrl'])
            && isValidDriveUrlServer((string)$brandDecDv['driveUrl'])
            && (($brandDecDv['status'] ?? '') === 'DELIVERED_TO_TEACHER');
        $hasOfficialLogo = trim((string)($co['logo'] ?? '')) !== '';
        $hasOfficialSlogan = trim((string)($co['slogan'] ?? '')) !== '';
        $brandAppStatus = strtoupper(trim((string)($co['brandApproval']['status'] ?? '')));
        if ($hasBrandDecDelivered && $hasOfficialLogo && $hasOfficialSlogan && $brandAppStatus !== 'RECHAZADO') {
            $tryGrant('MKT_05', $curPhase);
        }
    }

    // TEC_04: Plano Maestro (Informe Técnico Preliminar >= 7,5 sin devoluciones + Licencia AESA aprobada)
    if (isset($active['TEC_04']) && !isset($co['achievements']['TEC_04'])) {
        $prelimDv = $co['deliverables']['preliminaryReport'] ?? null;
        $prelimScore = $co['grades']['FYQ']['scores']['c1'] ?? null;
        $prelimClean = is_array($prelimDv)
            && !empty($prelimDv['driveUrl'])
            && isValidDriveUrlServer((string)$prelimDv['driveUrl'])
            && ((int)($prelimDv['returnCount'] ?? 0) === 0 && empty($prelimDv['returnByTeacher']));
        $aesaSt = strtoupper(trim((string)($co['launchLicense']['status'] ?? '')));
        if ($prelimClean
            && $prelimScore !== null
            && $prelimScore !== ''
            && is_numeric($prelimScore)
            && (float)$prelimScore >= 7.5
            && in_array($aesaSt, ['APROBADA', 'APROBADO'], true)
        ) {
            $tryGrant('TEC_04', $curPhase, ['prelimScore' => (float)$prelimScore]);
        }
    }

    // OPS_04: Diario de Hangar (>= 3 entradas en Hoja de Taller DOC_10 + >= 1 vuelo verificado)
    if (isset($active['OPS_04']) && !isset($co['achievements']['OPS_04'])) {
        $hojaDvOps = $co['deliverables']['hoja_taller_fyq'] ?? null;
        $hojaHistCountOps = is_array($hojaDvOps['history'] ?? null) ? count($hojaDvOps['history']) : 0;
        if ($hojaHistCountOps >= 3 && $verifiedFlightsTotal >= 1) {
            $tryGrant('OPS_04', $curPhase, [
                'workshopEntries' => $hojaHistCountOps,
                'verifiedFlights' => $verifiedFlightsTotal
            ]);
        }
    }

    // FIN_03: Cuentas Claras (2 entregables seguidos de Economía >= 7,5 sin devoluciones)
    if (isset($active['FIN_03']) && !isset($co['achievements']['FIN_03'])) {
        $ecoSeq = ['budgetInitial' => 'c2', 'budgetPostProto' => 'c4', 'balanceSheet' => 'c3', 'incomeStatement' => 'c5'];
        $ecoScores = is_array($co['grades']['ECO']['scores'] ?? null) ? $co['grades']['ECO']['scores'] : [];
        $ecoStreak = 0;
        $ecoMaxStreak = 0;
        foreach ($ecoSeq as $ecoDk => $ecoCrit) {
            $ecoDv = $co['deliverables'][$ecoDk] ?? null;
            if (!is_array($ecoDv) || empty($ecoDv['driveUrl']) || !isValidDriveUrlServer((string)$ecoDv['driveUrl'])) {
                continue;
            }
            $ecoSc = $ecoScores[$ecoCrit] ?? null;
            if ($ecoSc === null || $ecoSc === '' || !is_numeric($ecoSc)) {
                continue;
            }
            $ecoClean = ((int)($ecoDv['returnCount'] ?? 0) === 0 && empty($ecoDv['returnByTeacher']));
            if ($ecoClean && (float)$ecoSc >= 7.5) {
                $ecoStreak++;
                if ($ecoStreak > $ecoMaxStreak) $ecoMaxStreak = $ecoStreak;
            } else {
                $ecoStreak = 0;
            }
        }
        if ($ecoMaxStreak >= 2) {
            $tryGrant('FIN_03', $curPhase, ['cleanEcoStreak' => $ecoMaxStreak]);
        }
    }

    // FIN_04: Reserva Estratégica (Fase III+ con >= 2 vuelos verificados y liquidez >= 1.200 €v)
    if (isset($active['FIN_04']) && !isset($co['achievements']['FIN_04']) && $curPhaseOrd >= 3 && $verifiedFlightsTotal >= 2) {
        if (function_exists('recalculateCompanyBalanceServer')) {
            $coBalance = recalculateCompanyBalanceServer($co);
        } else {
            $initBal = (isset($co['initialBalance']) && is_numeric($co['initialBalance'])) ? (float)$co['initialBalance'] : 2400.0;
            $delTxSet = array_flip(array_map('strval', is_array($co['deletedLedgerTxIds'] ?? null) ? $co['deletedLedgerTxIds'] : []));
            $seenTxIds = [];
            $deltaSum = 0.0;
            foreach ((is_array($co['ledger'] ?? null) ? $co['ledger'] : []) as $txRow) {
                if (!is_array($txRow)) continue;
                $txId = (string)($txRow['id'] ?? $txRow['tx_id'] ?? '');
                if ($txId !== '') {
                    if (isset($delTxSet[$txId]) || isset($seenTxIds[$txId])) continue;
                    $seenTxIds[$txId] = true;
                }
                $deltaSum += (float)($txRow['delta'] ?? 0);
            }
            $coBalance = round($initBal + $deltaSum, 2);
        }
        if ($coBalance >= 1200.0) {
            $tryGrant('FIN_04', $curPhase, [
                'balanceEurV' => round($coBalance, 2),
                'verifiedFlights' => $verifiedFlightsTotal
            ]);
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
    $phaseDocsMap = getDeliverablesPhaseMapServer($state);
    $nonRevokedSanctions = 0;
    $revSancIds = array_flip(is_array($co['revokedSanctionIds'] ?? null) ? array_map('strval', $co['revokedSanctionIds']) : []);
    foreach (($co['sanctions'] ?? []) as $sanc) {
        if (!is_array($sanc)) continue;
        $sid = (string)($sanc['id'] ?? '');
        if (!empty($sanc['revoked']) || ($sid !== '' && isset($revSancIds[$sid]))) continue;
        $nonRevokedSanctions++;
    }
    if (isset($active['CEO_01']) && $nonRevokedSanctions === 0) {
        $deadlinesCfg = is_array($state['config']['deadlines'] ?? null) ? $state['config']['deadlines'] : [];
        $schedCfg = is_array($state['config']['deliverableSchedule'] ?? null) ? $state['config']['deliverableSchedule'] : [];
        foreach (['II', 'III', 'IV'] as $checkPh) {
            if (getPhaseOrderServer($checkPh) < $minPhaseOrd) continue;
            if ($curPhaseOrd <= ($phaseOrderMap[$checkPh] ?? 99)) continue;
            $docsList = $phaseDocsMap[$checkPh] ?? [];
            if (empty($docsList)) continue;
            $allOnTime = true;
            foreach ($docsList as $dk) {
                $dv = $co['deliverables'][$dk] ?? null;
                if (!is_array($dv) || empty($dv['driveUrl']) || ($dv['status'] ?? '') !== 'DELIVERED_TO_TEACHER') {
                    $allOnTime = false;
                    break;
                }
                $dlStr = (string)($schedCfg[$dk]['deadline'] ?? $deadlinesCfg[$dk] ?? '');
                if ($dlStr !== '' && !empty($dv['firstDeliveredAt'])) {
                    $dlMs = function_exists('parseMadridDeadlineMsServer') ? parseMadridDeadlineMsServer($dlStr) : parseMsTimestamp($dlStr);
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
        $f123Docs = array_merge($phaseDocsMap['I'] ?? [], $phaseDocsMap['II'] ?? [], $phaseDocsMap['III'] ?? []);
        $allF123Ok = !empty($f123Docs);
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
        $f2StartStr = (string)($state['config']['phaseDeadlines']['II']['openDate'] ?? '2026-12-15T00:00:00+01:00');
        $f2StartMs = parseMsTimestamp($f2StartStr);
        $manualCurPh = strtoupper(trim((string)($state['config']['currentPhase'] ?? '')));
        $manualCurPhTs = (int)($state['config']['currentPhaseUpdatedAt'] ?? 0);
        if ($manualCurPh === 'II' && $manualCurPhTs > 0 && ($f2StartMs <= 0 || $manualCurPhTs < $f2StartMs)) {
            $f2StartMs = $manualCurPhTs;
        }
        if ($f2StartMs > 0) {
            $f2EndMs = $f2StartMs + (48 * 3600 * 1000);
            $rolesLogin = is_array($co['loginStats']['roles'] ?? null) ? $co['loginStats']['roles'] : [];
            $allFiveActive = true;
            foreach (['CEO', 'TECNICO', 'FINANZAS', 'MARKETING', 'OPERACIONES_IA'] as $reqRole) {
                $rInfo = $rolesLogin[$reqRole] ?? null;
                $rFirstF2 = (is_array($rInfo) && is_array($rInfo['firstLoginByPhase'] ?? null))
                    ? parseMsTimestamp($rInfo['firstLoginByPhase']['II'] ?? 0)
                    : 0;
                $rFallback = ($rFirstF2 <= 0 && is_array($rInfo))
                    ? parseMsTimestamp($rInfo['firstLogin'] ?? $rInfo['lastLogin'] ?? 0)
                    : 0;
                $rCheckMs = $rFirstF2 > 0 ? $rFirstF2 : $rFallback;
                if (!$rInfo || (int)($rInfo['count'] ?? 0) <= 0 || $rCheckMs < $f2StartMs || $rCheckMs > $f2EndMs) {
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
        'modifiedCompanyIds' => array_keys($modifiedCos),
        'recordHistoryChanged' => $recordHistoryChanged
    ];
}

function getRubricDefaultsServer(): array {
    return [
        'globalWeights' => ['FYQ' => 0.25, 'LYE' => 0.40, 'LEN' => 0.15, 'ECO' => 0.10, 'MAT' => 0.05, 'ING' => 0.05],
        'criteria' => [
            'FYQ' => ['c1' => 0.10, 'c_ws' => 0.10, 'c2' => 0.30, 'c3' => 0.30, 'c4' => 0.10, 'c5' => 0.10],
            'ECO' => ['c2' => 0.25, 'c4' => 0.25, 'c3' => 0.25, 'c5' => 0.25],
            'LYE' => ['c1' => 0.10, 'c2' => 0.10, 'c3' => 0.25, 'c4' => 0.15, 'c5' => 0.10, 'c6' => 0.10, 'c7' => 0.20],
            'LEN' => ['c1' => 0.50, 'c2' => 0.40, 'c3' => 0.025, 'c4' => 0.025, 'c5' => 0.025, 'c6' => 0.025],
            'MAT' => ['c1' => 0.25, 'c2' => 0.25, 'c3' => 0.25, 'c4' => 0.25],
            'ING' => ['c1' => 0.70, 'c2' => 0.30]
        ]
    ];
}

function computeCompanyAcademicSummaryServer(array $co, array $state): array {
    $defs = getRubricDefaultsServer();
    $cfgWeights = is_array($state['config']['subjectWeights'] ?? null) ? $state['config']['subjectWeights'] : [];
    $cfgRubrics = is_array($state['config']['subjectRubrics'] ?? null) ? $state['config']['subjectRubrics'] : [];
    $grades = is_array($co['grades'] ?? null) ? $co['grades'] : [];

    $bySubject = [];
    $totalWeighted = 0.0;
    $totalSubjWeight = 0.0;
    $evaluatedCount = 0;

    foreach ($defs['globalWeights'] as $subj => $defW) {
        $g = $grades[$subj] ?? null;
        if (!is_array($g)) continue;

        $critWeights = $defs['criteria'][$subj] ?? [];
        if (isset($cfgRubrics[$subj]['criteria']) && is_array($cfgRubrics[$subj]['criteria'])) {
            $customMap = [];
            foreach ($cfgRubrics[$subj]['criteria'] as $cItem) {
                if (is_array($cItem) && !empty($cItem['id']) && is_numeric($cItem['weight'] ?? null)) {
                    $customMap[(string)$cItem['id']] = (float)$cItem['weight'];
                }
            }
            if (count($customMap) > 0) $critWeights = $customMap;
        }

        $scores = is_array($g['scores'] ?? null) ? $g['scores'] : [];
        $evalSum = 0.0;
        $evalW = 0.0;
        foreach ($scores as $critId => $rawSc) {
            if ($rawSc === null || $rawSc === '' || !is_numeric($rawSc)) continue;
            $w = (float)($critWeights[(string)$critId] ?? 0.0);
            if ($w <= 0.0) continue;
            $sc = max(0.0, min(10.0, (float)$rawSc));
            $evalSum += ($sc * $w);
            $evalW += $w;
        }

        $subjScore = null;
        if ($evalW > 0.0) {
            $subjScore = max(0.0, min(10.0, $evalSum / $evalW));
        } elseif (isset($g['final']) && is_numeric($g['final']) && (float)$g['final'] > 0.0) {
            $subjScore = max(0.0, min(10.0, (float)$g['final']));
        }

        if ($subjScore !== null) {
            $bySubject[$subj] = round($subjScore, 2);
            $evaluatedCount++;
            $sw = (isset($cfgWeights[$subj]) && is_numeric($cfgWeights[$subj]) && (float)$cfgWeights[$subj] > 0)
                ? (float)$cfgWeights[$subj]
                : (float)$defW;
            $totalWeighted += ($subjScore * $sw);
            $totalSubjWeight += $sw;
        }
    }

    $avg10 = $totalSubjWeight > 0.0 ? ($totalWeighted / $totalSubjWeight) : 0.0;
    return [
        'avg10' => round($avg10, 2),
        'ratio' => max(0.0, min(1.0, $avg10 / 10.0)),
        'evaluatedSubjects' => $evaluatedCount,
        'bySubject' => $bySubject
    ];
}

function computeTierFromIgeAndBarsServer(float $ige, array $bars): array {
    $minBar = min(
        (int)($bars['CEO'] ?? 0),
        (int)($bars['TEC'] ?? 0),
        (int)($bars['FIN'] ?? 0),
        (int)($bars['OPS'] ?? 0),
        (int)($bars['MKT'] ?? 0)
    );
    $tier = 1;
    $tierKey = 'ACERO';
    $tierLabel = 'ACERO';
    if ($ige >= 86.0 && $minBar >= 72) {
        $tier = 4;
        $tierKey = 'ELITE';
        $tierLabel = 'ÉLITE';
    } elseif ($ige >= 72.0 && $minBar >= 58) {
        $tier = 3;
        $tierKey = 'ORO';
        $tierLabel = 'ORO';
    } elseif ($ige >= 55.0 && $minBar >= 45) {
        $tier = 2;
        $tierKey = 'CIAN';
        $tierLabel = 'CIAN';
    }

    $blockedByDept = null;
    $targetThreshold = null;
    $targetTierLabel = null;
    if ($tier < 4 && $ige >= 86.0 && $minBar < 72) {
        $targetThreshold = 72;
        $targetTierLabel = 'ÉLITE';
    } elseif ($tier < 3 && $ige >= 72.0 && $minBar < 58) {
        $targetThreshold = 58;
        $targetTierLabel = 'ORO';
    } elseif ($tier < 2 && $ige >= 55.0 && $minBar < 45) {
        $targetThreshold = 45;
        $targetTierLabel = 'CIAN';
    }
    if ($targetThreshold !== null) {
        $laggards = [];
        foreach (['CEO', 'TEC', 'FIN', 'OPS', 'MKT'] as $dk) {
            if ((int)($bars[$dk] ?? 0) < $targetThreshold) {
                $laggards[] = $dk;
            }
        }
        if (count($laggards) > 0) {
            $blockedByDept = [
                'targetTier' => $targetTierLabel,
                'requiredBar' => $targetThreshold,
                'depts' => $laggards
            ];
        }
    }

    return [
        'tier' => $tier,
        'tierKey' => $tierKey,
        'tierLabel' => $tierLabel,
        'minBar' => $minBar,
        'blockedByDept' => $blockedByDept
    ];
}

function computeAllCardMetricsServer(\PDO $pdo, array $state): array {
    $companies = is_array($state['companies'] ?? null) ? $state['companies'] : [];
    if (count($companies) === 0) return [];

    $curPhase = getCurrentPhaseServer($state);
    $phaseOrderMap = ['I' => 1, 'II' => 2, 'III' => 3, 'IV' => 4, 'V' => 5];
    $curPhaseOrd = $phaseOrderMap[$curPhase] ?? 1;

    // 1. Lecturas reales en Órbita por empresa desde SQLite
    $orbitaReadsByCo = [];
    try {
        $stmtReads = $pdo->query("SELECT company_id, COUNT(DISTINCT article_id) AS cnt FROM orbita_reads GROUP BY company_id");
        if ($stmtReads) {
            foreach ($stmtReads->fetchAll(\PDO::FETCH_ASSOC) as $r) {
                $orbitaReadsByCo[(string)$r['company_id']] = (int)$r['cnt'];
            }
        }
    } catch (\Throwable $e) {
        $orbitaReadsByCo = [];
    }

    // 2. Máximos globales de la promoción (excluyendo TEST)
    $promoMaxE = 0.0;
    $promoMaxH = 0.0;
    $flightStatsByCo = [];
    foreach ($companies as $cid => $co) {
        if (!is_array($co)) continue;
        $cidStr = (string)$cid;
        $bomFloor = calculateBomCostServer($co);
        $bestE = 0.0;
        $maxH = 0.0;
        $verifiedVideoCount = 0;
        $pendingVideoCount = 0;
        foreach (($co['flightTests'] ?? []) as $ft) {
            if (!is_array($ft)) continue;
            $vUrl = trim((string)($ft['videoUrl'] ?? ''));
            if ($vUrl === '' || !isValidDriveUrlServer($vUrl)) continue;
            if (empty($ft['verified'])) {
                $pendingVideoCount++;
                continue;
            }
            $verifiedVideoCount++;
            $h = (float)($ft['heightVerifiedMm'] ?? $ft['heightMm'] ?? ($ft['height'] ?? 0));
            $verC = (float)($ft['costVerifiedEurV'] ?? 0);
            $c = ($verC > 0.0) ? $verC : max((float)($ft['costEurV'] ?? 0), $bomFloor);
            $eVal = $c > 0.0 ? ($h / $c) : (float)($ft['efficiency'] ?? 0);
            if ($h > $maxH) $maxH = $h;
            if ($eVal > $bestE) $bestE = $eVal;
        }
        $flightStatsByCo[$cidStr] = [
            'bestE' => $bestE,
            'maxH' => $maxH,
            'verifiedVideoCount' => $verifiedVideoCount,
            'pendingVideoCount' => $pendingVideoCount,
            'bomFloor' => $bomFloor
        ];
        if (!isTestCompanyArr($co, $cidStr)) {
            if ($bestE > $promoMaxE) $promoMaxE = $bestE;
            if ($maxH > $promoMaxH) $promoMaxH = $maxH;
        }
    }

    // 3. Operaciones B2B completadas por empresa (y compradores B2B completados + gasto)
    $b2bCountByCo = [];
    $b2bBuyerCountByCo = [];
    $b2bBuyerSpendByCo = [];
    foreach (($state['b2bContracts'] ?? []) as $bc) {
        if (!is_array($bc)) continue;
        $st = strtoupper((string)($bc['status'] ?? ''));
        if (!in_array($st, ['APROBADO', 'EJECUTADO', 'VENDIDO', 'COMPLETADO'], true)) continue;
        $seller = (string)($bc['sellerCoId'] ?? '');
        $buyer = (string)($bc['buyerCoId'] ?? '');
        $b2bPrice = max(0.0, (float)($bc['price'] ?? 0));
        if ($seller !== '') $b2bCountByCo[$seller] = ($b2bCountByCo[$seller] ?? 0) + 1;
        if ($buyer !== '') {
            if ($buyer !== $seller) $b2bCountByCo[$buyer] = ($b2bCountByCo[$buyer] ?? 0) + 1;
            $b2bBuyerCountByCo[$buyer] = ($b2bBuyerCountByCo[$buyer] ?? 0) + 1;
            $b2bBuyerSpendByCo[$buyer] = ($b2bBuyerSpendByCo[$buyer] ?? 0.0) + $b2bPrice;
        }
    }

    // 4. Noticias publicadas en Órbita vinculadas por empresa
    $newsPubByCo = [];
    foreach (($state['news'] ?? []) as $nItem) {
        if (!is_array($nItem)) continue;
        if (strtoupper((string)($nItem['status'] ?? 'PUBLISHED')) !== 'PUBLISHED') continue;
        $ncid = trim((string)($nItem['companyId'] ?? ($nItem['coId'] ?? '')));
        if ($ncid !== '') $newsPubByCo[$ncid] = ($newsPubByCo[$ncid] ?? 0) + 1;
    }

    // Pesos de Liga (25/20/20/15/20) y sanciones
    $lw = is_array($state['config']['leagueWeights'] ?? null) ? $state['config']['leagueWeights'] : [];
    $wTech = (float)($lw['tech'] ?? 25);
    $wEcon = (float)($lw['econ'] ?? 20);
    $wAcad = (float)($lw['academic'] ?? 20);
    $wBrand = (float)($lw['brand'] ?? 15);
    $wCult = (float)($lw['culture'] ?? 20);
    $sanctionCap = (float)($lw['sanctionCap'] ?? 15);

    $sponsorPtsMap = ['ORO' => 100.0, 'PLATA' => 80.0, 'BRONCE' => 55.0, 'COBRE' => 35.0, 'COLABORADOR' => 20.0];
    $phaseDocsMap = getDeliverablesPhaseMapServer($state);
    $deadlinesCfg = is_array($state['config']['deadlines'] ?? null) ? $state['config']['deadlines'] : [];
    $schedCfg = is_array($state['config']['deliverableSchedule'] ?? null) ? $state['config']['deliverableSchedule'] : [];
    $achCatalog = getAchievementCatalogServer();

    $out = [];
    $promoSortList = [];

    foreach ($companies as $cid => $co) {
        if (!is_array($co)) continue;
        $cidStr = (string)$cid;
        $isTest = isTestCompanyArr($co, $cidStr);

        // --- Técnico ---
        $fs = $flightStatsByCo[$cidStr] ?? ['bestE' => 0.0, 'maxH' => 0.0, 'verifiedVideoCount' => 0, 'pendingVideoCount' => 0, 'bomFloor' => 0.0];
        $eRatio = ($promoMaxE > 0.0) ? min(1.0, $fs['bestE'] / $promoMaxE) : 0.0;
        $hRatio = ($promoMaxH > 0.0) ? min(1.0, $fs['maxH'] / $promoMaxH) : 0.0;
        $prelimDv = $co['deliverables']['preliminaryReport'] ?? null;
        $hasPrelim = is_array($prelimDv) && !empty($prelimDv['driveUrl']) && ($prelimDv['status'] ?? '') === 'DELIVERED_TO_TEACHER';
        $hojaDv = $co['deliverables']['hoja_taller_fyq'] ?? null;
        $hojaHistCount = is_array($hojaDv['history'] ?? null) ? count($hojaDv['history']) : 0;
        $hasHojaOrBom = ((float)($fs['bomFloor'] ?? 0.0) > 0.0) || ($hojaHistCount > 0) || (is_array($hojaDv) && !empty($hojaDv['driveUrl']) && ($hojaDv['status'] ?? '') === 'DELIVERED_TO_TEACHER');
        $hasAnyVideoFlight = (($fs['verifiedVideoCount'] ?? 0) + ($fs['pendingVideoCount'] ?? 0)) > 0;
        $tecEarlyRatio = min(1.0, ($hasPrelim ? 0.35 : 0.0) + ($hasHojaOrBom ? 0.35 : 0.0) + ($hasAnyVideoFlight ? 0.30 : 0.0));
        $tecVideoRatio = min(1.0, (($fs['verifiedVideoCount'] ?? 0) + (0.35 * ($fs['pendingVideoCount'] ?? 0))) / 3.0);
        $techRatio = min(1.0, (0.58 * $hRatio) + (0.32 * $eRatio) + (0.10 * $tecEarlyRatio));

        // --- Económico ---
        $completedContracts = 0;
        $signedContracts = 0;
        $failedContractPenalties = [];
        $failedContractItems = [];
        foreach (($co['contracts'] ?? []) as $cPh => $cData) {
            if (!is_array($cData)) continue;
            $cSt = strtoupper((string)($cData['status'] ?? ''));
            if ($cSt === 'CUMPLIDO') $completedContracts++;
            elseif ($cSt === 'EN_CURSO') $signedContracts++;
            elseif ($cSt === 'NO_CUMPLIDO') {
                $fAmt = abs((float)($cData['penalty'] ?? 0));
                $failedContractPenalties[] = $fAmt;
                $failedContractItems[] = ['phase' => (string)$cPh, 'amount' => $fAmt];
            }
        }
        $contractsDenom = 4;
        $contractsRatio = min(1.0, ($completedContracts + (0.35 * $signedContracts)) / 4.0);
        $spKey = strtoupper(trim((string)($co['sponsorAwarded'] ?? ($co['sponsorData']['tier'] ?? ''))));
        $sponsorRatio = ($sponsorPtsMap[$spKey] ?? 0.0) / 100.0;
        $bal = (float)($co['balance'] ?? 0);
        $approvedPurchasesCount = (int)($b2bBuyerCountByCo[$cidStr] ?? 0);
        $approvedSpendEurV = (float)($b2bBuyerSpendByCo[$cidStr] ?? 0.0);
        foreach (($co['orders'] ?? []) as $ordCheck) {
            if (!is_array($ordCheck)) continue;
            if (strtoupper(trim((string)($ordCheck['type'] ?? ''))) === 'B2B_BUY_REQUEST') continue;
            $oSt = strtoupper((string)($ordCheck['status'] ?? ''));
            if (in_array($oSt, ['APROBADO_FINANZAS', 'EJECUTADO', 'ENTREGADO', 'APROBADO', 'COMPLETADO'], true)) {
                $approvedPurchasesCount++;
                $approvedSpendEurV += max(
                    0.0,
                    (float)($ordCheck['total'] ?? 0),
                    (float)($ordCheck['totalEurV'] ?? 0),
                    (float)($ordCheck['cost'] ?? 0)
                );
            }
        }
        $activeMktCampaigns = 0;
        $mktSubmittedCnt = 0;
        $mktSum = 0.0;
        $mktCnt = 0;
        foreach (($co['marketingCampaigns'] ?? []) as $mc) {
            if (!is_array($mc)) continue;
            $mcSt = strtoupper(trim((string)($mc['status'] ?? '')));
            if ($mcSt === 'ACTIVO') {
                $activeMktCampaigns++;
                $approvedPurchasesCount++;
                $approvedSpendEurV += max(0.0, (float)($mc['price'] ?? ($mc['cost'] ?? 0)));
            }
            foreach (($mc['executedActions'] ?? []) as $act) {
                if (!is_array($act)) continue;
                $actSt = strtoupper(trim((string)($act['status'] ?? 'VALIDADO_CEO')));
                if (!in_array($actSt, ['VALIDADO_CEO', 'APROBADO_DOCENTE'], true)) continue;
                $mktSubmittedCnt++;
                if (isset($act['teacherScore']) && is_numeric($act['teacherScore'])) {
                    $mktSum += max(0.0, min(10.0, (float)$act['teacherScore']));
                    $mktCnt++;
                }
            }
        }
        $hasFirstPurchase = ($approvedPurchasesCount > 0);
        $purchaseActivityFactor = min(1.0, max($approvedPurchasesCount / 3.0, $approvedSpendEurV / 300.0));
        $effectiveCapital = ($bal > 0.0) ? ($bal + (0.60 * min(600.0, $approvedSpendEurV))) : 0.0;
        $liquidityRatio = ($hasFirstPurchase && $bal > 0.0) ? (min(1.0, $effectiveCapital / 1000.0) * $purchaseActivityFactor) : 0.0;
        $econRatio = min(1.0, (0.40 * $contractsRatio) + (0.35 * $sponsorRatio) + (0.25 * $liquidityRatio));

        // --- Académico ---
        $acad = computeCompanyAcademicSummaryServer($co, $state);
        $acadRatio = $acad['ratio'];

        // --- Marca y Comunicación ---
        $mktCampStep = $activeMktCampaigns >= 2 ? 0.20 : ($activeMktCampaigns === 1 ? 0.15 : 0.0);
        $mktExecStep = 0.25 * min(1.0, $mktSubmittedCnt / 3.0);
        $mktGradeStep = $mktCnt > 0 ? (0.55 * (($mktSum / $mktCnt) / 10.0)) : 0.0;
        $mktActionRatio = min(1.0, $mktCampStep + $mktExecStep + $mktGradeStep);
        $prPubCount = $newsPubByCo[$cidStr] ?? 0;
        if ($prPubCount === 0 && !empty($co['pressReleases']) && is_array($co['pressReleases'])) {
            foreach ($co['pressReleases'] as $prVal) {
                if (is_array($prVal) && ($prVal['status'] ?? '') === 'PUBLISHED') $prPubCount++;
            }
        }
        $orbitaPubRatio = min(1.0, $prPubCount / 2.0);
        $readsCnt = $orbitaReadsByCo[$cidStr] ?? 0;
        $orbitaReadsRatio = min(1.0, $readsCnt / 10.0);
        $mktBrandReady = (!empty(trim((string)($co['slogan'] ?? ''))) ? 0.5 : 0.0) + (!empty(trim((string)($co['logo'] ?? ''))) ? 0.5 : 0.0);
        $brandRatio = min(1.0, ((7.0 / 15.0) * $mktActionRatio) + ((3.5 / 15.0) * $orbitaPubRatio) + ((2.5 / 15.0) * $orbitaReadsRatio) + ((2.0 / 15.0) * $mktBrandReady));

        // --- Cultura e Innovación ---
        $medalsOn = isFeatureEnabledServer('medals', $state, $co, $cidStr);
        $activeDef = getActiveAchievementCodesServer($state, $co, $cidStr);
        $activeTotal = count($activeDef);
        $medalsCount = $medalsOn ? countActiveAchievementsForCompanyServer($state, $co, $cidStr) : 0;
        $medalsRatio = ($medalsOn && $activeTotal > 0) ? min(1.0, $medalsCount / $activeTotal) : 0.0;

        $onTimeCount = 0;
        $deliveredCount = 0;
        foreach (['I', 'II', 'III', 'IV'] as $dPh) {
            if (($phaseOrderMap[$dPh] ?? 9) > $curPhaseOrd) continue;
            foreach (($phaseDocsMap[$dPh] ?? []) as $dk) {
                $dv = $co['deliverables'][$dk] ?? null;
                if (!is_array($dv) || empty($dv['driveUrl']) || ($dv['status'] ?? '') !== 'DELIVERED_TO_TEACHER') continue;
                $deliveredCount++;
                $dlStr = (string)($schedCfg[$dk]['deadline'] ?? $deadlinesCfg[$dk] ?? '');
                if ($dlStr === '' || empty($dv['firstDeliveredAt'])) {
                    $onTimeCount++;
                } else {
                    $dlMs = function_exists('parseMadridDeadlineMsServer') ? parseMadridDeadlineMsServer($dlStr) : parseMsTimestamp($dlStr);
                    $fdMs = parseMsTimestamp($dv['firstDeliveredAt']);
                    if ($dlMs <= 0 || $fdMs <= $dlMs) $onTimeCount++;
                }
            }
        }
        $rawPunctuality = $deliveredCount > 0 ? ($onTimeCount / $deliveredCount) : 0.0;
        $punctualityCoverage = min(1.0, $deliveredCount / 14.0);
        $punctualityRatio = $rawPunctuality * $punctualityCoverage;

        $validAiCount = 0;
        $seenIgeAiUrls = [];
        foreach (($co['aiPrompts'] ?? []) as $pr) {
            if (!is_array($pr) || ($pr['status'] ?? '') !== 'APROBADO') continue;
            $rawAiU = trim((string)($pr['bitacoraUrl'] ?? $pr['prompt'] ?? ''));
            $normAiU = function_exists('normalizeDriveUrlServer') ? normalizeDriveUrlServer($rawAiU) : $rawAiU;
            if ($normAiU !== '') {
                if (isset($seenIgeAiUrls[$normAiU])) continue;
                $seenIgeAiUrls[$normAiU] = true;
            }
            $validAiCount++;
        }
        $aiRatio = min(1.0, $validAiCount / 10.0);

        $b2bOps = $b2bCountByCo[$cidStr] ?? 0;
        $b2bCurve = [0.0, 0.50, 0.80, 1.0];
        $b2bRatio = $b2bCurve[min(3, $b2bOps)];

        // Órdenes gestionadas (APROBADO_FINANZAS = 50% en tránsito; EJECUTADO/ENTREGADO = 100%)
        $ordersTotal = 0;
        $ordersClean = 0;
        $ordersApprovedPending = 0;
        foreach (($co['orders'] ?? []) as $ord) {
            if (!is_array($ord)) continue;
            $st = strtoupper((string)($ord['status'] ?? ''));
            $ordersTotal++;
            if ($st === 'EJECUTADO' || $st === 'ENTREGADO') {
                $ordersClean++;
            } elseif ($st === 'APROBADO_FINANZAS' || $st === 'APROBADO_DOCENTE') {
                $ordersApprovedPending++;
            }
        }
        $ordersWeighted = $ordersClean + (0.50 * $ordersApprovedPending);
        $rawOrdersClean = $ordersTotal > 0 ? ($ordersWeighted / $ordersTotal) : 0.0;
        $ordersRatio = min(1.0, $rawOrdersClean * min(1.0, $ordersWeighted / 6.0));

        // Hoja de Taller (DOC_10)
        $hojaDelivered = is_array($hojaDv) && !empty($hojaDv['driveUrl']) && ($hojaDv['status'] ?? '') === 'DELIVERED_TO_TEACHER';
        $hojaHasDrive = is_array($hojaDv) && !empty($hojaDv['driveUrl']);
        $workshopRatio = ($hojaDelivered || $hojaHistCount >= 2) ? 1.0 : (($hojaHistCount >= 1 || $hojaHasDrive) ? 0.50 : 0.0);
        $opsWorkshopRatio = min(1.0, (0.65 * $ordersRatio) + (0.35 * $workshopRatio));

        $cultureRatio = min(1.0, (0.35 * $medalsRatio) + (0.22 * $punctualityRatio) + (0.18 * $aiRatio) + (0.15 * $opsWorkshopRatio) + (0.10 * $b2bRatio));

        // --- Sanciones AEE + Contratos NO_CUMPLIDO mapeados por importe ---
        $penaltyPts = 0.0;
        $sanctionsCount = 0;
        $penaltyItems = [];
        $revSancIds = array_flip(is_array($co['revokedSanctionIds'] ?? null) ? array_map('strval', $co['revokedSanctionIds']) : []);
        foreach (($co['sanctions'] ?? []) as $sanc) {
            if (!is_array($sanc)) continue;
            $sid = (string)($sanc['id'] ?? '');
            if (!empty($sanc['revoked']) || ($sid !== '' && isset($revSancIds[$sid]))) continue;
            $sanctionsCount++;
            $amt = abs((float)($sanc['amount'] ?? 0));
            $pts = ($amt >= 200.0 ? 6.0 : ($amt >= 100.0 ? 3.0 : 1.0));
            $penaltyPts += $pts;
            $penaltyItems[] = [
                'type' => 'SANCION',
                'label' => (string)($sanc['reason'] ?? ($sanc['title'] ?? 'Sanción AEE')),
                'amount' => round($amt, 2),
                'pts' => $pts
            ];
        }
        foreach ($failedContractItems as $fItem) {
            $fAmt = (float)$fItem['amount'];
            $pts = ($fAmt >= 200.0 ? 6.0 : ($fAmt >= 100.0 ? 3.0 : 1.0));
            $penaltyPts += $pts;
            $penaltyItems[] = [
                'type' => 'CONTRATO_NO_CUMPLIDO',
                'label' => 'Contrato Fase ' . $fItem['phase'] . ' incumplido',
                'amount' => round($fAmt, 2),
                'pts' => $pts
            ];
        }
        $penaltyPts = min($sanctionCap, $penaltyPts);

        // IGE Privado (completo)
        $wTotal = max(1.0, $wTech + $wEcon + $wAcad + $wBrand + $wCult);
        $rawIgePrivate = (
            ($wTech * $techRatio) +
            ($wEcon * $econRatio) +
            ($wAcad * $acadRatio) +
            ($wBrand * $brandRatio) +
            ($wCult * $cultureRatio)
        ) * (100.0 / $wTotal);
        $igePrivate = round(max(0.0, min(100.0, $rawIgePrivate - $penaltyPts)), 1);

        // IGE Público (Opción A: sin bloque académico si < 2 materias evaluadas)
        $canShowAcadPublic = ($acad['evaluatedSubjects'] >= 2);
        if ($canShowAcadPublic) {
            $igePublic = $igePrivate;
        } else {
            $wNoAcad = max(1.0, $wTech + $wEcon + $wBrand + $wCult);
            $rawIgePublic = (
                ($wTech * $techRatio) +
                ($wEcon * $econRatio) +
                ($wBrand * $brandRatio) +
                ($wCult * $cultureRatio)
            ) * (100.0 / $wNoAcad);
            $igePublic = round(max(0.0, min(100.0, $rawIgePublic - $penaltyPts)), 1);
        }

        // --- 5 Barras (base 30 + 69 * mérito + 3 * medallas de rol, tope 99) ---
        $roleMedals = ['CEO' => 0, 'TEC' => 0, 'FIN' => 0, 'OPS' => 0, 'MKT' => 0];
        if ($medalsOn) {
            foreach (array_keys((array)($co['achievements'] ?? [])) as $mCode) {
                if (!isset($activeDef[$mCode])) continue;
                $rbd = $achCatalog[$mCode]['roleBonusDept'] ?? null;
                if ($rbd !== null && isset($roleMedals[$rbd])) {
                    $roleMedals[$rbd]++;
                }
            }
        }

        $bySubj = $acad['bySubject'];
        $avgPair = function (string $s1, string $s2) use ($bySubj): ?float {
            $vals = [];
            if (isset($bySubj[$s1])) $vals[] = $bySubj[$s1] / 10.0;
            if (isset($bySubj[$s2])) $vals[] = $bySubj[$s2] / 10.0;
            if (count($vals) === 0) return null;
            return array_sum($vals) / count($vals);
        };

        $ceoCleanProgress = min(1.0, ($deliveredCount + $completedContracts + (0.5 * $signedContracts)) / 10.0);
        $ceoCleanBonus = 0.20 * max(0.0, 1.0 - ($penaltyPts / max(1.0, $sanctionCap))) * $ceoCleanProgress;

        $opMerits = [
            'CEO' => min(1.0, (0.40 * $punctualityRatio) + (0.40 * $contractsRatio) + $ceoCleanBonus),
            'TEC' => min(1.0, (0.45 * $hRatio) + (0.25 * $eRatio) + (0.15 * $tecVideoRatio) + (0.15 * $tecEarlyRatio)),
            'FIN' => min(1.0, (0.25 * $sponsorRatio) + (0.25 * $contractsRatio) + (0.25 * $liquidityRatio) + (0.25 * $ordersRatio)),
            'OPS' => min(1.0, (0.40 * $aiRatio) + (0.30 * $ordersRatio) + (0.15 * $workshopRatio) + (0.15 * $b2bRatio)),
            'MKT' => min(1.0, (0.45 * $mktActionRatio) + (0.25 * $orbitaPubRatio) + (0.15 * $orbitaReadsRatio) + (0.15 * $mktBrandReady))
        ];
        $acadPairByRole = [
            'CEO' => $avgPair('LEN', 'LYE'),
            'TEC' => $avgPair('FYQ', 'MAT'),
            'FIN' => isset($bySubj['ECO']) ? ($bySubj['ECO'] / 10.0) : null,
            'OPS' => $avgPair('FYQ', 'LYE'),
            'MKT' => $avgPair('LYE', 'LEN')
        ];

        $barLabels = [
            'CEO' => 'Dirección General (CEO)',
            'TEC' => 'Técnico (I+D)',
            'FIN' => 'Finanzas (ECO)',
            'OPS' => 'Operaciones e IA',
            'MKT' => 'Marketing y Marca'
        ];
        $barSubjectsMap = [
            'CEO' => ['LEN', 'LYE'],
            'TEC' => ['FYQ', 'MAT'],
            'FIN' => ['ECO'],
            'OPS' => ['FYQ', 'LYE'],
            'MKT' => ['LYE', 'LEN']
        ];
        $ceoCleanRatio = $ceoCleanBonus / 0.20;
        $barComponentsMap = [
            'CEO' => [
                ['label' => 'Puntualidad entregables', 'weightPct' => 40, 'ratioPct' => (int)round($punctualityRatio * 100)],
                ['label' => 'Contratos (firmados/cumplidos)', 'weightPct' => 40, 'ratioPct' => (int)round($contractsRatio * 100)],
                ['label' => 'Historial limpio', 'weightPct' => 20, 'ratioPct' => (int)round($ceoCleanRatio * 100)]
            ],
            'TEC' => [
                ['label' => 'Altura máxima validada', 'weightPct' => 45, 'ratioPct' => (int)round($hRatio * 100)],
                ['label' => 'Eficiencia E', 'weightPct' => 25, 'ratioPct' => (int)round($eRatio * 100)],
                ['label' => 'Vuelos con vídeo', 'weightPct' => 15, 'ratioPct' => (int)round($tecVideoRatio * 100)],
                ['label' => 'Hitos de ingeniería (Preliminar/BOM/Vuelo)', 'weightPct' => 15, 'ratioPct' => (int)round($tecEarlyRatio * 100)]
            ],
            'FIN' => [
                ['label' => 'Patrocinio', 'weightPct' => 25, 'ratioPct' => (int)round($sponsorRatio * 100)],
                ['label' => 'Contratos (firmados/cumplidos)', 'weightPct' => 25, 'ratioPct' => (int)round($contractsRatio * 100)],
                ['label' => 'Liquidez e inversión productiva', 'weightPct' => 25, 'ratioPct' => (int)round($liquidityRatio * 100)],
                ['label' => 'Órdenes gestionadas', 'weightPct' => 25, 'ratioPct' => (int)round($ordersRatio * 100)]
            ],
            'OPS' => [
                ['label' => 'Bitácora IA aprobada', 'weightPct' => 40, 'ratioPct' => (int)round($aiRatio * 100)],
                ['label' => 'Órdenes gestionadas', 'weightPct' => 30, 'ratioPct' => (int)round($ordersRatio * 100)],
                ['label' => 'Hoja de Taller (DOC_10)', 'weightPct' => 15, 'ratioPct' => (int)round($workshopRatio * 100)],
                ['label' => 'Operaciones B2B', 'weightPct' => 15, 'ratioPct' => (int)round($b2bRatio * 100)]
            ],
            'MKT' => [
                ['label' => 'Campañas y acciones MKT', 'weightPct' => 45, 'ratioPct' => (int)round($mktActionRatio * 100)],
                ['label' => 'Publicaciones Órbita.', 'weightPct' => 25, 'ratioPct' => (int)round($orbitaPubRatio * 100)],
                ['label' => 'Lecturas Órbita.', 'weightPct' => 15, 'ratioPct' => (int)round($orbitaReadsRatio * 100)],
                ['label' => 'Logo y eslogan', 'weightPct' => 15, 'ratioPct' => (int)round($mktBrandReady * 100)]
            ]
        ];

        $barsPrivate = [];
        $barsPublic = [];
        $barsPubRaw = [];
        $barCalcCache = [];
        foreach (['CEO', 'TEC', 'FIN', 'OPS', 'MKT'] as $rk) {
            $opM = $opMerits[$rk];
            $acM = $acadPairByRole[$rk];
            $combPrivate = ($acM !== null) ? ((0.25 * $acM) + (0.75 * $opM)) : (0.75 * $opM);
            $rawScorePriv = round(30.0 + (69.0 * $combPrivate) + (3.0 * $roleMedals[$rk]));
            $valPriv = (int)min(99, max(30, $rawScorePriv));
            $barsPrivate[$rk] = $valPriv;
            $barCalcCache[$rk] = [$opM, $acM, $rawScorePriv, $valPriv];

            $combPub = ($canShowAcadPublic && $acM !== null) ? ((0.25 * $acM) + (0.75 * $opM)) : (0.75 * $opM);
            $valPubRaw = min(99, max(30, round(30.0 + (69.0 * $combPub) + (3.0 * $roleMedals[$rk]))));
            $barsPubRaw[$rk] = (int)$valPubRaw;
            $barsPublic[$rk] = (int)min(99, max(30, round($valPubRaw / 5.0) * 5));
        }

        $tierPriv = computeTierFromIgeAndBarsServer($igePrivate, $barsPrivate);
        $tierPub = computeTierFromIgeAndBarsServer($igePublic, $barsPubRaw);

        $barsBreakdown = [];
        foreach (['CEO', 'TEC', 'FIN', 'OPS', 'MKT'] as $rk) {
            [$opM, $acM, $rawScorePriv, $valPriv] = $barCalcCache[$rk];
            $acadGrades = [];
            foreach ($barSubjectsMap[$rk] as $subCode) {
                if (isset($bySubj[$subCode])) {
                    $acadGrades[$subCode] = round((float)$bySubj[$subCode], 2);
                }
            }
            $barsBreakdown[$rk] = [
                'role' => $rk,
                'label' => $barLabels[$rk],
                'value' => $valPriv,
                'base' => 30,
                'opRatio' => round($opM, 4),
                'opPts' => round(69.0 * 0.75 * $opM, 1),
                'acadRatio' => $acM !== null ? round($acM, 4) : null,
                'acadPts' => $acM !== null ? round(69.0 * 0.25 * $acM, 1) : null,
                'acadSubjects' => $barSubjectsMap[$rk],
                'acadGrades' => $acadGrades,
                'medalsCount' => (int)$roleMedals[$rk],
                'medalPts' => (int)(3 * $roleMedals[$rk]),
                'capped' => ($rawScorePriv > 99),
                'components' => $barComponentsMap[$rk]
            ];
        }

        $clsGroup = strtoupper(trim((string)($co['classGroup'] ?? 'A')));
        $out[$cidStr] = [
            'isTest' => $isTest,
            'classGroup' => $clsGroup,
            'name' => (string)($co['name'] ?? strtoupper($cidStr)),
            'bestE' => round($fs['bestE'], 2),
            'maxHeightMm' => round($fs['maxH'], 0),
            'verifiedFlights' => (int)$fs['verifiedVideoCount'],
            'medalsCount' => $medalsCount,
            'activeMedalsTotal' => $activeTotal,
            'orbitaReads' => $readsCnt,
            'private' => [
                'ige' => $igePrivate,
                'igePublic' => $igePublic,
                'bars' => $barsPrivate,
                'tier' => $tierPriv['tier'],
                'tierPublic' => $tierPub['tier'],
                'tierKey' => $tierPriv['tierKey'],
                'tierLabel' => $tierPriv['tierLabel'],
                'blockedByDept' => $tierPriv['blockedByDept'],
                'penaltyPts' => round($penaltyPts, 1),
                'evaluatedSubjects' => $acad['evaluatedSubjects'],
                'rankPromo' => null,
                'rankClass' => null
            ],
            'public' => [
                'ige' => $igePublic,
                'bars' => $barsPublic,
                'tier' => $tierPub['tier'],
                'tierKey' => $tierPub['tierKey'],
                'tierLabel' => $tierPub['tierLabel'],
                'bestE' => round($fs['bestE'], 2),
                'maxHeightMm' => round($fs['maxH'], 0),
                'medalsCount' => $medalsCount,
                'activeMedalsTotal' => $activeTotal,
                'rankPromo' => null,
                'rankClass' => null
            ]
        ];
        // Copiar bestE, maxHeightMm, medalsCount, activeMedalsTotal también en private
        $out[$cidStr]['private']['bestE'] = round($fs['bestE'], 2);
        $out[$cidStr]['private']['maxHeightMm'] = round($fs['maxH'], 0);
        $out[$cidStr]['private']['medalsCount'] = $medalsCount;
        $out[$cidStr]['private']['activeMedalsTotal'] = $activeTotal;
        $out[$cidStr]['private']['orbitaReads'] = (int)$readsCnt;
        $out[$cidStr]['private']['brandSummary'] = [
            'actionsPts' => round(7.0 * $mktActionRatio, 1),
            'pressPts' => round(3.5 * $orbitaPubRatio, 1),
            'readsPts' => round(2.5 * $orbitaReadsRatio, 1),
            'identityPts' => round(2.0 * $mktBrandReady, 1),
            'totalPts' => round(15.0 * $brandRatio, 1),
            'gradedActionsCount' => (int)$mktCnt,
            'prPubCount' => (int)$prPubCount,
            'orbitaReads' => (int)$readsCnt
        ];

        // Desglose transparente del IGE exclusivo para Coordinación
        $scaleW = 100.0 / $wTotal;
        $out[$cidStr]['coordBreakdown'] = [
            'wTotal' => round($wTotal, 1),
            'rawIge' => round($rawIgePrivate, 1),
            'finalIge' => $igePrivate,
            'finalIgePublic' => $igePublic,
            'canShowAcadPublic' => $canShowAcadPublic,
            'blocks' => [
                [
                    'key' => 'tech',
                    'label' => 'Técnico (E y Altura)',
                    'weight' => round($wTech, 1),
                    'ratio' => round($techRatio, 4),
                    'points' => round($wTech * $techRatio * $scaleW, 1),
                    'maxPoints' => round($wTech * $scaleW, 1),
                    'detail' => [
                        'bestE' => round($fs['bestE'], 2),
                        'maxHeightMm' => round($fs['maxH'], 0),
                        'verifiedFlights' => (int)$fs['verifiedVideoCount'],
                        'pendingVideoFlights' => (int)($fs['pendingVideoCount'] ?? 0),
                        'tecEarlyRatio' => round($tecEarlyRatio, 4),
                        'eRatio' => round($eRatio, 4),
                        'hRatio' => round($hRatio, 4)
                    ]
                ],
                [
                    'key' => 'econ',
                    'label' => 'Económico y Contratos',
                    'weight' => round($wEcon, 1),
                    'ratio' => round($econRatio, 4),
                    'points' => round($wEcon * $econRatio * $scaleW, 1),
                    'maxPoints' => round($wEcon * $scaleW, 1),
                    'detail' => [
                        'balance' => round($bal, 2),
                        'completedContracts' => $completedContracts,
                        'signedContracts' => $signedContracts,
                        'contractsDenom' => $contractsDenom,
                        'activeMktCampaigns' => $activeMktCampaigns,
                        'approvedSpendEurV' => round($approvedSpendEurV, 2),
                        'sponsorTier' => $spKey,
                        'sponsorRatio' => round($sponsorRatio, 4),
                        'liquidityRatio' => round($liquidityRatio, 4),
                        'hasFirstPurchase' => $hasFirstPurchase,
                        'purchaseActivityFactor' => round($purchaseActivityFactor, 4),
                        'contractsRatio' => round($contractsRatio, 4)
                    ]
                ],
                [
                    'key' => 'acad',
                    'label' => 'Académico LOMLOE',
                    'weight' => round($wAcad, 1),
                    'ratio' => round($acadRatio, 4),
                    'points' => round($wAcad * $acadRatio * $scaleW, 1),
                    'maxPoints' => round($wAcad * $scaleW, 1),
                    'detail' => [
                        'evaluatedSubjects' => (int)$acad['evaluatedSubjects'],
                        'bySubject' => $bySubj
                    ]
                ],
                [
                    'key' => 'brand',
                    'label' => 'Marca y Comunicación',
                    'weight' => round($wBrand, 1),
                    'ratio' => round($brandRatio, 4),
                    'points' => round($wBrand * $brandRatio * $scaleW, 1),
                    'maxPoints' => round($wBrand * $scaleW, 1),
                    'detail' => [
                        'mktActionRatio' => round($mktActionRatio, 4),
                        'activeMktCampaigns' => $activeMktCampaigns,
                        'mktSubmittedCnt' => $mktSubmittedCnt,
                        'mktGradedCnt' => $mktCnt,
                        'prPubCount' => (int)$prPubCount,
                        'orbitaReads' => (int)$readsCnt,
                        'brandReadyRatio' => round($mktBrandReady, 4)
                    ]
                ],
                [
                    'key' => 'culture',
                    'label' => 'Cultura, Medallas e IA',
                    'weight' => round($wCult, 1),
                    'ratio' => round($cultureRatio, 4),
                    'points' => round($wCult * $cultureRatio * $scaleW, 1),
                    'maxPoints' => round($wCult * $scaleW, 1),
                    'detail' => [
                        'medalsCount' => $medalsCount,
                        'activeTotal' => $activeTotal,
                        'punctualityRatio' => round($punctualityRatio, 4),
                        'validAiCount' => $validAiCount,
                        'opsWorkshopRatio' => round($opsWorkshopRatio, 4),
                        'ordersRatio' => round($ordersRatio, 4),
                        'workshopRatio' => round($workshopRatio, 4),
                        'b2bOps' => $b2bOps
                    ]
                ]
            ],
            'penalties' => [
                'totalPts' => round($penaltyPts, 1),
                'capPts' => round($sanctionCap, 1),
                'sanctionsCount' => $sanctionsCount,
                'failedContractsCount' => count($failedContractItems),
                'items' => $penaltyItems
            ],
            'barsBreakdown' => $barsBreakdown
        ];

        if (!$isTest) {
            $promoSortList[] = [
                'cid' => $cidStr,
                'cls' => $clsGroup,
                'ige' => $igePublic,
                'bestE' => $fs['bestE'],
                'maxH' => $fs['maxH'],
                'name' => (string)($co['name'] ?? $cidStr)
            ];
        }
    }

    // 5. Ranking de promoción y por clase (excluye TEST)
    usort($promoSortList, function ($a, $b) {
        if ($a['ige'] !== $b['ige']) return $b['ige'] <=> $a['ige'];
        if ($a['bestE'] !== $b['bestE']) return $b['bestE'] <=> $a['bestE'];
        if ($a['maxH'] !== $b['maxH']) return $b['maxH'] <=> $a['maxH'];
        return strcmp($a['name'], $b['name']);
    });
    $classCounters = [];
    foreach ($promoSortList as $idx => $item) {
        $cId = $item['cid'];
        $cls = $item['cls'];
        $classCounters[$cls] = ($classCounters[$cls] ?? 0) + 1;
        $rankP = $idx + 1;
        $rankC = $classCounters[$cls];
        $out[$cId]['private']['rankPromo'] = $rankP;
        $out[$cId]['private']['rankClass'] = $rankC;
        $out[$cId]['public']['rankPromo'] = $rankP;
        $out[$cId]['public']['rankClass'] = $rankC;
    }

    return $out;
}
