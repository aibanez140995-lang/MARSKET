import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';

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

test('Bloque 4 — api/db.php crea tabla peer_evaluations (user_version 1141) y syncStateMeta es monótono', () => {
    const dbPhp = readUtf8('api/db.php');
    assert.match(dbPhp, /CREATE TABLE IF NOT EXISTS peer_evaluations\s*\(/);
    assert.match(dbPhp, /PRIMARY KEY\s*\(\s*company_id,\s*phase,\s*rater_role,\s*target_role\s*\)/);
    assert.match(dbPhp, /idx_peer_eval_phase_co/);
    assert.match(dbPhp, /PRAGMA user_version\s*=\s*1141/);
    assert.match(dbPhp, /MAX\(COALESCE\(\(SELECT shared_updated_at FROM state_meta WHERE id = 'current'\), 0\), :su\)/);
});

test('Bloque 4 — api/peer_eval.php cumple strict_types, contrato unificado y está en deploy-cdmon.mjs', () => {
    const peerPhp = readUtf8('api/peer_eval.php');
    const deployJs = readUtf8('tools/deploy-cdmon.mjs');
    assert.match(peerPhp, /declare\(strict_types=1\);/);
    assert.match(peerPhp, /function submitPeerEvaluationServer\(/);
    assert.match(peerPhp, /function buildPeerEvaluationReportServer\(/);
    assert.match(peerPhp, /function reopenPeerEvaluationRoleServer\(/);
    assert.match(peerPhp, /function exportPeerEvaluationsBackupServer\(/);
    assert.match(peerPhp, /function restorePeerEvaluationsBackupServer\(/);
    assert.match(peerPhp, /parseStrictPeerEvalIntScoreServer/);
    assert.match(peerPhp, /parsePeerEvalTsMsServer/);
    assert.match(peerPhp, /\$hasNormalPeers = \(\$normalPeerCount > 0\);/);
    assert.match(peerPhp, /PEER_EVAL_ALREADY_SUBMITTED/);
    assert.match(peerPhp, /MVP_VACANT/);
    assert.match(peerPhp, /INVALID_MVP/);
    assert.match(peerPhp, /REASON_REQUIRED/);
    assert.match(peerPhp, /'robustPeerMean'\s*=>/);
    assert.match(peerPhp, /'submittedRaters'\s*=>/);
    assert.match(peerPhp, /'redAlertRoles'\s*=>/);
    assert.match(peerPhp, /'selfGapAlerts'\s*=>/);
    assert.match(peerPhp, /'outlierRaters'\s*=>/);
    assert.match(peerPhp, /'silencePact'\s*=>/);
    assert.match(peerPhp, /\$w = \$isOutlier \? 0\.5 : 1\.0;/);
    assert.match(deployJs, /'api\/peer_eval\.php'/);
});

test('Bloque 4 — api/index.php expone endpoints atómicos, reconcilia company_state, blinda auxRoleRequest y reinicia peerEvalPhase en reset', () => {
    const idxPhp = readUtf8('api/index.php');
    assert.match(idxPhp, /require_once __DIR__ \. '\/peer_eval\.php';/);
    assert.match(idxPhp, /'peer-eval\/submit'/);
    assert.match(idxPhp, /'peer-eval\/report'/);
    assert.match(idxPhp, /'peer-eval\/reopen'/);
    assert.match(idxPhp, /myPeerEvalSubmittedPhases/);
    assert.match(idxPhp, /hasActiveAuxiliar/);
    assert.match(idxPhp, /peerEvalPhase/);
    assert.match(idxPhp, /peerEvalPhaseUpdatedAt/);
    assert.match(idxPhp, /_peerEvaluationsBackup/);
    assert.match(idxPhp, /unset\(\$state\['_peerEvaluationsBackup'\]\);/);
    assert.match(idxPhp, /exportPeerEvaluationsBackupServer\(\$pdo\)/);
    assert.match(idxPhp, /restorePeerEvaluationsBackupServer\(\$pdo,/);
    assert.match(idxPhp, /DELETE FROM peer_evaluations WHERE company_id = :cid/);
    assert.match(idxPhp, /\$incAuxReqSt = strtoupper\(trim\(\(string\)\(\$incCo\['auxRoleRequest'\]\['status'\] \?\? ''\)\)\);/);
    assert.match(idxPhp, /\$currentState\['config'\]\['peerEvalPhase'\] = 'OFF';/);
    assert.match(idxPhp, /MAX\(shared_updated_at \+ 1, :su\)/);
});

test('Bloque 4 — js/state.js, js/auth.js y js/ui-docente-core.js protegen PC compartido y purgan _peerEvaluationsBackup', () => {
    const stateJs = readUtf8('js/state.js');
    const authJs = readUtf8('js/auth.js');
    const docCore = readUtf8('js/ui-docente-core.js');
    assert.match(stateJs, /peerEvalPhase:\s*'OFF'/);
    assert.match(stateJs, /peerEvalPhaseUpdatedAt/);
    assert.match(stateJs, /delete clean\._peerEvaluationsBackup;/);
    assert.match(stateJs, /delete co\.myPeerEvalSubmittedPhases;/);
    assert.match(stateJs, /async submitPeerEvaluation\(phase,\s*ratings,\s*mvpRole\)/);
    assert.match(stateJs, /async fetchPeerEvalReport\(phase\)/);
    assert.match(stateJs, /return \{ ok: true, report: data, data \};/);
    assert.match(stateJs, /async reopenPeerEvalRole\(companyId,\s*phase,\s*raterRole\)/);
    assert.match(stateJs, /delete co\.contestInsurance;/);
    assert.match(authJs, /state\.data = state\.migrate\(JSON\.parse\(JSON\.stringify\(DEFAULT_STATE\)\)\);/);
    assert.match(authJs, /ui\._peerEvalDraft\s*=\s*null;/);
    assert.match(authJs, /ui\._peerEvalReportCache\s*=\s*null;/);
    assert.match(authJs, /ui\._peerEvalReportError\s*=\s*null;/);
    assert.match(authJs, /ui\._adminPeerEvalPhase\s*=\s*null;/);
    assert.match(docCore, /\/api\/state\?action=get_backup&type=live/);
    assert.match(docCore, /delete candidateData\._peerEvaluationsBackup;/);
});

test('Bloque 4 — UI Alumnado cumple Zero-Text, ancla #peer-eval-card, banner Home, payload mapa y sin Vacante en autoevaluación', () => {
    const empCore = readUtf8('js/ui-empresa-core.js');
    const empGov = readUtf8('js/ui-empresa-gov-brand.js');
    assert.match(empCore, /Coevaluación de Fase/);
    assert.match(empCore, /anchorId:\s*'peer-eval-card'/);
    assert.match(empGov, /id="peer-eval-card"/);
    const startIdx = empGov.indexOf('renderStudentPeerEvalCard(co) {');
    assert.ok(startIdx > 0, 'renderStudentPeerEvalCard(co) { debe existir');
    const cardFnSrc = empGov.slice(startIdx);
    assert.doesNotMatch(cardFnSrc, /<textarea/i, 'Prohibido textarea (Zero-Text)');
    assert.doesNotMatch(cardFnSrc, /type="text"/i, 'Prohibido input[type=text] (Zero-Text)');
    assert.match(cardFnSrc, /!\s*isSelf\s*\?[\s\S]*Vacante/, 'Puesto vacante solo en compañeros, nunca en autoevaluación');
    assert.match(cardFnSrc, /col-span-full sm:col-span-1/);
    assert.match(cardFnSrc, /escapeJsArg\(/);
    assert.match(empGov, /ratingsPayload\[r\]\s*=\s*\{/, 'submitStudentPeerEval debe enviar mapa keyed por rol como exige api/peer_eval.php');
});

test('Bloque 4 — UI Docente integra Mapa de Calor anti-bucle, _sessionEpoch, sticky top-0, CSV sanitizado y aviso orientativo', () => {
    const docCore = readUtf8('js/ui-docente-core.js');
    const docEval = readUtf8('js/ui-docente-eval.js');
    const uiCore = readUtf8('js/ui-core.js');
    assert.match(docCore, /navigateAdmin\('peer_eval'\)/);
    assert.match(docCore, /id:\s*'peer_eval'/);
    assert.match(docCore, /case 'peer_eval':/);
    assert.match(uiCore, /'peer_eval'/);
    assert.match(docEval, /renderAdminPeerEval\(\)/);
    assert.match(docEval, /const myEpoch = state\._sessionEpoch;/);
    assert.match(docEval, /if \(state\._sessionEpoch !== myEpoch \|\| !state\.user\?\.admin\) return;/);
    assert.match(docEval, /_peerEvalReportError/);
    assert.match(docEval, /if \(!report && !isLoading && !reportError\)/);
    assert.match(docEval, /exportPeerEvalCSV\(\)/);
    assert.match(docEval, /setPeerEvalPhaseCoord\(/);
    assert.match(docEval, /confirmReopenPeerEvalRole\(/);
    assert.match(docEval, /escapeCSVCell/);
    assert.match(docEval, /sticky top-0/);
    assert.match(docEval, /sticky left-0/);
    assert.match(docEval, /No modifica automáticamente el Acta ni el IGE/);
    assert.match(docEval, /≥2 rojos/);
    assert.match(docEval, /text-base sm:text-xs/);
});

test('Bloque 4 — Clases Tailwind usadas en nuevos bloques existen exactamente en css/tailwind.css y respetan paleta Cyberpunk', () => {
    const twCss = readUtf8('css/tailwind.css');
    const docEval = readUtf8('js/ui-docente-eval.js');
    const empGov = readUtf8('js/ui-empresa-gov-brand.js');
    const peerEvalSection = docEval.slice(docEval.indexOf('_getDefaultAdminPeerEvalPhase()'))
        + empGov.slice(empGov.indexOf('_normalizePeerEvalRoleClient('));

    assert.doesNotMatch(peerEvalSection, /\b(bg|text|border|ring)-(purple|indigo|orange)-/, 'No usar colores fuera de la paleta Cyberpunk');
    assert.doesNotMatch(peerEvalSection, /\bcol-span-3\b/, 'col-span-3 no está compilada; usar col-span-full');
    assert.doesNotMatch(peerEvalSection, /\bring-red-500(?![/\w-])/, 'ring-red-500 sin opacidad no está compilada; usar ring-red-500/60');

    const exactSelectors = [
        '.min-h-\\[44px\\]',
        '.col-span-full',
        '.w-20',
        '.min-w-\\[200px\\]',
        '.max-h-\\[70vh\\]',
        '.sticky',
        '.ring-1',
        '.ring-red-500\\/60',
        '.bg-red-950\\/20',
        '.bg-cyan-950\\/35',
        '.bg-emerald-950\\/25'
    ];
    for (const sel of exactSelectors) {
        const re = new RegExp(sel.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '(?:\\s*\\{|\\s*,|:)');
        assert.match(twCss, re, `Selector Tailwind exacto faltante en css/tailwind.css: ${sel}`);
    }
});

test('Bloque 4 — PHP 8.2 vivo: submit, 1-shot 409, validaciones, reapertura, AUXILIAR y 3 detectores TRIZ exactos', { skip: !hasPhpCli() }, () => {
    const phpCode = `
        declare(strict_types=1);
        require_once ${JSON.stringify(path.join(ROOT, 'api/peer_eval.php'))};
        $pdo = new PDO('sqlite::memory:');
        $pdo->setAttribute(PDO::ATTR_ERRMODE, PDO::ERRMODE_EXCEPTION);
        ensurePeerEvaluationsTableServer($pdo);

        $state = [
            'config' => [
                'peerEvalPhase' => 'II',
                'deliverableSchedule' => [
                    'preliminaryReport' => ['deadline' => '2025-12-15T23:59']
                ]
            ],
            'companies' => [
                'CO-1' => [
                    'name' => 'Nova Rocket',
                    'classGroup' => 'A',
                    'auxRoleDept' => 'TECNICO',
                    'auxRoleRequest' => ['status' => 'INACTIVO'],
                    'deliverables' => [
                        'preliminaryReport' => ['status' => 'DELIVERED_TO_TEACHER', 'firstDeliveredAt' => '2025-12-10T12:00:00.000Z']
                    ],
                    'inactivityReports' => [
                        ['id' => 'HR-1', 'status' => 'PENDIENTE', 'reportedDept' => 'MARKETING']
                    ]
                ],
                'CO-2' => [
                    'name' => 'Silent Star',
                    'classGroup' => 'A',
                    'deliverables' => [
                        'preliminaryReport' => ['status' => 'DELIVERED_TO_TEACHER', 'firstDeliveredAt' => '2025-12-10T12:00:00.000Z']
                    ],
                    'inactivityReports' => [
                        ['id' => 'HR-2', 'status' => 'PENDIENTE', 'reportedDept' => 'FINANZAS']
                    ]
                ],
                'CO-3' => [
                    'name' => 'Healthy Team',
                    'classGroup' => 'A',
                    'deliverables' => [
                        'preliminaryReport' => ['status' => 'DELIVERED_TO_TEACHER', 'firstDeliveredAt' => '2025-12-10T12:00:00.000Z']
                    ],
                    'inactivityReports' => []
                ],
                'CO-4' => [
                    'name' => 'Late Silent Team',
                    'classGroup' => 'A',
                    'deliverables' => [
                        'preliminaryReport' => ['status' => 'DELIVERED_TO_TEACHER', 'firstDeliveredAt' => '2025-12-16T10:00:00.000Z']
                    ],
                    'inactivityReports' => []
                ],
                'TEST-1111' => [
                    'name' => 'Sandbox Co',
                    'classGroup' => 'TEST',
                    'isTestCompany' => true,
                    'auxRoleDept' => null,
                    'auxRoleRequest' => ['status' => 'INACTIVO']
                ]
            ]
        ];

        // 0. AUXILIAR desactivado con auxRoleDept residual -> NO cuenta como activo (5 puestos)
        assert(hasActiveAuxiliarForCompanyServer($state['companies']['CO-1'], 'CO-1') === false);

        // 1. Validación motivo obligatorio en amarillo/rojo + rechazo de float 2.7
        $badFloat = submitPeerEvaluationServer($pdo, $state, 'CO-1', 'CEO', [
            'phase' => 'II',
            'mvpRole' => 'TECNICO',
            'ratings' => [
                'CEO' => ['score' => 2.7],
                'TECNICO' => ['score' => 3],
                'FINANZAS' => ['score' => 3],
                'MARKETING' => ['score' => 3],
                'OPERACIONES_IA' => ['score' => 3]
            ]
        ], 1700000000000);
        assert($badFloat['ok'] === false && $badFloat['error'] === 'INVALID_SELF_SCORE');

        $badReason = submitPeerEvaluationServer($pdo, $state, 'CO-1', 'CEO', [
            'phase' => 'II',
            'mvpRole' => 'TECNICO',
            'ratings' => [
                'CEO' => ['score' => 3],
                'TECNICO' => ['score' => 3],
                'FINANZAS' => ['score' => 2],
                'MARKETING' => ['score' => 1, 'reasonCode' => 'APOYO'],
                'OPERACIONES_IA' => ['score' => 3]
            ]
        ], 1700000000000);
        assert($badReason['ok'] === false && $badReason['error'] === 'REASON_REQUIRED');

        // 2. Validación MVP vacante prohibido
        $badMvpVac = submitPeerEvaluationServer($pdo, $state, 'CO-1', 'CEO', [
            'phase' => 'II',
            'mvpRole' => 'TECNICO',
            'ratings' => [
                'CEO' => ['score' => 3],
                'TECNICO' => ['score' => 0],
                'FINANZAS' => ['score' => 3],
                'MARKETING' => ['score' => 3],
                'OPERACIONES_IA' => ['score' => 3]
            ]
        ], 1700000000000);
        assert($badMvpVac['ok'] === false && $badMvpVac['error'] === 'MVP_VACANT');

        // 3. Envío válido + bloqueo 1-shot 409
        $ok1 = submitPeerEvaluationServer($pdo, $state, 'CO-1', 'CEO', [
            'phase' => 'II',
            'mvpRole' => 'OPERACIONES_IA',
            'ratings' => [
                'CEO' => ['score' => 3],
                'TECNICO' => ['score' => 3],
                'FINANZAS' => ['score' => 3],
                'MARKETING' => ['score' => 1, 'reasonCode' => 'PUNTUALIDAD'],
                'OPERACIONES_IA' => ['score' => 3]
            ]
        ], 1700000000001);
        assert($ok1['ok'] === true);
        $dup = submitPeerEvaluationServer($pdo, $state, 'CO-1', 'CEO', [
            'phase' => 'II',
            'mvpRole' => 'TECNICO',
            'ratings' => [
                'CEO' => ['score' => 3],
                'TECNICO' => ['score' => 3],
                'FINANZAS' => ['score' => 3],
                'MARKETING' => ['score' => 3],
                'OPERACIONES_IA' => ['score' => 3]
            ]
        ], 1700000000002);
        assert($dup['ok'] === false && $dup['status'] === 409 && $dup['error'] === 'PEER_EVAL_ALREADY_SUBMITTED');

        // 4. Más envíos en CO-1: >=2 rojos, HIGH_GAP, MODEST (sin necesitar MVP), OUTLIER_RATER (0.5x y sin contaminar topReason)
        submitPeerEvaluationServer($pdo, $state, 'CO-1', 'TECNICO', [
            'phase' => 'II',
            'mvpRole' => 'CEO',
            'ratings' => [
                'CEO' => ['score' => 3],
                'TECNICO' => ['score' => 1, 'reasonCode' => 'CALIDAD'],
                'FINANZAS' => ['score' => 3],
                'MARKETING' => ['score' => 1, 'reasonCode' => 'PUNTUALIDAD'],
                'OPERACIONES_IA' => ['score' => 3]
            ]
        ], 1700000000003);
        submitPeerEvaluationServer($pdo, $state, 'CO-1', 'FINANZAS', [
            'phase' => 'II',
            'mvpRole' => 'CEO',
            'ratings' => [
                'CEO' => ['score' => 3],
                'TECNICO' => ['score' => 3],
                'FINANZAS' => ['score' => 3],
                'MARKETING' => ['score' => 1, 'reasonCode' => 'APOYO'],
                'OPERACIONES_IA' => ['score' => 3]
            ]
        ], 1700000000004);
        // MARKETING se pone 3 (HIGH_GAP) y pone 1 a todos los demás (OUTLIER_RATER, media emitida 1.0 <= 1.25)
        submitPeerEvaluationServer($pdo, $state, 'CO-1', 'MARKETING', [
            'phase' => 'II',
            'mvpRole' => 'CEO',
            'ratings' => [
                'CEO' => ['score' => 1, 'reasonCode' => 'APOYO'],
                'TECNICO' => ['score' => 1, 'reasonCode' => 'APOYO'],
                'FINANZAS' => ['score' => 1, 'reasonCode' => 'APOYO'],
                'MARKETING' => ['score' => 3],
                'OPERACIONES_IA' => ['score' => 1, 'reasonCode' => 'APOYO']
            ]
        ], 1700000000005);

        // 5. CO-2 todos 3 con HR pendiente -> SILENCE_PACT = true; CO-3 sano a tiempo -> false; CO-4 entrega tardía ISO -> true (ENTREGAS_RETRASADAS)
        foreach (['CO-2', 'CO-3', 'CO-4'] as $cidS) {
            foreach (['CEO', 'TECNICO', 'FINANZAS'] as $rr) {
                submitPeerEvaluationServer($pdo, $state, $cidS, $rr, [
                    'phase' => 'II',
                    'mvpRole' => ($rr === 'CEO' ? 'TECNICO' : 'CEO'),
                    'ratings' => [
                        'CEO' => ['score' => 3],
                        'TECNICO' => ['score' => 3],
                        'FINANZAS' => ['score' => 3],
                        'MARKETING' => ['score' => 3],
                        'OPERACIONES_IA' => ['score' => 3]
                    ]
                ], 1700000000010);
            }
        }

        // 6. TEST-1111 con AUXILIAR enviando -> expectedCount sube a 6 (nunca 6/5)
        submitPeerEvaluationServer($pdo, $state, 'TEST-1111', 'AUXILIAR', [
            'phase' => 'II',
            'mvpRole' => 'CEO',
            'ratings' => [
                'CEO' => ['score' => 3],
                'TECNICO' => ['score' => 3],
                'FINANZAS' => ['score' => 3],
                'MARKETING' => ['score' => 3],
                'OPERACIONES_IA' => ['score' => 3],
                'AUXILIAR' => ['score' => 3]
            ]
        ], 1700000000020);

        $rep = buildPeerEvaluationReportServer($pdo, $state, 'II', true);
        $c1 = $rep['companies']['CO-1'];
        $c2 = $rep['companies']['CO-2'];
        $c3 = $rep['companies']['CO-3'];
        $c4 = $rep['companies']['CO-4'];
        $ct = $rep['companies']['TEST-1111'];

        assert(in_array('MARKETING', $c1['redAlertRoles'], true));
        assert($c1['roles']['MARKETING']['topReason'] === 'PUNTUALIDAD');
        assert($c1['roles']['CEO']['topReason'] === null, 'Outlier no debe contaminar topReason de CEO');
        // Media ponderada 0.5x de CEO: recibe 3 (TECNICO, w=1), 3 (FINANZAS, w=1), 1 (MARKETING outlier, w=0.5) => (3+3+0.5)/2.5 = 2.6
        assert(abs($c1['roles']['CEO']['robustPeerMean'] - 2.6) < 0.001);
        assert(count($c1['outlierRaters']) === 1 && $c1['outlierRaters'][0]['raterRole'] === 'MARKETING');
        $gapTypes = [];
        foreach ($c1['selfGapAlerts'] as $ga) { $gapTypes[$ga['role']] = $ga['type']; }
        assert(($gapTypes['MARKETING'] ?? '') === 'HIGH_GAP');
        assert(($gapTypes['TECNICO'] ?? '') === 'MODEST', 'TECNICO debe ser MODEST con auto=1 y media=2.6 sin necesitar MVP');
        assert(in_array('CEO', $c1['submittedRaters'], true));
        assert($c2['silencePact'] === true && in_array('HR_PENDIENTE', $c2['silencePactReasons'], true));
        assert($c3['silencePact'] === false, 'Equipo sano sin HR ni retrasos ni loginStats no debe dar falso positivo SILENCE_PACT');
        assert($c4['silencePact'] === true && in_array('ENTREGAS_RETRASADAS', $c4['silencePactReasons'], true), 'CO-4 con entrega ISO tardía frente a deadline datetime-local debe disparar ENTREGAS_RETRASADAS');
        assert($ct['expectedCount'] === 6 && isset($ct['roles']['AUXILIAR']));

        // 7. Reapertura
        $reop = reopenPeerEvaluationRoleServer($pdo, 'CO-1', 'II', 'CEO');
        assert($reop['ok'] === true && $reop['deletedRows'] === 5);
        $mine = getMyPeerEvalSubmittedPhasesServer($pdo, 'CO-1', 'CEO');
        assert(!in_array('II', $mine, true));

        // 8. Backup & Restore fuerza reason_code=null en verde/vacante
        $bk = exportPeerEvaluationsBackupServer($pdo);
        $bk[] = [
            'company_id' => 'CO-3', 'phase' => 'III', 'rater_role' => 'CEO', 'target_role' => 'TECNICO',
            'score' => 3, 'reason_code' => 'APOYO', 'is_mvp' => 0, 'created_at' => 1700000000030
        ];
        restorePeerEvaluationsBackupServer($pdo, $bk);
        $chkRc = $pdo->query("SELECT reason_code FROM peer_evaluations WHERE company_id='CO-3' AND phase='III' AND rater_role='CEO' AND target_role='TECNICO'")->fetchColumn();
        assert($chkRc === null || $chkRc === '');

        echo "PHP_PEER_EVAL_OK";
    `;
    const out = execFileSync('php', ['-d', 'zend.assertions=1', '-d', 'assert.exception=1', '-r', phpCode], {
        encoding: 'utf8'
    });
    assert.match(out, /PHP_PEER_EVAL_OK/);
});
