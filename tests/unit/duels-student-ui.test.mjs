// tests/unit/duels-student-ui.test.mjs
// Pruebas unitarias de Sub-bloque B: UI de Duelos para alumnado (Liga IGE / Duelos), Carta (⚔️ ×N) y bloque Zero-PII en Órbita.

import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { createMarsketContext, ROOT_DIR } from '../helpers/marsket-vm.mjs';

test('UI Duelos: #nav-tab-league visible con solo duels activo y viewContracts abre directo Duelos', () => {
    const ctx = createMarsketContext();
    const { state, ui } = ctx;
    state.data = state.migrate({
        config: { featureFlags: { medals: 'all', cards: 'all', league: 'off', duels: 'all' } },
        companies: {
            co_a: { name: 'Alpha', classGroup: 'A', duelWins: 2, contracts: {}, deliverables: {}, ledger: [], flightTests: [], orders: [], bom: [], achievements: { EXC_06: { code: 'EXC_06' } } },
            co_b: { name: 'Beta', classGroup: 'B', duelWins: 0, contracts: {}, deliverables: {}, ledger: [], flightTests: [], orders: [], bom: [], achievements: {} }
        },
        duels: {
            scopes: {
                promo: {
                    activeWindowId: 'duel_promo_w1',
                    windows: [{
                        id: 'duel_promo_w1',
                        scope: 'promo',
                        label: 'Ventana 1 · Desafío de Ingeniería y Taller',
                        themeKey: 'engineering',
                        status: 'OPEN',
                        opensAt: '2027-02-15T08:00',
                        endsAt: '2027-03-01T23:59',
                        groups: [
                            { division: 1, memberIds: ['co_a', 'co_b', 'AEE_INDEX_VIRTUAL', 'AEE_INDEX_VIRTUAL'] },
                            { division: 2, memberIds: ['co_b', 'AEE_INDEX_VIRTUAL', 'AEE_INDEX_VIRTUAL', 'AEE_INDEX_VIRTUAL'] }
                        ],
                        results: {
                            co_a: { division: 1, rank: 1, deltaIge: -0.8, deltaIgeCause: 'RECORDS', bonusPts: 0, totalPts: -0.8, movement: 'STAY', prizeEurV: 50, bonusBreakdown: { flightsPts: 0, efficiencyPts: 0 } },
                            co_b: { division: 1, rank: 2, deltaIge: -2.0, deltaIgeCause: 'SANCTION', bonusPts: 0, totalPts: -2.0, movement: 'STAY', prizeEurV: 25, bonusBreakdown: { flightsPts: 0, efficiencyPts: 0 } }
                        }
                    }]
                },
                test: { activeWindowId: null, windows: [] }
            }
        }
    });
    state.user = { coId: 'co_a', role: 'AUXILIAR', admin: false, isVip: false };
    ui.openStudentLeagueView();
    assert.equal(ui.contractsSubTab, 'league');
    assert.equal(ui.leagueSubTab, 'duels');

    const el = { innerHTML: '', appendChild(node) { this.innerHTML += node.innerHTML || ''; } };
    ui.viewContracts(el);
    const html = el.innerHTML;

    assert.ok(html.includes('id="student-duels-panel"'));
    assert.ok(html.includes('División 1'));
    assert.ok(html.includes('⚔️ ×2 · Permanente'));
    assert.ok(html.includes('0 / 4 pt'));
    assert.ok(html.includes('Reajuste récords'));
    assert.ok(html.includes('Sanción AEE'));
    assert.ok(html.includes('Suma al menos 1 acción verificada'));
    assert.ok(html.includes('Auxiliar'));
    assert.ok(html.includes('Corona de los Duelos'));
    assert.ok(html.includes('Trono de División 1'));
    assert.ok(html.includes('Ver los otros 1 grupos'));
    // Nunca exponer códigos técnicos EXC_06 / EXC_07 al alumnado en Duelos
    assert.ok(!html.includes('EXC_06'));
    assert.ok(!html.includes('EXC_07'));
    // Paleta 80-15-5 y sin animate-pulse
    assert.ok(!/\b(indigo|purple|orange|blue|rose)-/.test(html));
    assert.ok(!html.includes('animate-pulse'));
});

test('UI Duelos: conmutador Liga IGE / Duelos visible cuando ambos flags están activos y Carta muestra ⚔️ ×N', () => {
    const ctx = createMarsketContext();
    const { state, ui } = ctx;
    state.data = state.migrate({
        config: { featureFlags: { medals: 'all', cards: 'all', league: 'all', duels: 'all' } },
        companies: {
            co_a: { id: 'co_a', name: 'Alpha', classGroup: 'A', duelWins: 3, contracts: {}, deliverables: {}, ledger: [], flightTests: [], orders: [], bom: [], achievements: {}, cardMetrics: { ige: 60, igePublic: 60, tier: 2, bars: { CEO: 60, TEC: 60, FIN: 60, OPS: 60, MKT: 60 } } }
        },
        duels: { scopes: { promo: { activeWindowId: null, windows: [] }, test: { activeWindowId: null, windows: [] } } }
    });
    state.user = { coId: 'co_a', role: 'CEO', admin: false, isVip: false };
    ui.contractsSubTab = 'league';
    ui.leagueSubTab = 'ranking';

    const el = { innerHTML: '', appendChild(node) { this.innerHTML += node.innerHTML || ''; } };
    ui.viewContracts(el);
    assert.ok(el.innerHTML.includes('Liga IGE') && el.innerHTML.includes(ctx.MARSKET_ICONS.trophy));
    assert.ok(el.innerHTML.includes('Duelos') && el.innerHTML.includes(ctx.MARSKET_ICONS.swords));

    const cardBack = ui._buildCompanyCardFaceHtml(state.data.companies.co_a, true, '', true);
    assert.ok(cardBack.includes('⚔️ ×3'));
});

