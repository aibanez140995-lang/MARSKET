import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { execFileSync, spawnSync } from 'node:child_process';
import { createMarsketContext } from '../helpers/marsket-vm.mjs';

test('Sub-bloque B: normalizeContestInsuranceConfig y ventanas Europe/Madrid (tri-estado auto/force_open/force_closed)', () => {
    const { state } = createMarsketContext();

    // Legado con open: true y sin purchaseOpenDate -> force_open
    const legacyOpen = state.normalizeContestInsuranceConfig({ open: true, standardPrice: 450, premiumPrice: 850 });
    assert.equal(legacyOpen.override, 'force_open');
    assert.equal(legacyOpen.standardPrice, 450);
    assert.equal(legacyOpen.premiumPrice, 850);
    assert.equal(legacyOpen.noticeOpenDate, '2027-02-15');
    assert.equal(state.isContestInsurancePurchaseOpen({ published: false, insuranceConfig: legacyOpen }, Date.UTC(2027, 0, 1)), true);
    assert.equal(state.isContestInsurancePurchaseOpen({ published: true, insuranceConfig: legacyOpen }, Date.UTC(2027, 0, 1)), false);

    // Modo auto con fechas Europe/Madrid (CEST UTC+2 en mayo 2027: 10:00 Madrid = 08:00 UTC)
    const autoCfg = {
        open: false,
        override: 'auto',
        noticeOpenDate: '2027-02-15',
        purchaseOpenDate: '2027-05-10T10:00',
        purchaseCloseDate: '2027-05-18T20:00',
        standardPrice: 500,
        premiumPrice: 900
    };
    const fcAuto = { published: false, insuranceConfig: autoCfg };

    // Antes de noticeOpenDate
    assert.equal(state.isContestInsuranceNoticeActive(fcAuto, Date.UTC(2027, 1, 14, 22, 59, 0)), false);
    // Justo tras noticeOpenDate (CET UTC+1 en febrero: 2027-02-15 00:00 Madrid = 2027-02-14 23:00 UTC)
    assert.equal(state.isContestInsuranceNoticeActive(fcAuto, Date.UTC(2027, 1, 14, 23, 0, 0)), true);
    assert.equal(state.isContestInsurancePurchaseOpen(fcAuto, Date.UTC(2027, 1, 14, 23, 0, 0)), false);

    // 1 min antes de purchaseOpenDate (07:59 UTC = 09:59 CEST)
    assert.equal(state.isContestInsurancePurchaseOpen(fcAuto, Date.UTC(2027, 4, 10, 7, 59, 0)), false);
    // Exacto purchaseOpenDate (08:00 UTC = 10:00 CEST)
    assert.equal(state.isContestInsurancePurchaseOpen(fcAuto, Date.UTC(2027, 4, 10, 8, 0, 0)), true);
    // Exacto purchaseCloseDate (18:00 UTC = 20:00 CEST)
    assert.equal(state.isContestInsurancePurchaseOpen(fcAuto, Date.UTC(2027, 4, 18, 18, 0, 0)), true);
    // 1 min después de purchaseCloseDate
    assert.equal(state.isContestInsurancePurchaseOpen(fcAuto, Date.UTC(2027, 4, 18, 18, 1, 0)), false);

    // force_closed anula fechas
    const fcForcedClosed = { published: false, insuranceConfig: { ...autoCfg, override: 'force_closed' } };
    assert.equal(state.isContestInsurancePurchaseOpen(fcForcedClosed, Date.UTC(2027, 4, 12, 10, 0, 0)), false);
    // force_open anula fechas
    const fcForcedOpen = { published: false, insuranceConfig: { ...autoCfg, override: 'force_open' } };
    assert.equal(state.isContestInsurancePurchaseOpen(fcForcedOpen, Date.UTC(2027, 0, 5, 10, 0, 0)), true);
});

test('Sub-bloque B: paridad PHP normalizeFinalContestInsuranceConfigServer / purchaseOpen / noticeActive', (t) => {
    const phpCheck = spawnSync('php', ['-v'], { encoding: 'utf8' });
    if (phpCheck.error || phpCheck.status !== 0) {
        t.skip('PHP CLI no disponible en este entorno local (se ejecuta en CI PHP 8.2)');
        return;
    }
    const phpCode = `
        $src = file_get_contents('api/index.php');
        preg_match('/function parseContestInsuranceDateMsServer[\\s\\S]*?function normalizeFinalContestWildcardsServer/m', $src, $m);
        if (!$m) { fwrite(STDERR, "no match\\n"); exit(2); }
        $body = preg_replace('/function normalizeFinalContestWildcardsServer$/', '', $m[0]);
        eval($body);
        $auto = ['open' => false, 'override' => 'auto', 'noticeOpenDate' => '2027-02-15', 'purchaseOpenDate' => '2027-05-10T10:00', 'purchaseCloseDate' => '2027-05-18T20:00', 'standardPrice' => 500, 'premiumPrice' => 900];
        $fcAuto = ['published' => false, 'insuranceConfig' => $auto];
        echo json_encode([
            'legacyOverride' => normalizeFinalContestInsuranceConfigServer(['open' => true])['override'],
            'noticeBefore' => isContestInsuranceNoticeActiveServer($fcAuto, strtotime('2027-02-14 22:59:00 UTC') * 1000),
            'noticeAt' => isContestInsuranceNoticeActiveServer($fcAuto, strtotime('2027-02-14 23:00:00 UTC') * 1000),
            'purchBefore' => isContestInsurancePurchaseOpenServer($fcAuto, strtotime('2027-05-10 07:59:00 UTC') * 1000),
            'purchAt' => isContestInsurancePurchaseOpenServer($fcAuto, strtotime('2027-05-10 08:00:00 UTC') * 1000),
            'purchAfter' => isContestInsurancePurchaseOpenServer($fcAuto, strtotime('2027-05-18 18:01:00 UTC') * 1000),
            'forceClosed' => isContestInsurancePurchaseOpenServer(['published' => false, 'insuranceConfig' => array_merge($auto, ['override' => 'force_closed'])], strtotime('2027-05-12 10:00:00 UTC') * 1000),
            'forceOpen' => isContestInsurancePurchaseOpenServer(['published' => false, 'insuranceConfig' => array_merge($auto, ['override' => 'force_open'])], strtotime('2027-01-05 10:00:00 UTC') * 1000)
        ]);
    `;
    const out = execFileSync('php', ['-r', phpCode], { encoding: 'utf8' });
    const res = JSON.parse(out);
    assert.deepEqual(res, {
        legacyOverride: 'force_open',
        noticeBefore: false,
        noticeAt: true,
        purchBefore: false,
        purchAt: true,
        purchAfter: false,
        forceClosed: false,
        forceOpen: true
    });
});

