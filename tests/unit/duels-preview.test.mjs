import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { createMarsketContext } from '../helpers/marsket-vm.mjs';

function makeCo(name, classGroup, igePublic, opts = {}) {
    return {
        name,
        classGroup,
        isTestCompany: Boolean(opts.isTestCompany),
        cardMetrics: opts.omitMetrics ? undefined : { igePublic, ige: opts.igePrivate ?? igePublic }
    };
}

test('duels preview initial_ige (promo): 17 empresas -> 8/8/1+virtual, orden y desempate strcmp, excluye TEST y deleted', () => {
    const { gamification } = createMarsketContext();
    const companies = {};
    const classes = ['A', 'B', 'C', 'D', 'E', 'F'];
    for (let i = 1; i <= 17; i++) {
        const cid = `CO-${String(i).padStart(2, '0')}`;
        // Crear empate intencionado en el corte D1/D2 (#8 y #9 con 50.0)
        let ige = 100 - i * 4;
        if (i === 8 || i === 9) ige = 68.04; // ambos redondean a 68.0 y caen en el corte D1/D2
        if (i === 17) ige = 0; // IGE 0,0
        companies[cid] = makeCo(`Startup ${i}`, classes[(i - 1) % classes.length], ige);
    }
    // Empresas que deben excluirse en promo
    companies['TEST-0000'] = makeCo('Sandbox Zero', 'TEST', 99, { isTestCompany: true });
    companies['CO-DEL'] = makeCo('Eliminada', 'A', 98);
    // Desempate técnico por strcmp (CO-08 vs CO-09 ambos a 50.0)
    const stateData = {
        companies,
        deletedCompanyIds: ['CO-DEL'],
        duels: { scopes: { promo: { windows: [] }, test: { windows: [] } } }
    };

    const preview = gamification.computeDuelDivisionsPreview(stateData, 'promo');
    assert.equal(preview.scope, 'promo');
    assert.equal(preview.mode, 'initial_ige');
    assert.equal(preview.sourceWindowLabel, null);
    assert.equal(preview.totalCompanies, 17);
    assert.equal(preview.divisions.length, 3);

    // D1: 8 reales, D2: 8 reales, D3: 1 real + AEE_INDEX_VIRTUAL
    assert.equal(preview.divisions[0].realCount, 8);
    assert.equal(preview.divisions[0].members.length, 8);
    assert.equal(preview.divisions[1].realCount, 8);
    assert.equal(preview.divisions[1].members.length, 8);
    assert.equal(preview.divisions[2].realCount, 1);
    assert.equal(preview.divisions[2].members.length, 2);
    assert.equal(preview.divisions[2].members[1].cid, 'AEE_INDEX_VIRTUAL');
    assert.equal(preview.divisions[2].members[1].isVirtual, true);

    // Verificar orden por IGE desc y desempate strcmp ascendente
    assert.equal(preview.divisions[0].members[0].cid, 'CO-01');
    assert.equal(preview.divisions[0].members[7].cid, 'CO-08');
    assert.equal(preview.divisions[1].members[0].cid, 'CO-09');
    assert.equal(preview.divisions[0].members[7].igePublic, 68.0);
    assert.equal(preview.divisions[1].members[0].igePublic, 68.0);

    // Diagnósticos: boundaryTies y zeroIgeCompanies
    assert.equal(preview.boundaryTies.length, 1);
    assert.equal(preview.boundaryTies[0].upperDiv, 1);
    assert.equal(preview.boundaryTies[0].lowerDiv, 2);
    assert.equal(preview.boundaryTies[0].igePublic, 68.0);
    assert.equal(preview.zeroIgeCompanies.length, 1);
    assert.equal(preview.zeroIgeCompanies[0].cid, 'CO-17');
    assert.equal(preview.zeroIgeCompanies[0].division, 3);

    // Banda de IGE y reparto por clase
    assert.equal(preview.divisions[0].maxIge, 96);
    assert.equal(preview.divisions[0].minIge, 68);
    assert.equal(Object.values(preview.divisions[0].classCounts).reduce((a, b) => a + b, 0), 8);
    assert.equal(Object.keys(preview.divisions[0].classCounts).join(','), [...Object.keys(preview.divisions[0].classCounts)].sort().join(','));
});

