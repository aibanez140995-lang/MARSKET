import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { createMarsketContext } from '../helpers/marsket-vm.mjs';

const ROOT = process.cwd();
const readUtf8 = (rel) => fs.readFileSync(path.join(ROOT, rel), 'utf8');

function hasPhpCli() {
    try {
        execFileSync('php', ['-v'], { stdio: 'ignore' });
        return true;
    } catch {
        return false;
    }
}

test('Bloque 5 — normalizeFinalContest soporta 0-2 Wildcards, 2 Rondas (Estándar vs Premium), bloquea R2 sin seguro y descarta vuelos vacíos', () => {
    const ctx = createMarsketContext();
    const { state } = ctx;
    const companies = {
        'CO-A1': { id: 'CO-A1', name: 'Alpha', classGroup: 'A' },
        'CO-A2': { id: 'CO-A2', name: 'Alpha Two', classGroup: 'A' },
        'CO-B1': { id: 'CO-B1', name: 'Beta', classGroup: 'B' },
        'CO-B2': { id: 'CO-B2', name: 'Beta Two', classGroup: 'B' },
        'CO-C1': { id: 'CO-C1', name: 'Gamma', classGroup: 'C' },
        'TEST-1111': { id: 'TEST-1111', name: 'Sandbox', classGroup: 'TEST', isTestCompany: true }
    };

    const norm = state.normalizeFinalContest({
        finalists: { A: 'CO-A1', B: 'CO-B1', C: null, D: null, E: null, F: null },
        wildcards: [
            { cid: 'TEST-1111', slot: 'W1', criterion: 'BEST_E' }, // rechazada por TEST
            { cid: 'CO-A1', slot: 'W1', criterion: 'BEST_E' },     // rechazada por duplicado en A-F
            { cid: 'CO-A2', slot: 'W1', criterion: 'BEST_E', substituteReason: 'AVERIA_COHETE' },
            { cid: 'CO-B2', slot: 'W2', criterion: 'BEST_IGE' },
            { cid: 'CO-C1', slot: 'W2', criterion: 'MANUAL' }      // rechazada por tope 2
        ],
        insuranceConfig: { open: true, standardPrice: 500, premiumPrice: 900 },
        launches: {
            // Estándar «Doble o Nada»: R1=40, R2=10 -> cuenta R2 (10) irreversiblemente
            'CO-A2': {
                insuranceTier: 'STANDARD',
                secondLaunchActivated: true,
                attempt1: { heightMm: 20000, costEurV: 500, recordedAt: 1000 },
                attempt2: { heightMm: 5000, costEurV: 500, recordedAt: 2000 }
            },
            // Premium «Mejor de 2»: R1=40, R2=10 -> conserva R1 (40)
            'CO-B2': {
                insuranceTier: 'PREMIUM',
                secondLaunchActivated: true,
                attempt1: { heightMm: 20000, costEurV: 500, recordedAt: 1000 },
                attempt2: { heightMm: 5000, costEurV: 500, recordedAt: 2000 }
            },
            // Sin seguro ('NONE') intentando activar R2 -> R2 ignorada y cuenta R1 (30)
            'CO-A1': {
                insuranceTier: 'NONE',
                secondLaunchActivated: true,
                attempt1: { heightMm: 15000, costEurV: 500, recordedAt: 1500 },
                attempt2: { heightMm: 30000, costEurV: 500, recordedAt: 2500 }
            },
            // Objeto vacío «zombi» -> debe omitirse de launches
            'CO-B1': { heightMm: null, costEurV: null }
        },
        podium: { first: 'CO-B2', second: 'CO-A1', third: 'CO-A2' },
        roleAwards: { CEO: 'CO-A2', TECNICO: 'CO-B2', FINANZAS: null, MARKETING: null, OPERACIONES: null },
        published: true,
        publishedAt: 3000,
        updatedAt: 3000
    }, companies, []);

    assert.equal(norm.wildcards.length, 2);
    assert.equal(norm.wildcards.map(w => `${w.slot}:${w.cid}`).join(','), 'W1:CO-A2,W2:CO-B2');
    assert.equal(norm.wildcards[0].substituteReason, 'AVERIA_COHETE');
    assert.equal(norm.insuranceConfig.open, true);
    assert.equal(norm.insuranceConfig.standardPrice, 500);
    assert.equal(norm.insuranceConfig.premiumPrice, 900);

    // Estándar Doble o Nada: descarta R1 (40) y se queda R2 (10)
    assert.equal(norm.launches['CO-A2'].efficiency, 10);
    assert.equal(norm.launches['CO-A2'].officialAttempt, 2);
    // Premium Mejor de 2: conserva R1 (40)
    assert.equal(norm.launches['CO-B2'].efficiency, 40);
    assert.equal(norm.launches['CO-B2'].officialAttempt, 1);
    // Sin seguro: R2 prohibida, conserva R1 (30)
    assert.equal(norm.launches['CO-A1'].efficiency, 30);
    assert.equal(norm.launches['CO-A1'].secondLaunchActivated, false);
    assert.equal(norm.launches['CO-A1'].attempt2, null);
    // Objeto vacío no persiste como «zombi»
    assert.equal(norm.launches['CO-B1'], undefined);

    // Wildcards válidas en Podio y Premios de rol
    assert.equal(norm.podium.first, 'CO-B2');
    assert.equal(norm.podium.third, 'CO-A2');
    assert.equal(norm.roleAwards.CEO, 'CO-A2');
    assert.equal(norm.published, true);
});

