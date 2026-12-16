import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { createMarsketContext, ROOT_DIR } from '../helpers/marsket-vm.mjs';

test('G-02: inspectDeliverableDrawer trata DEVUELTO_A_TECNICO como subsanación y permite reenvío al CEO', () => {
    const ctx = createMarsketContext();
    const { ui, state } = ctx;
    state.user = { role: 'CEO', coId: 'CO-A01', admin: false };
    state.data = {
        config: { currentPhase: 'I' },
        companies: {
            'CO-A01': {
                id: 'CO-A01',
                name: 'AERO NOVA',
                deliverables: {
                    preliminaryReport: {
                        status: 'DEVUELTO_A_TECNICO',
                        returnByTeacher: true,
                        returnByTeacherRole: 'FYQ',
                        returnReason: 'Falta gráfica de altura',
                        driveUrl: 'https://docs.google.com/document/d/abc123/edit'
                    }
                }
            }
        }
    };

    let drawerHtml = '';
    ui.openDrawer = (_t, h) => { drawerHtml = h; };
    ui.inspectDeliverableDrawer('CO-A01', 'preliminaryReport');

    assert.equal(drawerHtml.includes('SUBSANACIÓN DOCENTE'), true);
    assert.equal(drawerHtml.includes('Reenviar Subsanado al Docente'), true);
    assert.equal(drawerHtml.includes('ENTREGADO A DOCENTE'), false);
    assert.equal(drawerHtml.includes('Contenido legacy no accesible por directiva RGPD'), false);
});

test('G-03: modalPublishPressRelease bloquea Fase II (lenAd) para CEO sin lanzar envío inválido', () => {
    const ctx = createMarsketContext();
    const { ui, state } = ctx;
    state.user = { role: 'CEO', coId: 'CO-A01', admin: false };
    state.data = {
        companies: {
            'CO-A01': { id: 'CO-A01', name: 'AERO NOVA', deliverables: {} }
        }
    };

    let modalCalled = false;
    let navTarget = '';
    let notifiedMsg = '';
    ui.showModal = () => { modalCalled = true; };
    ui.navigate = (v) => { navTarget = v; };
    ui.notify = (msg) => { notifiedMsg = msg; };

    ui.modalPublishPressRelease('II');

    assert.equal(modalCalled, false);
    assert.equal(navTarget, 'role_deliverables');
    assert.equal(notifiedMsg.includes('Anuncio publicitario'), true);
});

test('G-06: promptTieBreaker y executeTieBreaker restringidos al CEO titular (bloquea AUXILIAR vinculado a CEO)', () => {
    const ctx = createMarsketContext();
    const { ui, state } = ctx;
    state.data = {
        companies: {
            'CO-A01': {
                id: 'CO-A01',
                name: 'AERO NOVA',
                auxRoleDept: 'CEO',
                votingMotions: [{ id: 'MOT-1', status: 'ABIERTA', votes: { CEO: 'A_FAVOR', TEC: 'EN_CONTRA' } }]
            }
        }
    };

    let modalCalled = false;
    let warnMsg = '';
    ui.showModal = () => { modalCalled = true; };
    ui.notify = (msg) => { warnMsg = msg; };

    // Caso 1: Auxiliar vinculado a CEO NO puede desempatar (ni abrir modal ni ejecutar cierre)
    state.user = { role: 'AUXILIAR', coId: 'CO-A01', admin: false };
    ui.promptTieBreaker('MOT-1');
    assert.equal(modalCalled, false);
    assert.equal(warnMsg.includes('CEO titular'), true);

    warnMsg = '';
    ui.executeTieBreaker('MOT-1', 'APROBADA');
    assert.equal(warnMsg.includes('CEO titular'), true);
    assert.equal(state.data.companies['CO-A01'].votingMotions[0].status, 'ABIERTA');

    // Caso 2: CEO titular SÍ puede abrir voto de calidad
    state.user = { role: 'CEO', coId: 'CO-A01', admin: false };
    ui.promptTieBreaker('MOT-1');
    assert.equal(modalCalled, true);
});

