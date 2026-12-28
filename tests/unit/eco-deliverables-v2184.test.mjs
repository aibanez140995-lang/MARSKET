import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { createMarsketContext, ROOT_DIR } from '../helpers/marsket-vm.mjs';

function loadConfigSandbox() {
    const cfgCode = fs.readFileSync(path.join(ROOT_DIR, 'js/config.js'), 'utf8');
    const sandbox = vm.createContext({ Object, Array, RegExp, Math, Number, String, Boolean, JSON, Date, console });
    vm.runInContext(cfgCode, sandbox, { filename: 'js/config.js' });
    return {
        DELIVERABLES_DEF: vm.runInContext('DELIVERABLES_DEF', sandbox),
        RUBRIC_CONFIG: vm.runInContext('RUBRIC_CONFIG', sandbox),
        STRUCTURED_RUBRICS_PRESETS: vm.runInContext('STRUCTURED_RUBRICS_PRESETS', sandbox),
        CONTRACTS_CATALOG_DEF: vm.runInContext('CONTRACTS_CATALOG_DEF', sandbox),
        GOOGLE_DRIVE_REGEX: vm.runInContext('GOOGLE_DRIVE_REGEX', sandbox)
    };
}

test('ECO v2.1.84: entregables, fechas, plantillas /copy y RUBRIC_CONFIG.ECO actualizados', () => {
    const { DELIVERABLES_DEF, RUBRIC_CONFIG, GOOGLE_DRIVE_REGEX } = loadConfigSandbox();

    const expected = [
        {
            key: 'budgetInitial',
            critId: 'c2',
            phase: 'I',
            name: 'Presupuesto inicial',
            defaultDate: '2026-11-20T23:59',
            url: 'https://docs.google.com/document/d/1w6wLBHBA2JlLtbTvDlzpn3zv8ekTkyP7SRNlSEm9XHw/copy'
        },
        {
            key: 'budgetPostProto',
            critId: 'c4',
            phase: 'II',
            name: 'Libro de registro de ingresos y gastos FII',
            defaultDate: '2027-02-15T23:59',
            url: 'https://docs.google.com/spreadsheets/d/1Zg9ATlMVrsP90fYH8KDhK89AmRT7FCUXvIc26p_pFqw/copy'
        },
        {
            key: 'balanceSheet',
            critId: 'c3',
            phase: 'III',
            name: 'Libro de registro de ingresos y gastos FIII',
            defaultDate: '2027-03-31T23:59',
            url: 'https://docs.google.com/spreadsheets/d/1uSuFaP2txwTpgQp1VcCu6cA1feaOcz7_RA7rygZ8tic/copy'
        },
        {
            key: 'incomeStatement',
            critId: 'c5',
            phase: 'IV',
            name: 'Análisis y reflexión económica',
            defaultDate: '2027-04-23T23:59',
            url: 'https://docs.google.com/document/d/19SKPvbwgUdddfND_I-iu4FedU2mz6qnmAaKqKxlIsOA/copy'
        }
    ];

    for (const exp of expected) {
        const d = DELIVERABLES_DEF.find(x => x.key === exp.key);
        assert.ok(d, `Debe existir ${exp.key} en DELIVERABLES_DEF`);
        assert.equal(d.subject, 'ECO');
        assert.equal(d.phase, exp.phase);
        assert.equal(d.role, 'FINANZAS');
        assert.equal(d.name, exp.name);
        assert.equal(d.defaultDate, exp.defaultDate);
        assert.equal(d.defaultGuideDocUrl, exp.url);
        assert.equal(GOOGLE_DRIVE_REGEX.test(d.defaultGuideDocUrl), true, `URL inválida para ${exp.key}`);

        const crit = RUBRIC_CONFIG.ECO.criteria.find(c => c.id === exp.critId);
        assert.ok(crit, `Debe existir ECO:${exp.critId}`);
        assert.equal(crit.name, exp.name);
        assert.equal(crit.weight, 0.25);
    }
});