test('UI Duelos: renderOrbitaDuelsBlock en modo VIP-0000 es Zero-PII (sin €v, sanciones ni snapshots)', () => {
    const ctx = createMarsketContext();
    const { state, ui } = ctx;
    state.data = state.migrate({
        config: { featureFlags: { duels: 'all', league: 'off' } },
        vipStartups: [{ id: 'co_a', name: 'Alpha', classGroup: 'A' }],
        duels: {
            scopes: {
                promo: {
                    activeWindowId: null,
                    windows: [{
                        id: 'duel_promo_w1',
                        scope: 'promo',
                        label: 'Ventana 1 · Desafío de Ingeniería y Taller',
                        status: 'SETTLED',
                        settledAt: 1700000000000,
                        groups: [{ division: 1, memberIds: ['co_a', 'AEE_INDEX_VIRTUAL', 'AEE_INDEX_VIRTUAL', 'AEE_INDEX_VIRTUAL'] }],
                        results: {
                            co_a: { division: 1, rank: 1, totalPts: 5.4, movement: 'UP' }
                        }
                    }]
                },
                test: { activeWindowId: null, windows: [] }
            }
        }
    });
    state.user = { role: 'VIP_READER', isVip: true, admin: false };

    const orbHtml = ui.renderOrbitaDuelsBlock('ES');
    assert.ok(orbHtml.includes('Duelos · Campeones'));
    assert.ok(orbHtml.includes('Alpha'));
    assert.ok(orbHtml.includes('+5,4 pt'));
    assert.ok(!orbHtml.includes('€v'));
    assert.ok(!orbHtml.includes('Sanción'));
    assert.ok(!orbHtml.includes('snapshots'));
    assert.ok(!orbHtml.includes('EXC_06'));
});

test('UI Duelos: usa scopeObj.holders cuando las empresas rivales no tienen achievements y Órbita exige qualified', () => {
    const ctx = createMarsketContext();
    const { state, ui } = ctx;
    state.data = state.migrate({
        config: { featureFlags: { medals: 'all', cards: 'all', league: 'all', duels: 'all' } },
        companies: {
            co_a: { id: 'co_a', name: 'Alpha', classGroup: 'A', duelWins: 1, contracts: {}, deliverables: {}, ledger: [], flightTests: [], orders: [], bom: [], achievements: {} },
            co_b: { id: 'co_b', name: 'Beta Rival', classGroup: 'B', duelWins: 2, contracts: {}, deliverables: {}, ledger: [], flightTests: [], orders: [], bom: [] }
        },
        duels: {
            scopes: {
                promo: {
                    activeWindowId: 'duel_promo_w1',
                    holders: { crownName: 'Beta Rival', throneName: 'Gamma Élite' },
                    windows: [{
                        id: 'duel_promo_w1',
                        scope: 'promo',
                        label: 'Ventana 1 · Desafío de Ingeniería y Taller',
                        themeKey: 'engineering',
                        status: 'SETTLED',
                        settledAt: 1700000000000,
                        opensAt: '2027-02-15T08:00',
                        endsAt: '2027-03-01T23:59',
                        virtualStats: { deltaIge: 1.2, deltaIgeCause: 'NEUTRAL', bonusPts: 1, totalPts: 2.2 },
                        groups: [
                            { division: 1, memberIds: ['co_a', 'co_b', 'AEE_INDEX_VIRTUAL', 'AEE_INDEX_VIRTUAL'] }
                        ],
                        results: {
                            co_a: { division: 1, rank: 1, deltaIge: 0, bonusPts: 0, totalPts: 0, qualified: false, movement: 'STAY', prizeEurV: 0 },
                            co_b: { division: 1, rank: 2, deltaIge: -1, bonusPts: 0, totalPts: -1, qualified: false, movement: 'STAY', prizeEurV: 0 }
                        }
                    }]
                },
                test: { activeWindowId: null, windows: [] }
            }
        }
    });
    state.user = { coId: 'co_a', role: 'CEO', admin: false, isVip: false };
    const html = ui.renderStudentDuelsSection(state.data.companies.co_a);
    assert.ok(html.includes('Beta Rival'));
    assert.ok(html.includes('Gamma Élite'));
    assert.ok(html.includes('+2,2'));
    assert.ok(html.includes('Mediana promoción'));

    // En Órbita, si rank: 1 tiene qualified: false, no debe proclamarse campeón
    const orbHtml = ui.renderOrbitaDuelsBlock('ES');
    assert.equal(orbHtml, '');
});
