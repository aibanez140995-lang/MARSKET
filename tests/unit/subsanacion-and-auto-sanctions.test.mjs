import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { createMarsketContext } from '../helpers/marsket-vm.mjs';

test('Subsanación >= 3 días: helpers de fecha Europe/Madrid y clamp 3..45', () => {
    const ctx = createMarsketContext();
    const { state } = ctx;

    // Salto de año: 30/12/2026 + 3 días = 02/01/2027T23:59
    const dec30 = new Date('2026-12-30T10:00:00Z');
    assert.equal(state.computeMadridSubsanacionDeadline(3, dec30), '2027-01-02T23:59');
    // Mínimo blindado a 3 días incluso si pasan 1, 0 o negativo
    assert.equal(state.computeMadridSubsanacionDeadline(1, dec30), '2027-01-02T23:59');
    assert.equal(state.computeMadridSubsanacionDeadline(-5, dec30), '2027-01-02T23:59');
    // Máximo blindado a 45 días
    assert.equal(
        state.computeMadridSubsanacionDeadline(90, new Date('2026-12-01T10:00:00Z')),
        state.computeMadridSubsanacionDeadline(45, new Date('2026-12-01T10:00:00Z'))
    );
    // Formato legible
    const lbl = state.formatSubsanacionDeadlineLabel('2027-01-02T23:59');
    assert.match(lbl, /02\/01\/2027 a las 23:59/);
});

test('Tareas de roles: getNextAction prioriza subsanación docente en CEO y departamentos propietarios', () => {
    const ctx = createMarsketContext();
    const { state, ui } = ctx;

    const futureSubDl = state.computeMadridSubsanacionDeadline(5);
    const baseCo = {
        id: 'CO-SUB-1',
        name: 'Subsanar Corp',
        classGroup: 'A',
        balance: 500,
        deliverables: {
            preliminaryReport: {
                driveUrl: 'https://docs.google.com/document/d/1abc123/edit',
                status: 'CEO_REVISION',
                returnByTeacher: true,
                returnByTeacherRole: 'FYQ',
                returnReason: 'Faltan cálculos',
                subsanacionDays: 5,
                subsanacionDeadline: futureSubDl
            },
            budgetInitial: {
                driveUrl: 'https://docs.google.com/spreadsheets/d/1eco123/edit',
                status: 'CEO_REVISION',
                returnByTeacher: true,
                returnByTeacherRole: 'ECO',
                returnReason: 'Revisar suma',
                subsanacionDays: 5,
                subsanacionDeadline: futureSubDl
            },
            lenAd: {
                driveUrl: 'https://docs.google.com/document/d/1mkt123/edit',
                status: 'CEO_REVISION',
                returnByTeacher: true,
                returnByTeacherRole: 'LEN',
                returnReason: 'Revisar slogan',
                subsanacionDays: 5,
                subsanacionDeadline: futureSubDl
            },
            decisionDiary_dec: {
                driveUrl: 'https://docs.google.com/document/d/1ops123/edit',
                status: 'CEO_REVISION',
                returnByTeacher: true,
                returnByTeacherRole: 'LYE',
                returnReason: 'Completar diario',
                subsanacionDays: 5,
                subsanacionDeadline: futureSubDl
            }
        },
        orders: [],
        marketingCampaigns: [],
        aiPrompts: [],
        cart: [],
        pressReleases: {}
    };

    state.data = state.migrate({ config: { currentPhase: 'I' }, companies: { 'CO-SUB-1': baseCo } });

    const roleChecks = [
        ['CEO', 'dashboard', 'ceo-executive-tray'],
        ['TECNICO', 'role_deliverables', null],
        ['FINANZAS', 'role_deliverables', null],
        ['MARKETING', 'role_deliverables', null],
        ['OPERACIONES_IA', 'role_deliverables', null]
    ];

    for (const [role, expectedView, expectedAnchor] of roleChecks) {
        state.user = { admin: false, coId: 'CO-SUB-1', role };
        const act = ui.getStudentNextStep(baseCo, role);
        assert.equal(act.missionLabel, 'Subsanación docente', `Rol ${role} debe priorizar Subsanación docente`);
        assert.equal(act.directActionView, expectedView, `Rol ${role} debe navegar a ${expectedView}`);
        if (expectedAnchor) assert.equal(act.anchorId, expectedAnchor);
        assert.ok(act.dlBadge && /EN PLAZO|CIERRE INMINENTE|ESTA SEMANA/.test(act.dlBadge.text), `Rol ${role} debe mostrar cuenta atrás del plazo de subsanación`);
    }
});

test('Art. 12: baremo actualizado (<=24h -10, 24h-7d -100, >7d -200) en config y UI docente', () => {
    const cfgSrc = fs.readFileSync('js/config.js', 'utf8');
    const mgmtSrc = fs.readFileSync('js/ui-docente-management.js', 'utf8');

    assert.ok(cfgSrc.includes('Retraso inferior o igual a 24 horas efectivas'));
    assert.ok(cfgSrc.includes('Retraso de entre 24 horas y 7 días efectivos'));
    assert.ok(cfgSrc.includes('Retraso superior a 7 días efectivos'));
    assert.ok(mgmtSrc.includes('effHours <= 24 ? -10 : (effHours <= 168 ? -100 : -200)'));
    assert.ok(mgmtSrc.includes('openRetroactiveLateSanctionsModal'));
    assert.ok(mgmtSrc.includes('toggleAutoLateSanctions'));
    assert.ok(mgmtSrc.includes('applyRetroactiveLateSanctions'));
});

test('Contratos PHP: subsanación >= 3d, auto-escalado con subsanacionDeadline y Art. 12 automático + retroactivo', () => {
    const php = fs.readFileSync('api/index.php', 'utf8');

    // Subsanación >= 3 días
    assert.ok(php.includes('function computeMadridSubsanacionDeadlineServer('));
    assert.ok(php.includes("'INVALID_SUBSANACION_DAYS'"));
    assert.ok(php.includes("'subsanacionDays' => $subsanacionDays"));
    assert.ok(php.includes("'subsanacionDeadline' => $subsanacionDeadline"));
    assert.ok(php.includes("['resubmittedOnTime'] ="));
    assert.ok(php.includes("subDlAuto = ($cameFromTeacher && !empty($doc['subsanacionDeadline']))"));

    // Motor sanciones automáticas Art. 12
    assert.ok(php.includes('function evaluateDeliverableLateSanctionServer('));
    assert.ok(php.includes('function applyAutoLateSanctionToCompanyServer('));
    assert.ok(php.includes('function maybeApplyAutoLateSanctionsServer('));
    assert.ok(php.includes('$effHours <= 24.0'));
    assert.ok(php.includes('$effHours <= 168.0'));
    assert.ok(php.includes("'MISSING_OVER_7D'"));
    assert.ok(php.includes("'DELIVERED_LATE'"));
    assert.ok(php.includes("'AUTO-SANC-ART12-'"));
    assert.ok(php.includes("in_array($sancId, $revokedIds, true)"));
    assert.ok(php.includes("isTestCompanyArr($co, $cid)"));
    assert.ok(php.includes("if ($endpoint === 'admin/late-sanctions')"));
    assert.ok(php.includes("'COORD_ONLY'"));
    assert.ok(php.includes("if (array_key_exists('autoLateSanctions', $currCfg)) $incCfg['autoLateSanctions'] = $currCfg['autoLateSanctions'];"));
});