test('Sub-bloque B: hueco dinámico del CEO respeta precedencia por fase (F1/F2 AESA, F3/F4 Duelos/Liga/AESA, F5 Seguro)', () => {
    const { state, ui } = createMarsketContext();
    state.data = state.data || {};
    state.data.config = state.data.config || {};
    state.data.config.featureFlags = { medals: 'off', cards: 'off', league: 'all', brent: 'off', duels: 'all' };
    state.data.finalContest = {
        ...state.createDefaultFinalContest(),
        finalists: { A: 'CO-1', B: null, C: null, D: null, E: null, F: null },
        insuranceConfig: { open: true, override: 'force_open', noticeOpenDate: '2027-02-15', purchaseOpenDate: '', purchaseCloseDate: '', standardPrice: 500, premiumPrice: 900 }
    };
    state.user = { coId: 'CO-1', role: 'CEO', admin: false, isVip: false };

    const coNoLic = { id: 'CO-1', classGroup: 'A', balance: 1000, launchLicense: { status: 'SIN_SOLICITAR' }, contracts: {}, deliverables: {} };
    const coWithLic = { ...coNoLic, launchLicense: { status: 'APROBADA' } };

    // F3 sin AESA -> prioriza AESA
    ui.getCurrentPhaseInfo = () => ({ key: 'III' });
    assert.equal(ui.getStudentHomeTools(coNoLic, 'CEO')[1].id, 'aesa');
    // F3 con AESA y duels ON -> Duelos
    assert.equal(ui.getStudentHomeTools(coWithLic, 'CEO')[1].id, 'duels');
    // F4 con AESA y duels ON -> Duelos
    ui.getCurrentPhaseInfo = () => ({ key: 'IV' });
    assert.equal(ui.getStudentHomeTools(coWithLic, 'CEO')[1].id, 'duels');
    // F4 con AESA, duels OFF, league ON -> Liga
    state.data.config.featureFlags.duels = 'off';
    assert.equal(ui.getStudentHomeTools(coWithLic, 'CEO')[1].id, 'league');
    // F5 -> Seguro de 2.º Lanzamiento
    ui.getCurrentPhaseInfo = () => ({ key: 'V' });
    const f5Tool = ui.getStudentHomeTools(coWithLic, 'CEO')[1];
    assert.equal(f5Tool.id, 'insurance');
    assert.equal(f5Tool.badge, '🟢 Abierta');
});

test('Sub-bloque B: anclas y utilidades Tailwind clave existen en el repo', () => {
    const contestJs = fs.readFileSync('js/ui-docente-contest.js', 'utf8');
    const mgmtJs = fs.readFileSync('js/ui-docente-management.js', 'utf8');
    const uiCoreJs = fs.readFileSync('js/ui-core.js', 'utf8');
    assert.ok(contestJs.includes('id="contest-insurance-admin-panel"'));
    assert.ok(contestJs.includes('id="contest-insurance-notice-banner"'));
    assert.ok(contestJs.includes('id="contest-insurance-card"'));
    assert.ok(mgmtJs.includes("anchorId: 'contest-insurance-admin-panel'"));
    assert.ok(uiCoreJs.includes('maybeShowContestInsuranceModal()'));
    assert.ok(uiCoreJs.includes('showContestInsuranceInfoModal('));
    const apiPhp = fs.readFileSync('api/index.php', 'utf8');
    assert.ok(apiPhp.includes("'NOTIF-INS-OPEN-' . preg_replace('/[^A-Za-z0-9_-]/', '', (string)\$cid) . '-'"));
    assert.ok(apiPhp.includes("'NOTIF-INS-NOTICE-' . preg_replace('/[^A-Za-z0-9_-]/', '', (string)\$cid) . '-'"));
    assert.ok(apiPhp.includes('$ownInsOpenPrefix'));
    const twCss = fs.readFileSync('css/tailwind.css', 'utf8');
    assert.ok(twCss.includes('lg\\:grid-cols-5'));
    assert.ok(twCss.includes('bg-cyan-950\\/60'));
    assert.ok(twCss.includes('border-mars-green\\/40'));
});
