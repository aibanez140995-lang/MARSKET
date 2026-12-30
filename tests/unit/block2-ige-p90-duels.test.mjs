import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { createMarsketContext } from '../helpers/marsket-vm.mjs';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT_DIR = path.resolve(__dirname, '..', '..');

// Espejo fiel en JS de computeLinearPercentileServer / computeHybridP90MaxRatioServer (api/gamification.php)
function linearPercentile(values, p = 0.9) {
    const vals = values.map(Number).filter(v => Number.isFinite(v) && v > 0).sort((a, b) => a - b);
    const n = vals.length;
    if (n === 0) return 0;
    if (n === 1) return vals[0];
    const pClamped = Math.max(0, Math.min(1, p));
    const idx = pClamped * (n - 1);
    const lo = Math.floor(idx);
    const hi = Math.ceil(idx);
    if (lo === hi) return vals[lo];
    const frac = idx - lo;
    return vals[lo] + frac * (vals[hi] - vals[lo]);
}

function hybridP90MaxRatio(value, positiveValues, formulaVersion = 'v2_p90_hybrid') {
    if (!Number.isFinite(value) || value <= 0) return 0;
    const vals = positiveValues.map(Number).filter(v => Number.isFinite(v) && v > 0);
    const n = vals.length;
    if (n === 0) return 0;
    const maxVal = Math.max(...vals);
    const p90Val = linearPercentile(vals, 0.9);
    if (formulaVersion === 'v1_max' || n < 5 || p90Val <= 0) {
        return maxVal > 0 ? Math.min(1, value / maxVal) : 0;
    }
    const rP90 = Math.min(1, value / p90Val);
    const rMax = maxVal > 0 ? Math.min(1, value / maxVal) : rP90;
    return Math.min(1, 0.9 * rP90 + 0.1 * rMax);
}

test('Bloque 2 (Matemática P90/Max): muestras 0, 1, 4 (fallback Max), 5 y 30 con outlier extremo 10x', () => {
    // 0 vuelos
    assert.equal(hybridP90MaxRatio(10000, []), 0);
    assert.equal(hybridP90MaxRatio(0, [10000, 12000, 14000, 16000, 18000]), 0);

    // n = 1
    assert.equal(hybridP90MaxRatio(12000, [12000]), 1);

    // n = 4 (< 5 -> fallback a Max)
    const four = [10000, 12000, 15000, 40000];
    assert.ok(Math.abs(hybridP90MaxRatio(15000, four) - (15000 / 40000)) < 1e-9);

    // n = 5 (activa P90 híbrido 90/10)
    const five = [10000, 12000, 14000, 15000, 100000];
    // idx = 0.9 * 4 = 3.6 -> p90 = 15000 + 0.6 * 85000 = 66000
    assert.ok(Math.abs(linearPercentile(five, 0.9) - 66000) < 1e-9);
    const r5 = hybridP90MaxRatio(15000, five);
    const expected5 = 0.9 * (15000 / 66000) + 0.1 * (15000 / 100000);
    assert.ok(Math.abs(r5 - expected5) < 1e-9);
    assert.ok(r5 > 15000 / 100000, 'Híbrido P90/Max protege frente a un outlier');

    // n = 30 con 29 startups normales (~10k..20k) + 1 outlier extremo 10x (200k)
    const thirty = [];
    for (let i = 0; i < 29; i++) {
        thirty.push(10000 + Math.round((10000 * i) / 28));
    }
    thirty.push(200000);
    // Los ceros (equipos que aún no volaron) se ignoran automáticamente
    const withZeros = [...thirty, 0, 0, 0, -5];
    const p90Thirty = linearPercentile(withZeros, 0.9);
    assert.ok(p90Thirty < 25000, `P90 sobre 30 startups debe aislar el outlier 200k (obtenido: ${p90Thirty})`);

    const rNormal = hybridP90MaxRatio(20000, withZeros);
    const rOutlier = hybridP90MaxRatio(200000, withZeros);
    assert.ok(rNormal > 0.90, `Startup en P90 debe superar 0.90 en vez de colapsar a 0.10 (obtenido: ${rNormal})`);
    assert.equal(rOutlier, 1.0, 'El récord absoluto alcanza 1.00');
    assert.ok(rOutlier > rNormal, 'El récord absoluto mantiene ventaja estricta gracias al 10% Máximo');

    // Modo legacy v1_max conserva división pura por Max
    assert.ok(Math.abs(hybridP90MaxRatio(20000, withZeros, 'v1_max') - 0.1) < 1e-9);
});

