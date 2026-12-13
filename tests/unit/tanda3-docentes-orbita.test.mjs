// tests/unit/tanda3-docentes-orbita.test.mjs
// Tanda T3 (Plan de Auditoría de Bugs post v2.1.00 — Sesión 3: Docentes, Coordinación, Fase V y Órbita.):
// 6 tests activos sobre mecanismos verificados en verde (D1-D5b) + 14 test.todo de regresión (Tanda 8C).

import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { createMarsketContext, ROOT_DIR } from '../helpers/marsket-vm.mjs';

const read = (rel) => fs.readFileSync(path.join(ROOT_DIR, rel), 'utf8');

// ---------------------------------------------------------------------------
// S3-D1: Fase V Concurso Final (clases A-F, podio único y privacidad borrador)
// ---------------------------------------------------------------------------
test('S3-D1: Fase V excluye TEST, evita duplicados en podio y oculta alturas/E/premios mientras published === false', () => {
    const ctx = createMarsketContext();
    const { state, ui } = ctx;

    assert.deepEqual(Array.from(ui.getContestClasses()), ['A', 'B', 'C', 'D', 'E', 'F']);

    const companies = {
        coA: { id: 'coA', name: 'AlphaRocket', classGroup: 'A', slogan: 'Al cielo' },
        coB: { id: 'coB', name: 'BetaSpace', classGroup: 'B', slogan: 'Más alto' },
        sandbox_master: { id: 'sandbox_master', name: 'TEST-0000', classGroup: 'TEST', isTestCompany: true }
    };

    const rawDraft = {
        finalists: { A: 'coA', B: 'coB', TEST: 'sandbox_master' },
        launches: { coA: { heightMm: 12000, costEurV: 60, efficiency: 200, videoUrl: '' } },
        podium: { first: '', second: 'coA', third: 'coA' },
        roleAwards: { CEO: 'coA' },
        published: true
    };
    const norm = state.normalizeFinalContest(rawDraft, companies, []);
    // Sin podium.first no puede publicarse y no permite duplicados en podio
    assert.equal(norm.published, false);
    assert.equal(norm.podium.third, null);
    assert.equal(norm.finalists.TEST, undefined);

    state.data.companies = companies;
    state.data.finalContest = norm;
    state.user = { admin: false, coId: 'coA', role: 'CEO' };
    const draftHtml = ui.renderContestNewsShowcase(companies.coA);
    assert.equal(draftHtml.includes('AlphaRocket'), true);
    assert.equal(draftHtml.includes('12000'), false);
    assert.equal(draftHtml.includes('200.0000'), false);

    // Con podium.first y published = true sí muestra podio y eficiencia
    norm.podium.first = 'coA';
    norm.podium.second = 'coB';
    norm.published = true;
    const pubHtml = ui.renderContestNewsShowcase(companies.coA);
    assert.equal(pubHtml.includes('200.0000'), true);
    assert.equal(pubHtml.includes('MarsKet Gold'), true);
});

// ---------------------------------------------------------------------------
// S3-D2: Coordinación — Costes Reales (€) sin B2B y Desglose IGE (Bloque Marca)
// ---------------------------------------------------------------------------
test('S3-D2: getCompanyPhysicalSpendEur excluye B2B (0 €) y openIgeBreakdownModal muestra los 5 bloques con desglose de Marca', () => {
    const ctx = createMarsketContext();
    const { state, ui } = ctx;
    state.user = { admin: true, isCoordinator: true, role: 'COORD_ALEX', coId: null };

    const co = {
        id: 'CO-D2',
        name: 'OrbitLab',
        classGroup: 'A',
        realCosts: [
            { eur: 14.5, shop: 'Ferretería' },
            { eur: 50.0, shop: 'MERCADO B2B' },
            { eur: -5, shop: 'Error' },
            { eur: 6.25, shop: 'Supermercado' }
        ],
        cardMetrics: {
            ige: 71.4,
            igeBreakdown: {
                rawIge: 71.4,
                finalIge: 71.4,
                penalties: { totalPts: 0, capPts: 15, items: [] },
                blocks: [
                    { key: 'tech', label: 'Técnico', pts: 18, maxPts: 25, detail: { bestE: 120, maxHeightMm: 9000, verifiedFlights: 2 } },
                    { key: 'econ', label: 'Económico', pts: 15, maxPts: 20, detail: { balance: 1800, completedContracts: 2, contractsDenom: 4, sponsorTier: 'Ninguno' } },
                    { key: 'acad', label: 'Académico', pts: 14, maxPts: 20, detail: { evaluatedSubjects: 3, bySubject: { FYQ: 7.5 } } },
                    { key: 'brand', label: 'Marca', pts: 11.4, maxPts: 15, detail: { mktActionRatio: 0.5, brandReadyRatio: 1, prPubCount: 1, orbitaReads: 5 } },
                    { key: 'culture', label: 'Cultura y Gobernanza', pts: 13, maxPts: 20, detail: { medalsCount: 4, activeTotal: 32, punctualityRatio: 0.8, validAiCount: 2, b2bOps: 1 } }
                ]
            }
        }
    };
    state.data.companies = { 'CO-D2': co };

    assert.equal(ui.getCompanyPhysicalSpendEur(co), 20.75);

    let modalHtml = '';
    ui.showModal = (_title, html) => { modalHtml = String(html || ''); };
    ui.openIgeBreakdownModal('CO-D2');
    assert.equal(modalHtml.includes('71.4'), true);
    assert.equal(modalHtml.includes('Identidad (Logo/Eslogan): 100%'), true);
    assert.equal(modalHtml.includes('Lecturas Órbita: 5'), true);
});

