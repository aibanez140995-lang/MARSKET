import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import path from 'node:path';
import { execFileSync } from 'node:child_process';

const root = process.cwd();

function loadGamificationAndConfig() {
    const configCode = fs.readFileSync(path.join(root, 'js/config.js'), 'utf8');
    const gamifCode = fs.readFileSync(path.join(root, 'js/gamification.js'), 'utf8');
    const sandbox = {
        console,
        Date,
        Intl,
        Math,
        Number,
        String,
        Boolean,
        Array,
        Object,
        Set,
        Map,
        RegExp,
        JSON,
        isNaN,
        isFinite,
        parseFloat,
        parseInt,
        encodeURIComponent,
        decodeURIComponent,
        URL
    };
    sandbox.window = sandbox;
    sandbox.globalThis = sandbox;
    vm.createContext(sandbox);
    vm.runInContext(configCode, sandbox);
    vm.runInContext(gamifCode, sandbox);
    return {
        gamification: vm.runInContext('gamification', sandbox),
        CONTRACTS_CATALOG_DEF: vm.runInContext('CONTRACTS_CATALOG_DEF', sandbox)
    };
}

test('Contratos con fechas dinamicas: actualizacion automatica en JS ante cambios del profesorado', () => {
    const { gamification } = loadGamificationAndConfig();

    const defaultCfg = { deliverableSchedule: {}, deadlines: {}, phaseDeadlines: {} };
    assert.match(gamification.getContractRequirementsText('F1-C03', '', defaultCfg), /antes del 13\/12\/2026/);
    assert.match(gamification.getContractRequirementsText('F1-C05', '', defaultCfg), /20\/11\/2026.*15\/12\/2026/);
    assert.match(gamification.getContractRequirementsText('F2-C04', '', defaultCfg), /Libro de registro de ingresos y gastos FII \(15\/02\/2027\)/);
    assert.match(gamification.getContractRequirementsText('F3-C02', '', defaultCfg), /al 31\/03\/2027/);
    assert.match(gamification.getContractRequirementsText('F3-C05', '', defaultCfg), /antes del 31\/03\/2027/);
    assert.match(gamification.getContractRequirementsText('F4-C04', '', defaultCfg), /el 23\/04\/2027/);

    const customCfg = {
        deliverableSchedule: {
            brandIdentity_dec: { deadline: '2026-12-18T23:59' }, // Viernes -> -48h = Miercoles 16/12/2026
            budgetInitial: { deadline: '2026-11-25T23:59' },
            preliminaryReport: { deadline: '2026-12-20T23:59' },
            budgetPostProto: { deadline: '2027-01-14T23:59' },
            balanceSheet: { deadline: '2027-04-05T23:59' },
            businessModelCanvas: { deadline: '2027-04-28T23:59' }
        },
        phaseDeadlines: {
            III: { closeDate: '2027-04-07T23:59' }
        }
    };

    // Tambien debe sobrescribir textos antiguos de un contrato ya firmado
    const oldSigned = { contractId: 'F2-C04', requirements: 'Entregar a tiempo el Libro de registro de ingresos y gastos FII (15/02/2027) reflejando...' };
    assert.match(gamification.getContractRequirementsText(oldSigned, oldSigned.requirements, customCfg), /Libro de registro de ingresos y gastos FII \(14\/01\/2027\)/);
    assert.match(gamification.getContractRequirementsText('F1-C03', '', customCfg), /antes del 16\/12\/2026/);
    assert.match(gamification.getContractRequirementsText('F1-C05', '', customCfg), /25\/11\/2026.*20\/12\/2026/);
    assert.match(gamification.getContractRequirementsText('F3-C02', '', customCfg), /al 05\/04\/2027/);
    assert.match(gamification.getContractRequirementsText('F3-C05', '', customCfg), /antes del 07\/04\/2027/);
    assert.match(gamification.getContractRequirementsText('F4-C04', '', customCfg), /el 28\/04\/2027/);
});

test('Contratos con fechas dinamicas: paridad JS y PHP (si php CLI esta disponible)', (t) => {
    let phpPath = 'php';
    try {
        execFileSync(phpPath, ['-v'], { stdio: 'ignore' });
    } catch {
        t.skip('PHP CLI no disponible en este entorno');
        return;
    }

    const { gamification } = loadGamificationAndConfig();
    const customCfg = {
        deliverableSchedule: {
            brandIdentity_dec: { deadline: '2026-12-18T23:59' },
            budgetInitial: { deadline: '2026-11-25T23:59' },
            preliminaryReport: { deadline: '2026-12-20T23:59' },
            budgetPostProto: { deadline: '2027-01-14T23:59' },
            balanceSheet: { deadline: '2027-04-05T23:59' },
            businessModelCanvas: { deadline: '2027-04-28T23:59' }
        },
        phaseDeadlines: {
            III: { closeDate: '2027-04-07T23:59' }
        }
    };

    const ids = ['F1-C03', 'F1-C05', 'F2-C04', 'F3-C02', 'F3-C05', 'F4-C04'];
    const phpScript = `
        function subtractEffectiveHoursMsServer(int $deadlineMs, float $hours): int {
            $tz = new DateTimeZone('Europe/Madrid');
            $remaining = $hours * 3600000.0;
            $cursor = $deadlineMs;
            $guard = 0;
            while ($remaining > 0 && $guard < 4000) {
                $guard++;
                $sec = intdiv($cursor - 1, 1000);
                $dt = (new DateTimeImmutable('@' . max(0, $sec)))->setTimezone($tz);
                $dow = (int)$dt->format('N');
                $dayStartMs = $dt->setTime(0, 0, 0)->getTimestamp() * 1000;
                if ($dayStartMs >= $cursor) $dayStartMs = $cursor - 3600000;
                $chunkSpan = (float)($cursor - $dayStartMs);
                $weight = ($dow >= 6) ? 0.5 : 1.0;
                $chunkEff = $chunkSpan * $weight;
                if ($chunkEff >= $remaining) return (int)round($cursor - ($remaining / $weight));
                $remaining -= $chunkEff;
                $cursor = $dayStartMs;
            }
            return $cursor;
        }
        require ${JSON.stringify(path.join(root, 'api/contracts.php'))};
        $cfg = json_decode(${JSON.stringify(JSON.stringify(customCfg))}, true);
        $ids = json_decode(${JSON.stringify(JSON.stringify(ids))}, true);
        $out = [];
        foreach ($ids as $id) {
            $out[$id] = getContractRequirementsTextServer($id, '', $cfg);
        }
        echo json_encode($out, JSON_UNESCAPED_UNICODE);
    `;
    const phpOut = JSON.parse(execFileSync(phpPath, ['-r', phpScript], { encoding: 'utf8' }));
    for (const id of ids) {
        assert.equal(phpOut[id], gamification.getContractRequirementsText(id, '', customCfg), `Desajuste JS/PHP en ${id}`);
    }
});