test('Bloque 2 (Contratos PHP): api/gamification.php y api/index.php implementan P90/Max, snapshot congelado en Duelos y privacidad', () => {
    const gPhp = fs.readFileSync(path.join(ROOT_DIR, 'api', 'gamification.php'), 'utf8');
    const iPhp = fs.readFileSync(path.join(ROOT_DIR, 'api', 'index.php'), 'utf8');

    // Helpers puros presentes en api/gamification.php
    assert.match(gPhp, /function computeLinearPercentileServer\(array \$positiveValues, float \$p = 0\.90\): float/);
    assert.match(gPhp, /function computeTechBenchmarksFromSamplesServer\(array \$hPositiveVals, array \$ePositiveVals/);
    assert.match(gPhp, /function computeHybridP90MaxRatioServer\(float \$value, float \$p90, float \$max, int \$sampleSize/);
    assert.match(gPhp, /function computePromoTechBenchmarksServer\(array \$state/);
    assert.match(gPhp, /function computeAllCardMetricsServer\(\?\\PDO \$pdo, array \$state, \?array \$fixedTechBenchmarks = null\): array/);
    assert.match(gPhp, /function resolveDuelWindowCardMetricsServer\(\?\\PDO \$pdo, array \$state, array \$window/);

    // Excluye empresas TEST y ceros en muestras H y E independientes
    assert.match(gPhp, /if \(!isTestCompanyArr\(\$co, \$cidStr\)\)\s*\{\s*if \(\$maxH > 0\.0\) \$promoHValues\[\] = \$maxH;\s*if \(\$bestE > 0\.0\) \$promoEValues\[\] = \$bestE;/);
    // Fórmula 90% P90 + 10% Máximo
    assert.match(gPhp, /return min\(1\.0, \(0\.90 \* \$rP90\) \+ \(0\.10 \* \$rMax\)\);/);
    // Detalle de transparencia en coordBreakdown
    for (const key of ['promoP90H', 'promoMaxH', 'sampleSizeH', 'techNormModeH', 'promoP90E', 'promoMaxE', 'sampleSizeE', 'techNormModeE', 'techFormulaVersion']) {
        assert.ok(gPhp.includes(`'${key}'`), `Falta ${key} en coordBreakdown`);
    }

    // OPEN_DUEL_WINDOW guarda benchmarkSnap e igeFormulaVersion (v3_floor_p90)
    assert.match(iPhp, /\$benchmarkSnap = computePromoTechBenchmarksServer\(\$currentState, 'v3_floor_p90'\);/);
    assert.match(iPhp, /\$cardMetrics = computeAllCardMetricsServer\(\$pdo, \$currentState, \$benchmarkSnap\);/);
    assert.match(iPhp, /'igeFormulaVersion'\s*=>\s*'v3_floor_p90'/);
    assert.match(iPhp, /'benchmarkSnap'\s*=>\s*\$benchmarkSnap/);

    // settleDuelWindowServer y sanitizeDuelsForClientServer usan resolveDuelWindowCardMetricsServer
    assert.match(gPhp, /\$duelCardMetrics = resolveDuelWindowCardMetricsServer\(\$pdo, \$state, \$windows\[\$targetIdx\], \$cardMetrics\);/);
    assert.match(gPhp, /\$winMetrics = resolveDuelWindowCardMetricsServer\(\$pdo, \$state, \$w, \$cardMetrics\);/);

    // benchmarkSnap solo visible a Coord/Teacher, nunca a alumnos ni VIP
    assert.match(gPhp, /if \(\$isCoord \|\| \$isTeacher\)[\s\S]*?\$cleanWin\['benchmarkSnap'\] = \$w\['benchmarkSnap'\];/);
    // Ambos callers en api/index.php pasan $pdo a sanitizeDuelsForClientServer
    assert.match(iPhp, /sanitizeDuelsForClientServer\(\$decoded, 'vip', null, \$allCardMetrics, \(int\)round\(microtime\(true\) \* 1000\), \$pdo\)/);
    assert.match(iPhp, /sanitizeDuelsForClientServer\(\s*\$decoded,\s*\$duelsViewerKind,\s*\$isStudentReader \? \$studentReaderCoId : null,\s*\$allCardMetrics,\s*\(int\)round\(microtime\(true\) \* 1000\),\s*\$pdo\s*\)/);
});

test('Bloque 2 (UI Coordinación): openIgeBreakdownModal muestra referencia 90% P90 / 10% Máx cuando existe y mantiene compatibilidad', () => {
    const ctx = createMarsketContext();
    const { state, ui, document } = ctx;
    state.user = { admin: true, isCoordinator: true, role: 'COORD_ALEX' };
    state.data.companies = {
        CO_P90: {
            id: 'CO_P90',
            name: 'ORION P90',
            classGroup: 'A',
            cardMetrics: {
                igeBreakdown: {
                    rawIge: 72.5,
                    finalIge: 72.5,
                    penalties: { totalPts: 0, capPts: 15, items: [] },
                    blocks: [
                        {
                            key: 'tech',
                            label: 'Técnico (E y Altura)',
                            weight: 25,
                            ratio: 0.92,
                            points: 23.0,
                            maxPoints: 25.0,
                            detail: {
                                bestE: 42.5,
                                maxHeightMm: 20000,
                                verifiedFlights: 3,
                                pendingVideoFlights: 0,
                                tecEarlyRatio: 1,
                                promoP90H: 20000,
                                promoMaxH: 100000,
                                sampleSizeH: 20,
                                techNormModeH: 'p90_hybrid',
                                promoP90E: 42.5,
                                promoMaxE: 150.0,
                                sampleSizeE: 20,
                                techNormModeE: 'p90_hybrid',
                                techFormulaVersion: 'v2_p90_hybrid'
                            }
                        }
                    ]
                }
            }
        }
    };

    let modalHtml = '';
    ui.showModal = (_title, html) => { modalHtml = String(html || ''); };
    ui.openIgeBreakdownModal('CO_P90');
    assert.match(modalHtml, /Ref\. 90% P90 \/ 10% Máx/);
    assert.match(modalHtml, /P90 20000 \/ Máx 100000 mm \[n=20\]/);
    assert.match(modalHtml, /P90 42\.50 \/ Máx 150\.00 \[n=20\]/);
});

test('Bloque 2 (Ejecución PHP real en CI/Linux): P90/Max y congelación de benchmarkSnap en Duelo activo (ΔIGE = 0.0 para pasivo)', (t) => {
    let hasPhp = false;
    try {
        execFileSync('php', ['-v'], { stdio: 'pipe' });
        hasPhp = true;
    } catch (e) {
        hasPhp = false;
    }
    if (!hasPhp) {
        t.skip('PHP CLI no disponible en este entorno');
        return;
    }

    const gamifPath = path.join(ROOT_DIR, 'api', 'gamification.php').replace(/\\/g, '/');
    const phpCode = `
        if (!function_exists('parseMsTimestamp')) {
            function parseMsTimestamp($v): int { return is_numeric($v) ? (int)$v : 0; }
        }
        require_once '${gamifPath}';

        $companies = [];
        for ($i = 1; $i <= 20; $i++) {
            $h = 10000 + ($i * 500);
            $vidId = sprintf('v%010d', $i);
            $companies['c' . $i] = [
                'name' => 'Co ' . $i,
                'classGroup' => 'A',
                'balance' => 1000,
                'flightTests' => [[
                    'verified' => true,
                    'phase' => 'II',
                    'heightVerifiedMm' => $h,
                    'costVerifiedEurV' => 100,
                    'videoUrl' => 'https://drive.google.com/file/d/' . $vidId . '/view'
                ]]
            ];
        }
        $state = [
            'config' => [
                'currentPhase' => 'III',
                'featureFlags' => ['duels' => 'all', 'medals' => 'off']
            ],
            'companies' => $companies,
            'b2bContracts' => [],
            'news' => []
        ];
        $benchOpen = computePromoTechBenchmarksServer($state, 'v2_p90_hybrid');
        $metricsOpen = computeAllCardMetricsServer(null, $state, $benchOpen);
        $snapC5 = captureDuelSnapshotForCompanyServer($state['companies']['c5'], 'c5', $state, $metricsOpen);
        $snapC20 = captureDuelSnapshotForCompanyServer($state['companies']['c20'], 'c20', $state, $metricsOpen);

        // Durante el duelo, c20 lanza un outlier extremo 10x (200.000 mm); c5 no hace nada
        $state['companies']['c20']['flightTests'][] = [
            'verified' => true,
            'phase' => 'III',
            'heightVerifiedMm' => 200000,
            'costVerifiedEurV' => 100,
            'videoUrl' => 'https://drive.google.com/file/d/v0000000020b/view'
        ];

        $win = [
            'id' => 'duel_promo_w1',
            'scope' => 'promo',
            'themeKey' => 'engineering',
            'status' => 'OPEN',
            'opensAt' => '2027-02-01T08:00',
            'endsAt' => '2027-02-20T23:59',
            'igeFormulaVersion' => 'v2_p90_hybrid',
            'benchmarkSnap' => $benchOpen,
            'groups' => [['division' => 1, 'memberIds' => ['c5', 'c20']]],
            'snapshots' => ['c5' => $snapC5, 'c20' => $snapC20]
        ];
        $duelMetrics = resolveDuelWindowCardMetricsServer(null, $state, $win);
        $live = computeDuelWindowLiveScoresServer($win, $state, $duelMetrics, strtotime('2027-02-10T12:00:00+01:00') * 1000);

        // Y en la Liga Global viva (sin snapshot congelado), c19 (19.500 mm) no colapsa ante el outlier 10x de c20 (200.000 mm)
        $liveGlobal = computeAllCardMetricsServer(null, $state);
        $c19TechDetail = $liveGlobal['c19']['coordBreakdown']['blocks'][0]['detail'];
        $c19TechRatio = $liveGlobal['c19']['coordBreakdown']['blocks'][0]['ratio'];
        $c20TechRatio = $liveGlobal['c20']['coordBreakdown']['blocks'][0]['ratio'];

        echo json_encode([
            'c5Delta' => $live['results']['c5']['deltaIge'],
            'c5Cause' => $live['results']['c5']['deltaIgeCause'],
            'c20Bonus' => $live['results']['c20']['bonusPts'],
            'c19TechRatio' => $c19TechRatio,
            'c19HRatio' => $c19TechDetail['hRatio'],
            'c20TechRatio' => $c20TechRatio
        ]);
    `;
    const out = execFileSync('php', ['-r', phpCode], { encoding: 'utf8' });
    const parsed = JSON.parse(out);
    assert.equal(parsed.c5Delta, 0, 'Equipo pasivo en duelo con benchmarkSnap congelado debe tener ΔIGE = 0.0 exacto');
    assert.equal(parsed.c5Cause, 'NEUTRAL');
    assert.ok(parsed.c20Bonus >= 3, 'El rival que mejora en Fase III suma bonus temático');
    assert.ok(parsed.c19HRatio > 0.90, `Con 1 vuelo en v3, hRatio de c19 se protege frente a outlier 10x (obtenido: ${parsed.c19HRatio})`);
    assert.ok(parsed.c19TechRatio > 0.72, `En Liga Global viva v3_floor_p90 protege a c19 frente a outlier 10x (obtenido: ${parsed.c19TechRatio})`);
    assert.ok(parsed.c20TechRatio > parsed.c19TechRatio, 'El récord absoluto mantiene ventaja estricta en Liga Global');
});