// ---------------------------------------------------------------------------
// S3-D3: Catálogo Oficial sin I+D y Buzón Confidencial HR (DOC_2)
// ---------------------------------------------------------------------------
test('S3-D3: isCustomOrIdCatalogItem filtra I+D/Externo y renderAdminHR oculta emisor tras <details> con copia [PDF]', () => {
    const ctx = createMarsketContext();
    const { state, ui } = ctx;
    state.user = { admin: true, isCoordinator: true, role: 'COORD_ALEX', coId: null };

    assert.equal(ui.isCustomOrIdCatalogItem({ id: 'O03', category: 'Estructural', origin: 'B2C' }), false);
    assert.equal(ui.isCustomOrIdCatalogItem({ id: 'CUST-1', category: 'Estructural' }), true);
    assert.equal(ui.isCustomOrIdCatalogItem({ id: 'X1', category: 'Externo' }), true);
    assert.equal(ui.isCustomOrIdCatalogItem({ id: 'X2', origin: 'I+D Local' }), true);
    assert.equal(ui.isCustomOrIdCatalogItem({ id: 'X3', name: '[ESP] Tobera' }), true);
    assert.equal(ui.isCustomOrIdCatalogItem({ id: 'X4', exclusiveFor: 'co_1' }), true);

    state.data.companies = {
        co_hr: {
            id: 'co_hr',
            name: 'VegaAero',
            classGroup: 'A',
            inactivityReports: [
                {
                    id: 'HR-1',
                    status: 'PENDIENTE',
                    date: '2026-12-10',
                    reportedDept: 'TECNICO',
                    reportingRole: 'FINANZAS',
                    reason: 'Incumplimiento reiterado de plazos',
                    driveUrl: 'https://docs.google.com/document/d/1HrDocAbCdEfGhIjKl/edit'
                }
            ]
        }
    };
    const hrHtml = ui.renderAdminHR();
    assert.equal(hrHtml.includes('Ver emisor confidencial'), true);
    assert.equal(hrHtml.includes('FINANZAS'), true);
    assert.equal(hrHtml.includes('/export?format=pdf'), true);
});

// ---------------------------------------------------------------------------
// S3-D4: Ponderaciones LOMLOE 100%, exclusión BIO y botón [⬇️ PDF] docente
// ---------------------------------------------------------------------------
test('S3-D4: RUBRIC_CONFIG suma 100% en las 6 materias evaluadoras (sin BIO) y renderTeacherPdfBtnHtml solo aparece en docentes', () => {
    const ctx = createMarsketContext();
    const { state, ui, RUBRIC_CONFIG } = ctx;

    assert.equal(RUBRIC_CONFIG.BIO, undefined);
    for (const subj of ['FYQ', 'LYE', 'LEN', 'ECO', 'MAT', 'ING']) {
        const sum = RUBRIC_CONFIG[subj].criteria.reduce((acc, c) => acc + Number(c.weight || 0), 0);
        assert.ok(Math.abs(sum - 1) < 1e-9, `${subj} suma ${sum}`);
    }
    const lenWeights = RUBRIC_CONFIG.LEN.criteria.map((c) => Number(c.weight));
    assert.equal(lenWeights.filter((w) => Math.abs(w - 0.025) < 1e-9).length, 4);
    assert.equal(lenWeights.includes(0.4), true);
    assert.equal(lenWeights.includes(0.5), true);

    const driveUrl = 'https://docs.google.com/document/d/1AbCdEfGhIjKlMnOpQr/edit';
    state.user = { admin: true, role: 'LEN', coId: null };
    assert.equal(ui.renderTeacherPdfBtnHtml(driveUrl).includes('/export?format=pdf'), true);

    state.user = { admin: false, role: 'CEO', coId: 'co_1' };
    assert.equal(ui.renderTeacherPdfBtnHtml(driveUrl), '');

    state.user = { admin: false, isVip: true, role: 'VIP', coId: null };
    assert.equal(ui.renderTeacherPdfBtnHtml(driveUrl), '');
});

