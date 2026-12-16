import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';

function buildEvalHarness() {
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
        state: {
            user: { role: 'FYQ', admin: true },
            _parseMadridDateMs(str, isEnd = false) {
                const raw = String(str || '').trim();
                if (!raw) return NaN;
                if (/^\d{4}-\d{2}-\d{2}$/.test(raw)) {
                    return Date.parse(`${raw}T${isEnd ? '23:59:59' : '00:00:00'}+01:00`);
                }
                const m = raw.match(/^(\d{2})\/(\d{2})\/(\d{4})(?:\s+(\d{2}:\d{2}))?$/);
                if (m) {
                    const hhmm = m[4] || (isEnd ? '23:59' : '00:00');
                    const sec = isEnd ? '59' : '00';
                    return Date.parse(`${m[3]}-${m[2]}-${m[1]}T${hhmm}:${sec}+01:00`);
                }
                return Date.parse(raw);
            },
            data: {
                config: {
                    currentPhase: 'I',
                    phaseSchedule: {
                        I: { start: '2026-11-02', end: '2026-12-15' },
                        II: { start: '2026-12-16', end: '2027-02-15' },
                        III: { start: '2027-02-16', end: '2027-03-31' },
                        IV: { start: '2027-04-01', end: '2027-04-30' },
                        V: { start: '2027-05-01', end: '2027-05-19' }
                    },
                    deliverableSchedule: {
                        preliminaryReport: { phase: 'I', deadline: '2026-12-18' }
                    },
                    deadlines: {}
                },
                companies: {}
            }
        }
    };
    vm.createContext(context);
    const files = ['js/config.js', 'js/gamification.js', 'js/ui-core.js', 'js/ui-empresa-core.js', 'js/ui-docente-eval.js'];
    const code = files.map(f => fs.readFileSync(f, 'utf8')).join('\n;\n') + '\n;globalThis.__ui = ui;';
    vm.runInContext(code, context);
    return { ui: context.__ui, state: context.state };
}

test('v2.1.31 — Fecha manual 18/12 no marca Retraso el 16/12 y sí marca Cierra en Xd', () => {
    const { ui, state } = buildEvalHarness();
    const coPending = { id: 'CO_1', name: 'B-PLANET', classGroup: 'F', deliverables: {}, grades: {} };
    const coDelivered = {
        id: 'CO_2',
        name: 'ASTROMEUM',
        classGroup: 'F',
        deliverables: { preliminaryReport: { status: 'DELIVERED_TO_TEACHER', driveUrl: 'https://docs.google.com/document/d/x/edit' } },
        grades: {}
    };

    const now16 = Date.parse('2026-12-16T09:00:00+01:00');
    // Caso A: todos los demás entregables de Fase I entregados, solo falta preliminaryReport (ampliado manualmente al 18/12)
    const coOnlyPrelimPending = {
        id: 'CO_1',
        name: 'B-PLANET',
        classGroup: 'F',
        deliverables: {
            budgetInitial: { status: 'DELIVERED_TO_TEACHER', driveUrl: 'https://docs.google.com/spreadsheets/d/1/edit' },
            brandIdentity_dec: { status: 'DELIVERED_TO_TEACHER', driveUrl: 'https://docs.google.com/document/d/2/edit' },
            decisionDiary_dec: { status: 'DELIVERED_TO_TEACHER', driveUrl: 'https://docs.google.com/document/d/3/edit' },
            lenPressRelease: { status: 'DELIVERED_TO_TEACHER', driveUrl: 'https://docs.google.com/document/d/4/edit' },
            goniometerEvidence: { status: 'DELIVERED_TO_TEACHER', driveUrl: 'https://docs.google.com/document/d/5/edit' }
        },
        grades: {}
    };
    const clock16 = ui.getPhaseClockMetrics(coOnlyPrelimPending, now16);
    assert.equal(clock16.isOverdue, false, 'El 16/12 no debe estar vencido si preliminaryReport cierra el 18/12');
    assert.equal(clock16.isDeadlinePassed, false, 'phaseEndDate debe ampliarse al 18/12');

    const badgeAll16 = ui.getEvalDeadlineBadgeHtml(coPending, 'FYQ', 'ALL', now16);
    const badgeC116 = ui.getEvalDeadlineBadgeHtml(coPending, 'FYQ', 'c1', now16);
    assert.equal(badgeAll16.includes('Retraso'), false, 'No debe mostrar Retraso el 16/12');
    assert.match(badgeAll16, /⏳ Cierra en 3d/, 'Debe mostrar Cierra en 3d el 16/12 para el 18/12');
    assert.match(badgeC116, /⏳ Cierra en 3d/);
    assert.equal(ui.getEvalDeadlineBadgeHtml(coDelivered, 'FYQ', 'c1', now16), '');

    const now19 = Date.parse('2026-12-19T09:00:00+01:00');
    const clock19 = ui.getPhaseClockMetrics(coOnlyPrelimPending, now19);
    assert.equal(clock19.isOverdue, true, 'El 19/12 sí debe marcar overdue');
    const badgeAll19 = ui.getEvalDeadlineBadgeHtml(coPending, 'FYQ', 'ALL', now19);
    assert.match(badgeAll19, /⏰ Retraso/);
    assert.equal(ui.getEvalDeadlineBadgeHtml(coDelivered, 'FYQ', 'c1', now19), '', 'Si ya entregó, nunca muestra Retraso');
});