test('X-01 y X-02: Auxiliar sin vincular obtiene HUD claro y toggle de filtro OPEN -> ALL en Entregables', () => {
    const ctx = createMarsketContext();
    const { ui, state } = ctx;
    state.user = { role: 'AUXILIAR', coId: 'CO-A01', admin: false };
    state.data = {
        companies: {
            'CO-A01': { id: 'CO-A01', name: 'AERO NOVA', balance: 500, auxRoleDept: '' }
        }
    };

    const infoEl = { className: '', innerHTML: '', title: '' };
    const origGetById = ctx.document.getElementById.bind(ctx.document);
    ctx.document.getElementById = (id) => id === 'hud-info' ? infoEl : origGetById(id);

    ui.updateHUD();
    assert.equal(infoEl.innerHTML.includes('AUXILIAR · APOYO GENERAL'), true);

    ui.render = () => {};
    ui.roleDeliverablesStatus = 'ALL';
    ui.setRoleDeliverablesStatusFilter('OPEN');
    assert.equal(ui.roleDeliverablesStatus, 'OPEN');
    ui.setRoleDeliverablesStatusFilter('OPEN');
    assert.equal(ui.roleDeliverablesStatus, 'ALL');
});

test('X-03: _buildCompanyCardFaceHtml muestra IGE exacto con canSeeBack=true e igePublic con canSeeBack=false (suelo 30)', () => {
    const ctx = createMarsketContext();
    const { ui } = ctx;
    const co = {
        id: 'CO-A01',
        name: 'AERO NOVA',
        cardMetrics: {
            tier: 1,
            ige: 14.3,
            igePublic: 12.8,
            academic: { subjectsCount: 1 }
        }
    };

    const ownHtml = ui._buildCompanyCardFaceHtml(co, false, '', true);
    const rivalHtml = ui._buildCompanyCardFaceHtml(co, false, '', false);

    assert.equal(ownHtml.includes('14.3'), true);
    assert.equal(ownHtml.includes('>30<'), true);
    assert.equal(rivalHtml.includes('12.8'), true);
    assert.equal(rivalHtml.includes('14.3'), false);
});

test('X-04: renderBrentChartSvg acota la coordenada X de Inicio dentro del SVG', () => {
    const ctx = createMarsketContext();
    const { gamification } = ctx;
    const svg = gamification.renderBrentChartSvg(
        [{ sessionKey: '2026-11-02_0800', usd: 75 }],
        70,
        144,
        [{ date: '2026-10-01', usd: 70 }],
        { theme: 'light' }
    );

    const m = svg.match(/<text x="([0-9.]+)"[^>]*>Inicio<\/text>/);
    assert.ok(m, 'Debe renderizar el marcador Inicio');
    const xVal = Number(m[1]);
    assert.equal(xVal >= 24 && xVal <= 300, true);
});

test('G-05 y X-03: renderizado completo de viewDashboard, viewRoleDeliverables y viewContracts sin ReferenceError y con progreso en vivo', () => {
    const ctx = createMarsketContext();
    const { ui, state, document } = ctx;
    state.user = { role: 'CEO', coId: 'CO-A01', admin: false };
    state.data = {
        config: {
            currentPhase: 'I',
            phaseSchedule: { I: { start: '2026-09-01', end: '2099-12-31' } },
            featureFlags: { league: 'all', cards: 'all' }
        },
        companies: {
            'CO-A01': {
                id: 'CO-A01',
                name: 'AERO NOVA',
                classGroup: 'A',
                balance: 500,
                deliverables: {},
                orders: [{ id: 'O1', status: 'PENDIENTE_FINANZAS', total: 20 }],
                contracts: {
                    I: {
                        contractId: 'F1-C02',
                        company: 'PLD SPACE',
                        title: 'Fondo Semilla',
                        requirements: 'Obtener patrocinio Oro o Plata',
                        verification: 'Micro-Pitch',
                        reward: 200,
                        penalty: 75,
                        status: 'EN_CURSO'
                    }
                }
            }
        }
    };

    const container = { innerHTML: '', children: [], appendChild(c) { this.children.push(c); } };
    const origCreate = document.createElement.bind(document);
    document.createElement = () => ({ className: '', innerHTML: '' });

    ui.viewDashboard(container);
    const dashHtml = container.children[0]?.innerHTML || '';
    assert.equal(dashHtml.includes("openCeoDeptPulseModal('TEC')"), true);
    assert.equal(dashHtml.includes("ordersDeptFilter='TECH'"), false);

    container.children = [];
    ui.viewRoleDeliverables(container);
    assert.equal((container.children[0]?.innerHTML || '').length > 0, true);

    container.children = [];
    ui.contractsSubTab = 'contracts';
    ui.contractsPhaseTab = 'I';
    ui.viewContracts(container);
    const ctrHtml = container.children[0]?.innerHTML || '';
    assert.equal(ctrHtml.includes('Tractor:'), true);
    assert.equal(ctrHtml.includes('Pendiente de patrocinio ORO o PLATA'), true);

    document.createElement = origCreate;
});