// ---------------------------------------------------------------------------
// S3-D5a: Órbita. Digital (XSS Markdown, secciones), sw.js y .htaccess
// ---------------------------------------------------------------------------
test('S3-D5a: formatOrbitaParagraphs escapa HTML, ORBITA_SECTIONS ordena marsket y sw.js/.htaccess protegen API y datos', () => {
    const ctx = createMarsketContext();
    const { ui, ORBITA_SECTIONS } = ctx;

    const rendered = ui.formatOrbitaParagraphs('<script>alert(1)</script>\n**Hito Orbital**');
    assert.equal(rendered.includes('<script>'), false);
    assert.equal(rendered.includes('&lt;script&gt;alert(1)&lt;/script&gt;'), true);
    assert.equal(rendered.includes('<strong>Hito Orbital</strong>'), true);

    const secIds = ORBITA_SECTIONS.map((s) => s.id);
    const idxInd = secIds.indexOf('industria');
    const idxMkt = secIds.indexOf('marsket');
    const idxQuien = secIds.indexOf('quien');
    assert.ok(idxInd >= 0 && idxMkt === idxInd + 1 && idxQuien === idxMkt + 1);
    assert.equal(secIds.includes('historia'), true);
    assert.equal(secIds.includes('juguetes'), true);

    const swSrc = read('sw.js');
    assert.equal(swSrc.includes("url.pathname.startsWith('/api/') || event.request.method !== 'GET'"), true);

    const htaccessSrc = read('.htaccess');
    assert.equal(htaccessSrc.includes('RewriteRule ^data(/.*)?$ - [F,L]'), true);
    assert.equal(htaccessSrc.includes('Header always set X-Frame-Options "DENY"'), true);
});

// ---------------------------------------------------------------------------
// S3-D5b: Estudio Impreso A3 (múltiplos de 4, imposición de dorsos y directorio real)
// ---------------------------------------------------------------------------
test('S3-D5b: Estudio A3 normaliza múltiplos de 4, impone dorsos pares y mantiene directorio español real', () => {
    const ctx = createMarsketContext();
    const { ui } = ctx;

    const ed = {
        id: 'ED-1',
        pages: [
            { pageNumber: 1, slots: [{ id: 's1', continuesToSlotId: 'huérfano' }] },
            { pageNumber: 2, slots: [{ id: 's2', continuationOfSlotId: 'inexistente' }] }
        ]
    };
    ui.normalizePrintEditionPages(ed);
    assert.equal(ed.pages.length, 8);
    assert.equal(ed.pages[0].slots[0].continuesToSlotId, '');
    assert.equal(ed.pages[1].slots[0].continuationOfSlotId, '');

    const pairs = ui.getPrintImposedPairs(8);
    assert.equal(pairs.length, 4);
    assert.deepEqual(Array.from(pairs, (p) => p.isBack), [false, true, false, true]);
    assert.deepEqual([pairs[0].leftIdx, pairs[0].rightIdx], [7, 0]);
    assert.deepEqual([pairs[1].leftIdx, pairs[1].rightIdx], [1, 6]);

    const realNames = ui.getWhoIsWhoRealPresets().map((x) => x.name);
    for (const expected of ['Open Cosmos', 'Arkadia Space', 'Anteral', 'EOSOL']) {
        assert.equal(realNames.includes(expected), true);
    }
});