test('ECO v2.1.84: rúbrica estructurada ECO:c5 (Análisis y reflexión económica) 4x25%', () => {
    const { STRUCTURED_RUBRICS_PRESETS } = loadConfigSandbox();
    const preset = STRUCTURED_RUBRICS_PRESETS['ECO:c5'];
    assert.ok(preset, 'Debe existir STRUCTURED_RUBRICS_PRESETS["ECO:c5"]');
    assert.equal(preset.title, 'Rúbrica — Análisis y reflexión económica (ECO)');
    assert.equal(preset.items.length, 4);

    const expectedTitles = [
        '1. Interpretación del presupuesto y saldo final',
        '2. Compras, precios y mercado de segunda mano',
        '3. Eficiencia de los recursos y gestión',
        '4. Reflexión y toma de decisiones'
    ];
    let weightSum = 0;
    preset.items.forEach((item, idx) => {
        assert.equal(item.title, expectedTitles[idx]);
        assert.equal(item.weightPct, 25);
        assert.equal(item.isBonus, false);
        for (const lvl of ['l1', 'l2', 'l3', 'l4']) {
            assert.equal(typeof item.levels[lvl], 'string');
            assert.ok(item.levels[lvl].length > 20, `Nivel ${lvl} vacío en ${item.id}`);
        }
        weightSum += item.weightPct;
    });
    assert.equal(weightSum, 100);
});

test('ECO v2.1.84: paridad JS ↔ PHP en catálogo de entregables, fechas y contratos F2-C04/F3-C02/F4-C02', () => {
    const { CONTRACTS_CATALOG_DEF } = loadConfigSandbox();
    const indexPhp = fs.readFileSync(path.join(ROOT_DIR, 'api/index.php'), 'utf8');
    const contractsPhp = fs.readFileSync(path.join(ROOT_DIR, 'api/contracts.php'), 'utf8');
    const dbPhp = fs.readFileSync(path.join(ROOT_DIR, 'api/db.php'), 'utf8');

    assert.equal(dbPhp.includes("'budgetPostProto' => '2027-02-15T23:59'"), true);
    assert.equal(contractsPhp.includes("'budgetPostProto' => '2027-02-15T23:59'"), true);
    assert.equal(contractsPhp.includes('Auto-validado: Libro de registro de ingresos y gastos FII entregado en plazo'), true);
    assert.equal(contractsPhp.includes('Presentar el Libro de registro de ingresos y gastos FIII al {$dStr}'), true);

    assert.equal(indexPhp.includes("'budgetPostProto' => ['subject' => 'ECO', 'phase' => 'II', 'role' => 'FINANZAS', 'defaultOpenDate' => '2026-12-15T00:00', 'defaultDate' => '2027-02-15T23:59', 'label' => 'Libro de registro de ingresos y gastos FII']"), true);
    assert.equal(indexPhp.includes("'balanceSheet' => ['subject' => 'ECO', 'phase' => 'III', 'role' => 'FINANZAS', 'defaultOpenDate' => '2027-02-15T00:00', 'defaultDate' => '2027-03-31T23:59', 'label' => 'Libro de registro de ingresos y gastos FIII']"), true);
    assert.equal(indexPhp.includes("'incomeStatement' => ['subject' => 'ECO', 'phase' => 'IV', 'role' => 'FINANZAS', 'defaultOpenDate' => '2027-03-31T00:00', 'defaultDate' => '2027-04-23T23:59', 'label' => 'Análisis y reflexión económica']"), true);

    const byId = Object.fromEntries(CONTRACTS_CATALOG_DEF.map(c => [c.id, c]));
    assert.equal(byId['F2-C04'].title, 'Control Contable y Registro de Fase II');
    assert.equal(byId['F2-C04'].requirements.includes('Libro de registro de ingresos y gastos FII (15/02/2027)'), true);
    assert.equal(byId['F3-C02'].requirements.includes('Libro de registro de ingresos y gastos FIII al 31/03/2027'), true);
    assert.equal(byId['F4-C02'].title, 'Auditoría y Cierre Económico');
    assert.equal(byId['F4-C02'].requirements.includes('Análisis y reflexión económica'), true);

    for (const cid of ['F2-C04', 'F3-C02', 'F4-C02']) {
        const line = indexPhp.match(new RegExp(`'${cid}'\\s*=>\\s*\\[[^\\n]+\\]`));
        assert.ok(line, `Debe existir ${cid} en api/index.php`);
        assert.equal(line[0].includes(byId[cid].title), true, `Título distinto en PHP para ${cid}`);
        assert.equal(line[0].includes(byId[cid].requirements), true, `Requisitos distintos en PHP para ${cid}`);
    }
});