test('E1-Brújula: handleCompassHereAction usa #viewport (no #app-viewport) y hace scroll', () => {
    const ctx = createMarsketContext();
    const { ui, document } = ctx;
    let queriedSelector = '';
    let scrolled = false;
    const origQS = document.querySelector.bind(document);
    document.querySelector = (sel) => {
        queriedSelector = sel;
        return {
            scrollIntoView() { scrolled = true; },
            classList: { add() {}, remove() {} }
        };
    };

    ui.handleCompassHereAction('dashboard');
    assert.equal(queriedSelector.includes('#viewport'), true);
    assert.equal(queriedSelector.includes('#app-viewport'), false);
    assert.equal(scrolled, true);
    document.querySelector = origQS;
});

test('E1-Ingeniería: ui.render() respeta getDefaultEngineeringSubTab (market cuando 0 órdenes)', () => {
    const ctx = createMarsketContext();
    const { ui, state, document } = ctx;
    state.user = { role: 'TECNICO', coId: 'CO-A01', admin: false };
    state.data = {
        config: { currentPhase: 'I' },
        companies: {
            'CO-A01': { id: 'CO-A01', name: 'AERO NOVA', orders: [], cart: [], bom: [] }
        }
    };
    const origGetById = document.getElementById.bind(document);
    document.getElementById = (id) => id === 'viewport' ? { innerHTML: '', appendChild() {}, addEventListener() {}, removeEventListener() {} } : origGetById(id);

    ui.current = 'engineering';
    ui.engineeringSubTab = null;
    ui.viewEngineering = () => {};
    ui.updateHUD = () => {};
    ui.render();

    assert.equal(ui.engineeringSubTab, 'market');
    document.getElementById = origGetById;
});

test('E4-Órbita: ui.navigate fuera de news cancela _orbitaReadTimer y limpia activeFullArticleReader', () => {
    const ctx = createMarsketContext();
    const { ui, state } = ctx;
    state.user = { role: 'CEO', coId: 'CO-A01', admin: false, isVip: false };
    ui.render = () => {};
    ui.activeFullArticleReader = { id: 'ART-1' };
    ui._orbitaReadTimer = setTimeout(() => {}, 15000);

    ui.navigate('finance');
    assert.equal(ui._orbitaReadTimer, null);
    assert.equal(ui.activeFullArticleReader, null);
});

test('Seguridad PHP: contratos de servidor en api/index.php (tie-breaker CEO titular, REVIEW_AI_PROMPT, AESA saldo libre, dividendos final)', () => {
    const php = fs.readFileSync(path.join(ROOT_DIR, 'api/index.php'), 'utf8');
    assert.equal(php.includes("$stuRawRole === 'CEO' && in_array($im['result']"), true);
    assert.equal(php.includes('INVALID_AI_PROMPT_TRANSITION'), true);
    assert.equal(php.includes('INVALID_REJECT_REASON'), true);
    assert.equal(php.includes('$freeBalAesa = round($curBalAesa - computeCommittedB2CServer($co), 2);'), true);
    assert.equal(php.includes("$coRef['ledger'][0]['final'] = $coRef['balance'];"), true);
});