// ---------------------------------------------------------------------------
// Regresiones pendientes detectadas en Sesión 3 (se activan en Tanda 8C)
// ---------------------------------------------------------------------------
test('REG-S3-01 [S3-CRIT-01]: ui-orbita usa safeHref en sourceUrl y stripDangerousUrlsRecursive limpia Unicode invisibles (\\u200B-\\u200D\\uFEFF) y valida esquema en /api/orbita/save y UPDATE_MARKETING', () => {
    const ctx = createMarsketContext();
    const { state, ui } = ctx;
    state.user = { admin: false, coId: 'coA', role: 'CEO' };
    state.data.news = [
        {
            id: 'NEWS-XSS-1',
            status: 'PUBLISHED',
            origin: 'REAL',
            title: 'Artículo Prueba',
            body: 'Cuerpo seguro',
            sourceUrl: 'java\u200Bscript:alert(1)'
        }
    ];
    ui.activeFullArticleReader = { kind: 'official', id: 'NEWS-XSS-1' };
    const html = ui.renderFullArticleReaderHtml('ES');
    assert.equal(html.toLowerCase().includes('javascript:'), false);
    assert.equal(html.includes('Fuente Original'), false);

    const php = read('api/index.php');
    const idxStrip = php.indexOf('function stripDangerousUrlsRecursive(');
    assert.notEqual(idxStrip, -1);
    const stripBlock = php.slice(idxStrip, idxStrip + 900);
    assert.equal(stripBlock.includes('\\x{200B}'), true);
    assert.equal(stripBlock.includes('isAllowedScheme'), true);

    const idxOrbSave = php.indexOf("if (\$endpoint === 'orbita/save')");
    assert.notEqual(idxOrbSave, -1);
    const orbSaveBlock = php.slice(idxOrbSave, idxOrbSave + 5000);
    assert.equal(orbSaveBlock.includes('INVALID_SOURCE_URL'), true);

    const idxMkt = php.indexOf("case 'UPDATE_MARKETING':");
    assert.notEqual(idxMkt, -1);
    const mktBlock = php.slice(idxMkt, idxMkt + 10000);
    assert.equal(mktBlock.includes("\$incomingItem['url'] = \$actDriveIn;"), true);
});
test('REG-S3-02 [S3-CRIT-02]: SAVE_GRADE servidor aplica sanciones gradePenalty < 0, poda rubricBreakdowns sobrescritos y limpia [🔄 Subsanado] solo en criterios calificados', async () => {
    const php = read('api/index.php');
    const sgIdx = php.indexOf("case 'SAVE_GRADE':");
    assert.notEqual(sgIdx, -1);
    const saveGradeBlock = php.slice(sgIdx, sgIdx + 9500);
    assert.equal(saveGradeBlock.includes("isset(\$co['sanctions'])"), true);
    assert.equal(saveGradeBlock.includes("\$sRef['gradePenaltyApplied'] = true;"), true);
    assert.equal(saveGradeBlock.includes('$isRecomputedRubric'), true);
    assert.equal(saveGradeBlock.includes('recalculateSubjectFinalGradeServer($co, $subj);'), true);
    assert.equal(saveGradeBlock.includes('$docToCritServer'), true);
    assert.equal(saveGradeBlock.includes('$lenPhaseToCrit'), true);
    assert.equal(saveGradeBlock.includes("if (abs((float)\$bVal['totalScore'] - (float)\$cleanScores[\$bCrit]) > 0.005)"), true);

    const evalJs = read('js/ui-docente-eval.js');
    assert.equal(evalJs.includes('const syncedBreakdowns = {};'), true);
    assert.equal(evalJs.includes('clearPressReleasePhases'), true);
    const saveRubricIdx = evalJs.indexOf('async saveRubricGraderScore(');
    assert.notEqual(saveRubricIdx, -1);
    const saveRubricBlock = evalJs.slice(saveRubricIdx, saveRubricIdx + 4500);
    assert.equal(saveRubricBlock.includes('pendingPenaltyPts'), false);
});
test('REG-S3-03 [S3-ALTO-01]: SETTLE_CONTRACT y VERIFY_FLIGHT en evidencias quedan restringidos a permisos válidos y los 6 docentes pueden consultar Acta General (100%) en solo lectura', () => {
    const php = read('api/index.php');
    const settleIdx = php.indexOf("case 'SETTLE_CONTRACT':");
    assert.notEqual(settleIdx, -1);
    assert.equal(php.slice(settleIdx, settleIdx + 400).includes('!$isCoord'), true);

    const vfIdx = php.indexOf("case 'VERIFY_FLIGHT':");
    assert.notEqual(vfIdx, -1);
    assert.equal(php.slice(vfIdx, vfIdx + 500).includes("['FYQ', 'MAT']"), true);

    const evalJs = read('js/ui-docente-eval.js');
    assert.equal(evalJs.includes("ui.teacherEvalSubView='ACTA'"), true);
    assert.equal(evalJs.includes('Consulta transversal de solo lectura'), true);
    assert.equal(evalJs.includes('Solo lectura · Liq. Coord.'), true);
    assert.equal(evalJs.includes('const canVerifyEv ='), true);
});
test('REG-S3-04 [S3-ALTO-02, S3-MED-04 y S3-MED-07]: resolveAuxRoleRequest, credenciales, featureFlags y getCompanyGrossOperatingCosts con rollback y tombstones', async () => {
    const ctx = createMarsketContext();
    const { state, ui } = ctx;
    const notifications = [];
    ui.notify = (msg, type) => notifications.push({ msg, type });
    ui.render = () => {};
    state.user = { role: 'COORD_MARIO', admin: true, isCoordinator: true };
    state.data = {
        config: { featureFlags: { medals: 'off', cards: 'off', league: 'off', brent: 'off' } },
        companies: {
            'CO-A': {
                id: 'CO-A',
                name: 'Astra',
                auxRoleDept: null,
                auxRoleRequest: { status: 'PENDIENTE', dept: 'FINANZAS', pin: '4321' },
                notifications: [],
                initialBalance: 2400,
                deletedLedgerTxIds: ['TX-DEL'],
                ledger: [
                    { id: 'TX-DEL', delta: -500, concept: 'Borrado' },
                    { id: 'TX-OK', delta: -100, concept: 'Gasto real' },
                    { id: 'TX-OK', delta: -100, concept: 'Duplicado' }
                ]
            }
        }
    };
    assert.equal(state.getCompanyGrossOperatingCosts(state.data.companies['CO-A']), 100);

    state.updatePin = async () => false;
    await ui.resolveAuxRoleRequest('CO-A', true);
    assert.equal(state.data.companies['CO-A'].auxRoleRequest.status, 'PENDIENTE');
    assert.equal(state.data.companies['CO-A'].notifications.length, 0);
    assert.equal(notifications.some(n => n.type === 'error'), true);

    state.saveFeatureFlags = async () => ({ ok: false, error: 'NETWORK' });
    await ui.setFeatureFlag('medals', 'all');
    assert.equal(state.data.config.featureFlags.medals, 'off');

    const mgmtJs = read('js/ui-docente-management.js');
    assert.equal(mgmtJs.includes('pendiente de sincronización'), false);
    const orbitaJs = read('js/ui-orbita.js');
    assert.equal(orbitaJs.includes('if (wasDraft && nextStatus === \'PUBLISHED\')'), true);
});
test('REG-S3-05 [S3-ALTO-03]: createStartup valida capital > 0 y rollback si falla pushToCloud/credentials, y deleteStartup libera ofertas EN_ADUANA cuando la empresa borrada era buyerCoId', () => {
    const php = read('api/index.php');
    const credIdx = php.indexOf("if (\$endpoint === 'admin/credentials')");
    assert.notEqual(credIdx, -1);
    const credBlock = php.slice(credIdx, credIdx + 14000);
    assert.equal(credBlock.includes("'COMPANY_NOT_FOUND'"), true);
    assert.equal(credBlock.includes('http_response_code(404)'), true);

    const delIdx = php.indexOf('if (!empty($allDeletedCompanyIds)) {');
    assert.notEqual(delIdx, -1);
    const delBlock = php.slice(delIdx, delIdx + 3600);
    assert.equal(delBlock.includes("\$bmRe['status'] = 'EN_VENTA';"), true);

    const mgmtJs = read('js/ui-docente-management.js');
    assert.equal(mgmtJs.includes('!Number.isFinite(cap) || cap <= 0'), true);
    assert.equal(mgmtJs.includes("mktOff.status = 'EN_VENTA';"), true);
    assert.equal(mgmtJs.includes('const okDel ='), true);
});
test('REG-S3-06 [S3-ALTO-04]: persistContestState en Fase V espera confirmación del servidor con lock/rollback y /api/contest/save valida concurrencia por updatedAt', async () => {
    const php = read('api/index.php');
    const cIdx = php.indexOf("if (\$endpoint === 'contest/save') {");
    assert.notEqual(cIdx, -1);
    const cBlock = php.slice(cIdx, cIdx + 2500);
    assert.equal(cBlock.includes("'CONTEST_CONFLICT'"), true);
    assert.equal(cBlock.includes('http_response_code(409)'), true);

    const ctx = createMarsketContext();
    const { state, ui } = ctx;
    state.user = { role: 'COORD', isCoordinator: true, admin: true };
    state.data = {
        companies: { 'CO-1': { id: 'CO-1', name: 'AERO', classGroup: 'A' } },
        finalContest: { finalists: { A: null }, launches: {}, podium: {}, roleAwards: {}, published: false, updatedAt: 100 }
    };
    state.saveLocalOnly = () => {};
    let sentExpected = null;
    state.saveFinalContest = async (_fc, expectedUpd) => {
        sentExpected = expectedUpd;
        return { ok: false, error: 'HTTP 409' };
    };
    const res = await ui.persistContestState({ finalists: { A: 'CO-1' }, launches: {}, podium: {}, roleAwards: {}, published: false });
    assert.equal(sentExpected, 100);
    assert.equal(res.ok, false);
    assert.equal(state.data.finalContest.finalists.A, null);

    // En 409 conflict: saveFinalContest ya refrescó state.data.finalContest desde el servidor y NO debe sobrescribirse con prevFc
    state.saveFinalContest = async () => {
        state.data.finalContest = { finalists: { A: 'CO-2' }, launches: {}, podium: {}, roleAwards: {}, published: false, updatedAt: 250 };
        return { ok: false, status: 409, conflict: true, error: 'Conflicto 409' };
    };
    const resConflict = await ui.persistContestState({ finalists: { A: 'CO-1' }, launches: {}, podium: {}, roleAwards: {}, published: false });
    assert.equal(resConflict.ok, false);
    assert.equal(resConflict.conflict, true);
    assert.equal(state.data.finalContest.finalists.A, 'CO-2');
    assert.equal(state.data.finalContest.updatedAt, 250);
});
test('REG-S3-07 [S3-ALTO-05]: confirmTeacherReturnPressRelease espera DOCENTE_REVIEW_DELIVERABLE con rollback y syncCompanyLenDeliverablesServer no revierte pressReleases devueltas', () => {
    const php = read('api/index.php');
    const drIdx = php.indexOf("case 'DOCENTE_REVIEW_DELIVERABLE':");
    assert.notEqual(drIdx, -1);
    const docRevBlock = php.slice(drIdx, drIdx + 6500);
    assert.equal(docRevBlock.includes('$lenDocToPhase'), true);
    assert.equal(docRevBlock.includes("\$co['pressReleases'][\$lenPh] = array_merge("), true);

    const slIdx = php.indexOf('function syncCompanyLenDeliverablesServer(');
    assert.notEqual(slIdx, -1);
    const syncLenBlock = php.slice(slIdx, slIdx + 4800);
    assert.equal(syncLenBlock.includes("\$deliv && (\$delivUrl !== '' || !empty(\$deliv['returnByTeacher']))"), true);
    assert.equal(syncLenBlock.includes("if (\$deliv && !empty(\$deliv['returnByTeacher']) && !\$isRet && \$prMs <= \$delivMs)"), true);

    const evalJs = read('js/ui-docente-eval.js');
    const retPrIdx = evalJs.indexOf('async confirmTeacherReturnPressRelease(coId, phaseKey)');
    assert.notEqual(retPrIdx, -1);
    const retPrBlock = evalJs.slice(retPrIdx, retPrIdx + 3600);
    assert.equal(retPrBlock.includes("await state.executeAction('DOCENTE_REVIEW_DELIVERABLE'"), true);
    assert.equal(retPrBlock.includes('co.pressReleases[phaseKey] = prevPrSnap;'), true);
});
test('REG-S3-08 [S3-ALTO-06]: _persistPrintStudio encola ediciones por id sin sobrescribir cambios en < 350 ms y pospone notificaciones ✅ hasta confirmar /api/orbita/save', async () => {
    const printJs = read('js/ui-print-newspaper.js');
    assert.equal(printJs.includes('editionsById'), true);
    assert.equal(printJs.includes('flushPrintStudioPending'), true);
    assert.equal(printJs.includes('payload.upsertPrintEditions = edList'), true);

    const php = read('api/index.php');
    const orbIdx = php.indexOf("if (\$endpoint === 'orbita/save') {");
    assert.notEqual(orbIdx, -1);
    const orbBlock = php.slice(orbIdx, orbIdx + 9500);
    assert.equal(orbBlock.includes('upsertPrintEditions'), true);

    const ctx = createMarsketContext();
    const { state, ui } = ctx;
    const sentPayloads = [];
    state.saveOrbitaToCloud = async (_mode, payload) => {
        sentPayloads.push(payload);
        return { ok: true };
    };
    ui._persistPrintStudio({ edition: { id: 'ED-1', issueLabel: 'Ed 1' } });
    const res = await ui._persistPrintStudio({ immediate: true, edition: { id: 'ED-2', issueLabel: 'Ed 2' } });
    assert.equal(res.ok, true);
    assert.equal(sentPayloads.length, 1);
    assert.equal(Array.isArray(sentPayloads[0].upsertPrintEditions), true);
    assert.equal(sentPayloads[0].upsertPrintEditions.length, 2);
});
test('REG-S3-09 [S3-ALTO-07 y S3-MED-14]: teacherValidate añade recreatedAt en CUST-${pid}, verifica pushToCloud(false) en catálogo/I+D, saveCatalogPrice no compite con onchange y COORDINATOR_DECIDE_BRAND exige PENDIENTE', () => {
    const mgmtJs = read('js/ui-docente-management.js');
    assert.equal(mgmtJs.includes('recreatedAt: nowVal'), true);
    assert.equal(mgmtJs.includes('const coId = req.company || req.coId;'), true);
    assert.equal(mgmtJs.includes('onchange="ui.updateCatalogPrice'), false);
    assert.equal(mgmtJs.includes('async addCatalogItem()'), true);
    assert.equal(mgmtJs.includes('async teacherValidate(pid, ok)'), true);
    assert.equal(mgmtJs.includes("acquireActionLock('exec-dividends'"), true);
    assert.equal(mgmtJs.includes("acquireActionLock('brand-decide-'"), true);

    const evalJs = read('js/ui-docente-eval.js');
    assert.equal(evalJs.includes('_savingRubricGrader'), true);
    assert.equal(evalJs.includes("acquireActionLock('save-rubric-editor'"), true);

    const php = read('api/index.php');
    const bIdx = php.indexOf("case 'COORDINATOR_DECIDE_BRAND':");
    assert.notEqual(bIdx, -1);
    const brandBlock = php.slice(bIdx, bIdx + 800);
    assert.equal(brandBlock.includes("'BRAND_ALREADY_DECIDED'"), true);
});
test('REG-S3-10 [S3-ALTO-08]: approveMktActionByCoordinator elimina mutación optimista de respaldo y notifica error si falla GRADE_MKT_ACTION', async () => {
    const ctx = createMarsketContext();
    const { state, ui } = ctx;
    const notifications = [];
    ui.notify = (msg, type) => notifications.push({ msg, type });
    ui.render = () => {};
    ui.checkCoordinatorAccess = () => true;
    state.user = { role: 'COORD_ALEX', admin: true, isCoordinator: true };
    state.data = {
        companies: {
            'CO-A': {
                id: 'CO-A',
                name: 'AERO',
                marketingCampaigns: [{
                    id: 'CMP-1',
                    executedActions: [{ id: 'ACT-1', title: 'Video', status: 'VALIDADO_CEO' }]
                }]
            }
        }
    };
    state.executeAction = async () => ({ success: false, error: 'HTTP 409' });
    await ui.approveMktActionByCoordinator('CO-A', 'CMP-1', 'ACT-1');
    assert.equal(state.data.companies['CO-A'].marketingCampaigns[0].executedActions[0].status, 'VALIDADO_CEO');
    assert.equal(notifications.some(n => n.type === 'error'), true);
    assert.equal(notifications.some(n => n.type === 'success'), false);
});
test('REG-S3-11 [S3-MED-01]: state.normalizeNewsItem conserva doc15Phase para que /api/orbita/save marque co.pressReleases[phase].status = PUBLISHED', () => {
    const ctx = createMarsketContext();
    const item = ctx.state.normalizeNewsItem({
        id: 'NEWS-15',
        title: 'Nota de prensa',
        body: 'Contenido',
        doc15Phase: 'iii'
    });
    assert.equal(item.doc15Phase, 'III');

    const badItem = ctx.state.normalizeNewsItem({
        id: 'NEWS-16',
        title: 'Noticia normal',
        body: 'Contenido',
        doc15Phase: 'INVALID'
    });
    assert.equal(badItem.doc15Phase, null);
});
test('REG-S3-12 [S3-MED-05]: fetchFromCloud conserva borradores de notas/feedback en #eval-company-panel al perder foco al abrir Drive', () => {
    const ctx = createMarsketContext();
    const { state, ui } = ctx;
    state.user = { role: 'FYQ', admin: true };
    ui.evalSelectedCo = 'CO-A';
    state.data = {
        companies: {
            'CO-A': {
                id: 'CO-A',
                name: 'AERO',
                grades: { FYQ: { scores: { c1: 7 }, feedback: 'Bien' } }
            }
        }
    };
    ui._evalDrafts['CO-A:FYQ'] = { scores: { c1: 8.5 }, feedback: 'Revisado Drive' };
    assert.equal(ui.hasUnsavedEvalDraft(), true);
    ui.clearEvalDraft('CO-A', 'FYQ');
    assert.equal(ui.hasUnsavedEvalDraft(), false);

    const stateJs = read('js/state.js');
    assert.equal(stateJs.includes('hasUnsavedEvalDraft'), true);
});
test('REG-S3-15 [S3-DUDA-02 + S3-DUDA-03 + S3-MED-08]: IA solo LYE/COORD, Visor de Rúbrica Opción B con sin evaluar y trigonometría sin vídeo', () => {
    const opsJs = read('js/ui-empresa-ops.js');
    assert.equal(opsJs.includes("roleAi === 'LYE'"), true);

    const ctx = createMarsketContext();
    const { ui } = ctx;
    const rubric = {
        items: [
            { id: 'i1', weightPct: 50, isBonus: false },
            { id: 'i2', weightPct: 50, isBonus: false }
        ]
    };
    const partialCalc = ui.computeStructuredRubricGrade(rubric, { i1: { level: 'l3', score: 8 }, i2: { level: null, score: '' } });
    assert.equal(partialCalc.hasAnyScore, true);
    assert.equal(partialCalc.ungradedBaseCount, 1);
    assert.equal(partialCalc.totalScore, 4);

    const emptyCalc = ui.computeStructuredRubricGrade(rubric, { i1: { level: null, score: '' }, i2: { level: null, score: '' } });
    assert.equal(emptyCalc.hasAnyScore, false);
    assert.equal(emptyCalc.ungradedBaseCount, 2);

    const evalJs = read('js/ui-docente-eval.js');
    assert.equal(evalJs.includes('Guardar como «Sin evaluar»'), true);
    assert.equal(evalJs.includes('Subcriterios sin evaluar'), true);
    assert.equal(evalJs.includes("item.status === 'RETURNED_BY_TEACHER'"), true);
    assert.equal(evalJs.includes('En taller (borrador)'), true);

    const coreJs = read('js/ui-docente-core.js');
    assert.equal(coreJs.includes('🚀 AESA y Recepción FyQ'), true);
    assert.equal(coreJs.includes('if (hasTr && !hasVid && !fl.trigValidated) return cnt + 1;'), true);
});
test('REG-S3-13 [S3-MED-12]: modalManagePhases y batchSetPhaseState operan en Europe/Madrid y saveDeliverableSchedule rechaza openDate > deadline', async () => {
    const mgmtJs = read('js/ui-docente-management.js');
    const mIdx = mgmtJs.indexOf('modalManagePhases()');
    const modalBlk = mgmtJs.slice(mIdx, mIdx + 2000);
    assert.equal(modalBlk.includes('_toMadridDateTimeInput'), true);
    const bIdx = mgmtJs.indexOf('async batchSetPhaseState(');
    const batchBlk = mgmtJs.slice(bIdx, bIdx + 2000);
    assert.equal(batchBlk.includes('_toMadridDateTimeInput'), true);
    const sIdx = mgmtJs.indexOf('async saveDeliverableSchedule(');
    const schedBlk = mgmtJs.slice(sIdx, sIdx + 3000);
    assert.equal(schedBlk.includes('openMs > deadMs'), true);

    const ctx = createMarsketContext();
    const { state, ui, document } = ctx;
    state.user = { role: 'COORD', isCoordinator: true, admin: true };
    const notes = [];
    ui.notify = (msg, type) => notes.push({ msg, type });
    const mockEls = {
        'sched-open-brandIdentity_dec': { value: '2026-12-20' },
        'sched-dead-brandIdentity_dec': { value: '2026-12-15' },
        'sched-guide-brandIdentity_dec': { value: '' },
        'sched-rubric-brandIdentity_dec': { value: '' }
    };
    const origGetById = document.getElementById;
    document.getElementById = (id) => mockEls[id] || (typeof origGetById === 'function' ? origGetById.call(document, id) : null);
    await ui.saveDeliverableSchedule('brandIdentity_dec');
    assert.equal(notes.some(n => n.type === 'error' && n.msg.includes('posterior')), true);
});
test('REG-S3-14 [S3-MED-13 + S2-DUDA-02]: exportCredentialsCSV, exportOfficialCatalogCSV y exportSubjectGradesCSV usan escapeCSVCell, BOM UTF-8 y fallback classGroup || A; Carta VITRINA muestra Próximamente si medals=off', async () => {
    const ctx = createMarsketContext();
    const { state, ui } = ctx;
    assert.equal(ui.escapeCSVCell('=CMD()'), `"'=CMD()"`);
    assert.equal(ui.escapeTSVCell('@SUM(A1)'), `'@SUM(A1)`);

    const mgmtJs = read('js/ui-docente-management.js');
    const credIdx = mgmtJs.indexOf('async exportCredentialsCSV(');
    const credBlk = mgmtJs.slice(credIdx, credIdx + 1200);
    assert.equal(credBlk.includes("'\\uFEFF'"), true);
    assert.equal(credBlk.includes('this.escapeCSVCell'), true);

    const catIdx = mgmtJs.indexOf('exportOfficialCatalogCSV() {');
    const catBlk = mgmtJs.slice(catIdx, catIdx + 1200);
    assert.equal(catBlk.includes('this.escapeCSVCell'), true);

    const evalJs = read('js/ui-docente-eval.js');
    const grIdx = evalJs.indexOf('exportSubjectGradesCSV(subject) {');
    const grBlk = evalJs.slice(grIdx, grIdx + 1200);
    assert.equal(grBlk.includes('this.escapeCSVCell'), true);
    assert.equal(grBlk.includes("co.classGroup || 'A'"), true);

    // [S2-DUDA-02] Carta con cards=all y medals=off muestra Próximamente en VITRINA
    state.data = {
        config: { featureFlags: { cards: 'all', medals: 'off' } },
        companies: { 'CO-1': { id: 'CO-1', name: 'AERO', classGroup: 'A', cardMetrics: { ige: 60, tier: 'ORO', bars: [60, 60, 60, 60, 60] } } }
    };
    const backHtml = ui._buildCompanyCardFaceHtml(state.data.companies['CO-1'], true, '', true);
    assert.equal(backHtml.includes('Próximamente'), true);
    assert.equal(backHtml.includes('0/32'), false);
});
