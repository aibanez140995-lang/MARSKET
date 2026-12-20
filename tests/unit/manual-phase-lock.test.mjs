import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';

function buildStateHarness(configOverrides = {}) {
    const context = {
        console,
        Math,
        Date,
        JSON,
        Number,
        String,
        Boolean,
        Array,
        Object,
        RegExp,
        Set,
        Map,
        URL,
        encodeURIComponent,
        decodeURIComponent,
        setTimeout: () => 0,
        clearTimeout: () => {},
        localStorage: { getItem: () => null, setItem: () => {}, removeItem: () => {} },
        sessionStorage: { getItem: () => null, setItem: () => {}, removeItem: () => {} },
        window: { location: { origin: 'https://marsket.local' } },
        document: {
            getElementById: () => null,
            querySelector: () => null,
            querySelectorAll: () => []
        },
        auth: {},
        ui: {}
    };
    vm.createContext(context);
    const files = ['js/config.js', 'js/state.js', 'js/gamification.js'];
    const code = files.map(f => fs.readFileSync(f, 'utf8')).join('\n;\n') + '\n;globalThis.__state = state;';
    vm.runInContext(code, context);
    const st = context.__state;
    st.user = { coId: 'CO_1', role: 'TECNICO', admin: false, isVip: false };
    st.data = {
        config: {
            currentPhase: 'I',
            phaseSchedule: {
                I: { start: '2026-11-02', end: '2026-12-15' },
                II: { start: '2026-12-15', end: '2027-02-15' },
                III: { start: '2027-02-15', end: '2027-03-31' },
                IV: { start: '2027-03-31', end: '2027-05-18' },
                V: { start: '2027-05-19', end: '2027-05-19' }
            },
            deliverableSchedule: {},
            ...configOverrides
        },
        companies: {
            CO_1: {
                id: 'CO_1',
                name: 'Astra Nova',
                classGroup: 'A',
                deliverables: {
                    preliminaryReport: { status: 'DELIVERED_TO_TEACHER', driveUrl: 'https://docs.google.com/document/d/p1/edit' }
                },
                orders: [{ id: 'ORD_1', status: 'EJECUTADO' }]
            },
            TEST_2: {
                id: 'TEST_2',
                name: 'Test Fase II',
                classGroup: 'TEST',
                isTestCompany: true,
                simulatedPhase: 'II',
                deliverables: {},
                orders: []
            }
        }
    };
    return st;
}

test('v2.1.32 — Fase manual I bloquea Fase II y Diario de Vuelo aunque haya pasado el 15/12, manteniendo AESA y TEST', () => {
    const st = buildStateHarness({ currentPhase: 'I' });
    const co = st.data.companies.CO_1;
    const coTest = st.data.companies.TEST_2;

    assert.equal(st.isPhaseUnlocked('I', co), true);
    assert.equal(st.isPhaseUnlocked('II', co), false, 'Fase II debe seguir bloqueada si currentPhase es I');
    assert.equal(st.isDeliverableLocked('preliminaryReport', co), false);
    assert.equal(st.isDeliverableLocked('flightDiary_f2', co), true, 'Diario de Vuelo F2 debe estar bloqueado en Fase I');

    // Licencia AESA sigue permitida si cumple Preliminar + 1.a compra
    assert.equal(st.isLaunchLicenseUnlocked(co), true);

    // Empresa TEST con simulatedPhase II mantiene desbloqueada Fase II
    assert.equal(st.isPhaseUnlocked('II', coTest), true);
    assert.equal(st.isDeliverableLocked('flightDiary_f2', coTest), false);

    // Paridad en servidor (api/index.php)
    const phpSrc = fs.readFileSync('api/index.php', 'utf8');
    assert.match(phpSrc, /return getPhaseOrderServer\(\$docPhase\) <= getPhaseOrderServer\(\$manualPhase\);/);
});

test('v2.1.32 — Vitrina de medallas bloqueadas muestra pista en clave sin revelar nombre ni cifras', () => {
    let modalArgs = null;
    const context = {
        console,
        Math,
        Date,
        JSON,
        Number,
        String,
        Boolean,
        Array,
        Object,
        RegExp,
        Set,
        Map,
        URL,
        encodeURIComponent,
        decodeURIComponent,
        setTimeout: () => 0,
        clearTimeout: () => {},
        localStorage: { getItem: () => null, setItem: () => {}, removeItem: () => {} },
        sessionStorage: { getItem: () => null, setItem: () => {}, removeItem: () => {} },
        window: { location: { origin: 'https://marsket.local' } },
        document: { getElementById: () => null, querySelector: () => null, querySelectorAll: () => [] },
        auth: {},
        state: {
            user: { coId: 'CO_1', role: 'TECNICO', admin: false },
            data: {
                config: { featureFlags: { medals: 'all', cards: 'all' } },
                companies: { CO_1: { id: 'CO_1', name: 'Astra Nova', classGroup: 'A', achievements: {} } }
            }
        }
    };
    vm.createContext(context);
    const code = ['js/config.js', 'js/gamification.js', 'js/ui-core.js']
        .map(f => fs.readFileSync(f, 'utf8')).join('\n;\n')
        + '\n;globalThis.__res = { ACHIEVEMENTS_DEF, ui };';
    vm.runInContext(code, context);
    const { ACHIEVEMENTS_DEF, ui } = context.__res;

    assert.equal(ACHIEVEMENTS_DEF.length, 47); // 45 previas + EXC_06 (Corona de los Duelos) + EXC_07 (Trono de División 1)
    ACHIEVEMENTS_DEF.forEach(def => {
        assert.equal(typeof def.hint, 'string', `${def.code} debe tener hint string`);
        assert.ok(def.hint.trim().length >= 10, `${def.code} debe tener hint útil`);
        if (def.dept === 'SEC') {
            assert.match(def.hint, /Expediente clasificado por la AEE/);
        }
    });

    ui.showModal = (title, html, actions) => { modalArgs = { title, html, actions }; };
    ui.openLockedMedalHintModal('CO_1', 'TEC_01', false);
    assert.ok(modalArgs);
    assert.match(modalArgs.html, /Logro Bloqueado/);
    assert.match(modalArgs.html, /cada gramo que no empuja estorba/);
    assert.equal(modalArgs.html.includes('Cero Peso Muerto'), false, 'No debe revelar el nombre secreto de la medalla');
    assert.equal(modalArgs.html.includes('Señal de radar activa'), false);

    ui.openLockedMedalHintModal('CO_1', 'TEC_01', true);
    assert.match(modalArgs.html, /Señal de radar activa/);

    ui.openLockedMedalHintModal('CO_1', 'SEC_01', true);
    assert.match(modalArgs.title, /Expediente Clasificado/);
    assert.match(modalArgs.html, /Expediente Clasificado/);
    assert.match(modalArgs.html, /Expediente clasificado por la AEE/);
    assert.equal(modalArgs.html.includes('¿Qué hace este botón?'), false, 'No debe revelar el nombre del logro secreto');
    assert.equal(modalArgs.html.includes('Señal de radar activa'), false, 'SEC_* no debe mostrar señal de radar');
});