test('duels preview initial_ige (test): 1 empresa añade virtual, >=2 sin bots', () => {
    const { gamification } = createMarsketContext();
    const one = gamification.computeDuelDivisionsPreview({
        companies: {
            'TEST-0000': makeCo('Test Uno', 'TEST', 40, { isTestCompany: true }),
            'CO-01': makeCo('Promo', 'A', 80)
        },
        duels: { scopes: { test: { windows: [] } } }
    }, 'test');
    assert.equal(one.scope, 'test');
    assert.equal(one.divisions.length, 1);
    assert.equal(one.divisions[0].realCount, 1);
    assert.equal(one.divisions[0].members.length, 2);
    assert.equal(one.divisions[0].members[1].cid, 'AEE_INDEX_VIRTUAL');

    const two = gamification.computeDuelDivisionsPreview({
        companies: {
            'TEST-0000': makeCo('Test Uno', 'TEST', 40, { isTestCompany: true }),
            'TEST-1111': makeCo('Test Dos', 'TEST', 55, { isTestCompany: true })
        },
        duels: { scopes: { test: { windows: [] } } }
    }, 'test');
    assert.equal(two.divisions.length, 1);
    assert.equal(two.divisions[0].realCount, 2);
    assert.equal(two.divisions[0].members.length, 2);
    assert.equal(two.divisions[0].members[0].cid, 'TEST-1111');
    assert.equal(two.divisions[0].members[1].cid, 'TEST-0000');
});

test('duels preview from_settled: UP sube, DOWN baja, prioridad STAY->UP->DOWN y startup nueva al final', () => {
    const { gamification } = createMarsketContext();
    const companies = {};
    for (let i = 1; i <= 16; i++) {
        companies[`C${String(i).padStart(2, '0')}`] = makeCo(`Co ${i}`, 'A', 50 + i);
    }
    companies['C-NEW'] = makeCo('Nueva Startup', 'F', 88);

    const prevGroups = [
        { division: 1, memberIds: ['C01', 'C02', 'C03', 'C04', 'C05', 'C06', 'C07', 'C08'] },
        { division: 2, memberIds: ['C09', 'C10', 'C11', 'C12', 'C13', 'C14', 'C15', 'C16'] }
    ];
    const results = {};
    for (let i = 1; i <= 8; i++) {
        results[`C${String(i).padStart(2, '0')}`] = { rank: i, movement: i >= 7 ? 'DOWN' : 'STAY' };
    }
    for (let i = 9; i <= 16; i++) {
        results[`C${String(i).padStart(2, '0')}`] = { rank: i - 8, movement: i <= 10 ? 'UP' : 'STAY' };
    }

    const preview = gamification.computeDuelDivisionsPreview({
        companies,
        deletedCompanyIds: [],
        duels: {
            scopes: {
                promo: {
                    windows: [{
                        id: 'duel_promo_w1',
                        label: 'Ventana 1 · Ingeniería',
                        status: 'SETTLED',
                        settledAt: 1700000000000,
                        groups: prevGroups,
                        results
                    }]
                }
            }
        }
    }, 'promo');

    assert.equal(preview.mode, 'from_settled');
    assert.equal(preview.sourceWindowLabel, 'Ventana 1 · Ingeniería');
    assert.equal(preview.boundaryTies.length, 0);
    assert.equal(preview.divisions.length, 3);

    // D1: STAY (C01..C06) seguido de UP (C09, C10)
    assert.deepEqual(
        Array.from(preview.divisions[0].members, m => m.cid),
        ['C01', 'C02', 'C03', 'C04', 'C05', 'C06', 'C09', 'C10']
    );
    assert.equal(preview.divisions[0].members[6].origin, 'UP');
    assert.equal(preview.divisions[0].members[6].fromDivision, 2);

    // D2: STAY (C11..C16) seguido de DOWN (C07, C08)
    assert.deepEqual(
        Array.from(preview.divisions[1].members, m => m.cid),
        ['C11', 'C12', 'C13', 'C14', 'C15', 'C16', 'C07', 'C08']
    );
    assert.equal(preview.divisions[1].members[6].origin, 'DOWN');
    assert.equal(preview.divisions[1].members[6].fromDivision, 1);

    // D3: startup nueva (prio 4) + rival virtual
    assert.equal(preview.divisions[2].members[0].cid, 'C-NEW');
    assert.equal(preview.divisions[2].members[0].origin, 'NEW');
    assert.equal(preview.divisions[2].members[1].cid, 'AEE_INDEX_VIRTUAL');
});

test('duels preview UI integration: renderDuelsAdminPanel usa preview cuando !activeWin, resalta clase y pliega latestSettled', () => {
    const mgmt = fs.readFileSync('js/ui-docente-management.js', 'utf8');
    assert.ok(mgmt.includes('computeDuelDivisionsPreview(state.data, scope)'));
    assert.ok(mgmt.includes('!activeWin && typeof gamification'));
    assert.ok(mgmt.includes('Vista previa de divisiones'));
    assert.ok(mgmt.includes('Solo Coordinación · En vivo'));
    assert.ok(mgmt.includes('bg-cyan-950/60 border border-mars-cyan/60 ring-1 ring-mars-cyan'));
    assert.ok(mgmt.includes('opacity-50'));
    assert.ok(mgmt.includes('Última ventana liquidada'));
    assert.ok(mgmt.includes('border-t-slate-600'));
    assert.equal(mgmt.includes('border-t-slate-500'), false);
    assert.equal(mgmt.includes('scopeEnabled && preview'), false);
});