test('Bloque 5 — api/index.php blinda Fase V: pushCompanyNotificationServer firma real, txId único con $now, reconciliación anti-resurrección y tier autoritativo', () => {
    const php = readUtf8('api/index.php');
    assert.match(php, /function getFinalContestAllFinalistIdsServer\(/);
    assert.match(php, /function normalizeFinalContestWildcardsServer\(/);
    assert.match(php, /function normalizeFinalContestInsuranceConfigServer\(/);
    assert.match(php, /function normalizeFinalContestLaunchServer\(array \$launch, \?string \$authoritativeCompanyTier = null\): \?array/);
    assert.match(php, /function refundContestInsuranceForCompanyServer\(/);
    assert.match(php, /case 'BUY_CONTEST_INSURANCE':/);
    assert.match(php, /case 'REFUND_CONTEST_INSURANCE':/);
    assert.match(php, /'BUY_CONTEST_INSURANCE', 'REFUND_CONTEST_INSURANCE'/);
    assert.match(php, /\$payload\['companies'\]\[\$studentCoId\] = \$otherCo;/);
    assert.match(php, /'TX-CONTEST-INS-UPG-' \. \$cid \. '-' \. \$now/);
    assert.match(php, /'TX-CONTEST-INS-' \. \$cid \. '-' \. \$now/);
    assert.match(php, /REFUND-CONTEST-INS-/);
    assert.match(php, /\$refundedInsTxSet/);
    assert.match(php, /round\(\$freeBalIns - \$feeToCharge, 2\) <= 0\.0/);
    assert.match(php, /'wildcards' => \$nextWildcards/);
    assert.match(php, /'insuranceConfig' => \$nextInsCfg/);
    assert.match(php, /foreach \(getFinalContestAllFinalistIdsServer\(\$vipFinalContest\) as \$fKey\)/);
    // Verificar orden correcto de argumentos en pushCompanyNotificationServer (string $type antes de int $now)
    assert.doesNotMatch(php, /pushCompanyNotificationServer\([\s\S]{0,220}\$now(?:Ms)?,\s*'contest'/);
});

test('Bloque 5 — UI Fase V usa getContestFinalistIdSet, _isContestLaunchChanged, sugiere W1/W2 sin duplicar y todas las clases Tailwind existen en css/tailwind.css', () => {
    const contestJs = readUtf8('js/ui-docente-contest.js');
    const empCoreJs = readUtf8('js/ui-empresa-core.js');
    const stateJs = readUtf8('js/state.js');
    const twCss = readUtf8('css/tailwind.css');

    assert.match(contestJs, /getContestFinalistIdSet\(fc\)/);
    assert.match(contestJs, /getContestWildcardSuggestions\(fc\)/);
    assert.match(contestJs, /_isContestLaunchChanged\(prev,\s*next\)/);
    assert.match(contestJs, /setContestWildcard\(/);
    assert.match(contestJs, /saveContestInsuranceConfig\(/);
    assert.match(contestJs, /confirmBuyContestInsurance\(/);
    assert.match(contestJs, /confirmRefundContestInsuranceCoord\(/);
    assert.match(contestJs, /renderContestInsuranceStudentCard\(/);
    assert.match(contestJs, /NO suma al coste C del cohete/i);
    assert.match(empCoreJs, /getContestFinalistIdSet/);
    assert.match(stateJs, /lid\.startsWith\('REFUND-CONTEST-INS-'\)/);

    assert.doesNotMatch(contestJs, /\b(bg|text|border|ring)-(purple|indigo|orange)-/, 'Respetar paleta Cyberpunk');
    assert.doesNotMatch(contestJs, /\bhover:border-red-500\b/, 'hover:border-red-500 no está compilada; usar hover:border-red-400');

    for (const sel of [
        '.min-h-\\[44px\\]',
        '.bg-emerald-950\\/60',
        '.bg-amber-400\\/15',
        '.border-amber-400\\/60',
        '.bg-cyan-950\\/35',
        '.hover\\:border-red-400',
        '.items-end',
        '.grid-cols-1',
        '.xl\\:grid-cols-2'
    ]) {
        const re = new RegExp(sel.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '(?:\\s*\\{|\\s*,|:)');
        assert.match(twCss, re, `Selector Tailwind exacto faltante en css/tailwind.css: ${sel}`);
    }
});

test('Bloque 5 — PHP 8.2 vivo: firma real pushCompanyNotificationServer, wildcards, 2 rondas autoritativas y reembolso idempotente', { skip: !hasPhpCli() }, () => {
    const idxPhp = readUtf8('api/index.php');
    const startMark = 'function getFinalContestAllFinalistIdsServer(';
    const endMark = 'function syncCompanyLenDeliverablesServer(';
    const sPos = idxPhp.indexOf(startMark);
    const ePos = idxPhp.indexOf(endMark);
    assert.ok(sPos > 0 && ePos > sPos, 'Helpers Fase V deben encontrarse en api/index.php');
    const helpersCode = idxPhp.slice(sPos, ePos);

    const phpCode = `
        declare(strict_types=1);
        function isValidDriveUrlServer(string $u): bool { return str_starts_with($u, 'https://drive.google.com/') || str_starts_with($u, 'https://docs.google.com/'); }
        function recalculateCompanyBalanceServer(array $co): float {
            $b = (float)($co['initialBalance'] ?? 2400);
            foreach ((is_array($co['ledger'] ?? null) ? $co['ledger'] : []) as $t) { $b += (float)($t['delta'] ?? 0); }
            return round($b, 2);
        }
        // Firma EXACTA de api/index.php:2733 bajo strict_types=1
        function pushCompanyNotificationServer(array &$co, string $role, string $message, string $type, int $now, ?array $target = null, ?string $privateToRole = null): void {
            $co['notifications'] = is_array($co['notifications'] ?? null) ? $co['notifications'] : [];
            $co['notifications'][] = ['role' => $role, 'message' => $message, 'type' => $type, 'timestamp' => $now, 'target' => $target];
        }
        ${helpersCode}

        // 1. Estándar Doble o Nada: descarta R1 aunque R2 sea 0 mm
        $lStd = normalizeFinalContestLaunchServer([
            'insuranceTier' => 'PREMIUM', // intento de spoofing cliente ignorado frente al 2.º arg autoritativo
            'secondLaunchActivated' => true,
            'attempt1' => ['heightMm' => 25000, 'costEurV' => 500, 'recordedAt' => 100],
            'attempt2' => ['heightMm' => 0, 'costEurV' => 500, 'recordedAt' => 200]
        ], 'STANDARD');
        assert($lStd !== null && $lStd['insuranceTier'] === 'STANDARD' && $lStd['efficiency'] === 0.0 && $lStd['officialAttempt'] === 2);

        // 2. Premium Mejor de 2: conserva R1 si R1 > R2
        $lPrem = normalizeFinalContestLaunchServer([
            'insuranceTier' => 'STANDARD',
            'secondLaunchActivated' => true,
            'attempt1' => ['heightMm' => 25000, 'costEurV' => 500, 'recordedAt' => 100],
            'attempt2' => ['heightMm' => 10000, 'costEurV' => 500, 'recordedAt' => 200]
        ], 'PREMIUM');
        assert($lPrem !== null && $lPrem['insuranceTier'] === 'PREMIUM' && $lPrem['efficiency'] === 50.0 && $lPrem['officialAttempt'] === 1);

        // 3. Sin seguro ('NONE'): prohíbe Ronda 2 aunque el cliente envíe secondLaunchActivated=true
        $lNone = normalizeFinalContestLaunchServer([
            'insuranceTier' => 'PREMIUM',
            'secondLaunchActivated' => true,
            'attempt1' => ['heightMm' => 15000, 'costEurV' => 500, 'recordedAt' => 100],
            'attempt2' => ['heightMm' => 30000, 'costEurV' => 500, 'recordedAt' => 200]
        ], 'NONE');
        assert($lNone !== null && $lNone['secondLaunchActivated'] === false && $lNone['attempt2'] === null && $lNone['efficiency'] === 30.0);

        // 4. Vuelo vacío -> devuelve null (no crea objeto zombi)
        assert(normalizeFinalContestLaunchServer(['heightMm' => null, 'costEurV' => null], 'NONE') === null);

        // 5. Wildcards: excluye TEST, duplicados de A-F y respeta tope de 2
        $wcs = normalizeFinalContestWildcardsServer(
            [
                ['cid' => 'TEST-1111', 'slot' => 'W1', 'criterion' => 'BEST_E'],
                ['cid' => 'CO-A1', 'slot' => 'W1', 'criterion' => 'BEST_E'],
                ['cid' => 'CO-A2', 'slot' => 'W1', 'criterion' => 'BEST_E', 'substituteReason' => 'AVERIA_COHETE'],
                ['cid' => 'CO-B2', 'slot' => 'W2', 'criterion' => 'BEST_IGE'],
                ['cid' => 'CO-C1', 'slot' => 'W2', 'criterion' => 'MANUAL']
            ],
            ['A' => 'CO-A1'],
            [
                'TEST-1111' => ['classGroup' => 'TEST', 'isTestCompany' => true],
                'CO-A1' => ['classGroup' => 'A'],
                'CO-A2' => ['classGroup' => 'A'],
                'CO-B2' => ['classGroup' => 'B'],
                'CO-C1' => ['classGroup' => 'C']
            ]
        );
        assert(count($wcs) === 2 && $wcs[0]['cid'] === 'CO-A2' && $wcs[1]['cid'] === 'CO-B2');

        // 6. Reembolso automático idempotente con firma estricta de pushCompanyNotificationServer
        $co = [
            'initialBalance' => 2400,
            'ledger' => [['id' => 'TX-CONTEST-INS-CO1-12345', 'delta' => -900]],
            'contestInsurance' => ['tier' => 'PREMIUM', 'paidEurV' => 900, 'purchasedAt' => 12345]
        ];
        $okRef = refundContestInsuranceForCompanyServer($co, 'CO1', 'Sustitución', 99999);
        assert($okRef === true && !isset($co['contestInsurance']) && $co['balance'] === 2400.0 && count($co['notifications']) === 1);
        $okRef2 = refundContestInsuranceForCompanyServer($co, 'CO1', 'Sustitución', 100000);
        assert($okRef2 === false && $co['balance'] === 2400.0);

        echo "PHP_PHASE5_OK";
    `;
    const out = execFileSync('php', ['-d', 'zend.assertions=1', '-d', 'assert.exception=1', '-r', phpCode], {
        encoding: 'utf8'
    });
    assert.match(out, /PHP_PHASE5_OK/);
});

test('Bloque 5 Costuras — Vuelos verificados en W1/Acta, desempate costEurV y contratos de neutralidad IGE/FIN_04 en api/gamification.php', () => {
    const ctx = createMarsketContext();
    const { state, ui } = ctx;
    const gamPhp = readUtf8('api/gamification.php');

    // 1. Neutralidad explícita en api/gamification.php (FIN_04 + computeAllCardMetricsServer)
    assert.match(gamPhp, /\$fin04InsPaid/);
    assert.match(gamPhp, /\$contestInsPaidEcon/);
    assert.match(gamPhp, /\$effectiveCapital = round\(\$effectiveCapital \+ \$contestInsPaidEcon, 2\);/);

    // 2. Desempate en PREMIUM cuando E y Altura empatan: gana menor o igual coste C (conserva R1 si empatan)
    const tieLaunch = state.resolveContestEffectiveLaunch({
        insuranceTier: 'PREMIUM',
        secondLaunchActivated: true,
        attempt1: { heightMm: 20000, costEurV: 500, recordedAt: 100 },
        attempt2: { heightMm: 20000, costEurV: 500, recordedAt: 200 }
    });
    assert.equal(tieLaunch.officialAttempt, 1);

    // 3. W1 y getCompanyActaSummary ignoran vuelos NO verificados (evita spoofing 999999 mm) y exigen vídeo Drive en W1
    state.data.companies = {
        'CO-A1': { id: 'CO-A1', name: 'Class A Winner', classGroup: 'A', balance: 2400 },
        'CO-SPOOF': {
            id: 'CO-SPOOF',
            name: 'Spoofer',
            classGroup: 'B',
            balance: 2400,
            flightTests: [
                { id: 'FT-FAKE', verified: false, heightMm: 999999, costEurV: 10, efficiency: 99999.9, videoUrl: 'https://drive.google.com/file/d/fake123456/view' },
                { id: 'FT-NOVID', verified: true, heightVerifiedMm: 30000, costVerifiedEurV: 500, efficiency: 60, videoUrl: '' }
            ]
        },
        'CO-REAL': {
            id: 'CO-REAL',
            name: 'Honest Flyer',
            classGroup: 'C',
            balance: 2400,
            flightTests: [
                { id: 'FT-VER', verified: true, heightVerifiedMm: 22000, costVerifiedEurV: 500, efficiency: 44, videoUrl: 'https://drive.google.com/file/d/real123456/view' }
            ]
        }
    };
    state.data.finalContest = state.normalizeFinalContest({
        finalists: { A: 'CO-A1', B: null, C: null, D: null, E: null, F: null }
    }, state.data.companies, []);

    const spoofActa = ui.getCompanyActaSummary({
        id: 'CO-ONLY-UNVER',
        balance: 2000,
        flightTests: [{ id: 'FT-U', verified: false, heightMm: 50000, costEurV: 100, efficiency: 500 }]
    });
    assert.equal(spoofActa.bestE, null, 'getCompanyActaSummary no debe usar vuelos sin verificar');

    const wcSug = ui.getContestWildcardSuggestions(state.data.finalContest);
    assert.equal(wcSug.suggestedW1?.cid, 'CO-REAL', 'W1 solo debe considerar vuelos verificados con vídeo válido de Google Drive');
    assert.equal(wcSug.suggestedW1?.bestVerifiedE, 44);
});

test('Bloque 5 Costuras — PHP 8.2 vivo: comprar Seguro Fase V es 100% neutral en IGE y barra FIN', { skip: !hasPhpCli() }, () => {
    const phpIgeCode = `
        declare(strict_types=1);
        require_once ${JSON.stringify(path.join(ROOT, 'api/gamification.php'))};
        $baseCo = [
            'id' => 'CO-FIN',
            'name' => 'Finalist Star',
            'classGroup' => 'A',
            'initialBalance' => 2400,
            'balance' => 1500,
            'ledger' => [
                ['id' => 'TX-ORD-1', 'delta' => -900, 'concept' => 'Materiales cohete']
            ],
            'orders' => [
                ['id' => 'ORD-1', 'status' => 'EJECUTADO', 'total' => 900]
            ],
            'deliverables' => [
                'constitution' => ['status' => 'DELIVERED_TO_TEACHER', 'driveUrl' => 'https://docs.google.com/document/d/abc123456/edit']
            ]
        ];
        $insCo = $baseCo;
        $insCo['balance'] = 600;
        $insCo['ledger'][] = ['id' => 'TX-CONTEST-INS-CO-FIN-100', 'delta' => -900, 'concept' => 'Seguro Fase V'];
        $insCo['contestInsurance'] = ['tier' => 'PREMIUM', 'paidEurV' => 900, 'purchasedAt' => 100];

        $st1 = [
            'config' => ['currentPhase' => 'IV', 'featureFlags' => ['gamification' => 'all', 'cardsAndLeague' => 'all']],
            'companies' => [
                'CO-FIN' => $baseCo,
                'CO-RIV' => ['id' => 'CO-RIV', 'name' => 'Rival', 'classGroup' => 'B', 'initialBalance' => 2400, 'balance' => 2000, 'ledger' => []]
            ]
        ];
        $st2 = $st1;
        $st2['companies']['CO-FIN'] = $insCo;

        $m1 = computeAllCardMetricsServer(null, $st1);
        $m2 = computeAllCardMetricsServer(null, $st2);
        assert($m1['CO-FIN']['ige'] === $m2['CO-FIN']['ige'], 'IGE debe ser idéntico tras comprar Seguro Fase V');
        assert($m1['CO-FIN']['bars']['FIN'] === $m2['CO-FIN']['bars']['FIN'], 'Barra FIN debe ser idéntica tras comprar Seguro Fase V');
        echo "PHP_INSURANCE_IGE_NEUTRAL_OK";
    `;
    const outPhp = execFileSync('php', ['-d', 'zend.assertions=1', '-d', 'assert.exception=1', '-r', phpIgeCode], {
        encoding: 'utf8'
    });
    assert.match(outPhp, /PHP_INSURANCE_IGE_NEUTRAL_OK/);
});