test('ECO v2.1.84: state.migrate() rellena plantillas vacías, actualiza 2027-01-09→2027-02-15 y respeta overrides', () => {
    const ctx = createMarsketContext();
    const { state } = ctx;
    state.data = JSON.parse(JSON.stringify(ctx.DEFAULT_STATE));
    state.migrate(state.data);

    // Caso 1: instalación antigua con plantillas vacías y fecha por defecto 2027-01-09
    state.data.config.scheduleBaselineVersion = 2031;
    state.data.config.deadlines.budgetPostProto = '2027-01-09T23:59';
    state.data.config.deliverableSchedule.budgetPostProto = {
        phase: 'II',
        openDate: '2026-12-15T00:00',
        deadline: '2027-01-09T23:59',
        guideDocUrl: '',
        updatedAt: 100
    };
    state.data.config.deliverableSchedule.balanceSheet = {
        phase: 'III',
        openDate: '2027-02-15T00:00',
        deadline: '2027-03-31T23:59',
        guideDocUrl: '',
        clearedGuide: true,
        updatedAt: 200
    };
    state.data.config.deliverableSchedule.incomeStatement = {
        phase: 'IV',
        openDate: '2027-03-31T00:00',
        deadline: '2027-04-23T23:59',
        guideDocUrl: 'https://docs.google.com/document/d/custom_doc_123456/edit',
        updatedAt: 300
    };

    state.migrate(state.data);

    assert.equal(state.data.config.scheduleBaselineVersion, 2184);
    assert.equal(state.data.config.deadlines.budgetPostProto, '2027-02-15T23:59');
    assert.equal(state.data.config.deliverableSchedule.budgetPostProto.deadline, '2027-02-15T23:59');
    assert.equal(
        state.data.config.deliverableSchedule.budgetPostProto.guideDocUrl,
        'https://docs.google.com/spreadsheets/d/1Zg9ATlMVrsP90fYH8KDhK89AmRT7FCUXvIc26p_pFqw/copy'
    );
    assert.equal(state.data.config.deliverableSchedule.budgetPostProto.clearedGuide, false);
    assert.equal(state.data.config.deliverableSchedule.budgetPostProto.updatedAt, 100);

    // Respeta borrado manual (clearedGuide: true)
    assert.equal(state.data.config.deliverableSchedule.balanceSheet.guideDocUrl, '');
    assert.equal(state.data.config.deliverableSchedule.balanceSheet.clearedGuide, true);

    // Respeta URL personalizada
    assert.equal(
        state.data.config.deliverableSchedule.incomeStatement.guideDocUrl,
        'https://docs.google.com/document/d/custom_doc_123456/edit'
    );

    // Caso 2: fecha personalizada en F-II no se sobrescribe
    state.data.config.scheduleBaselineVersion = 2031;
    state.data.config.deadlines.budgetPostProto = '2027-02-20T23:59';
    state.data.config.deliverableSchedule.budgetPostProto = {
        phase: 'II',
        openDate: '2026-12-15T00:00',
        deadline: '2027-02-20T23:59',
        guideDocUrl: 'https://docs.google.com/spreadsheets/d/custom_f2_123456/edit',
        updatedAt: 400
    };
    state.migrate(state.data);
    assert.equal(state.data.config.deadlines.budgetPostProto, '2027-02-20T23:59');
    assert.equal(state.data.config.deliverableSchedule.budgetPostProto.deadline, '2027-02-20T23:59');
    assert.equal(
        state.data.config.deliverableSchedule.budgetPostProto.guideDocUrl,
        'https://docs.google.com/spreadsheets/d/custom_f2_123456/edit'
    );
});
