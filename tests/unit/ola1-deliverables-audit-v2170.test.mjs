import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { createMarsketContext } from '../helpers/marsket-vm.mjs';

const ROOT = process.cwd();
const read = (rel) => fs.readFileSync(path.join(ROOT, rel), 'utf8');

function extractBlock(src, marker, len = 4500) {
    const idx = src.indexOf(marker);
    assert.notEqual(idx, -1, `No se encontró el marcador: ${marker}`);
    return src.slice(idx, idx + len);
}

test('OLA1-01: POST /api/state de alumnos trata deliverables y pressReleases como 100% solo lectura', () => {
    const php = read('api/index.php');
    const stuBlk = extractBlock(php, 'if (!$isTeacher && !$isRestoreBackup) {', 45000);
    assert.equal(stuBlk.includes("deliverables y pressReleases son 100% solo lectura para alumnos en POST /api/state"), true);
    assert.equal(stuBlk.includes("\$incCo['deliverables'] = is_array(\$otherCo['deliverables'] ?? null) ? \$otherCo['deliverables'] : [];"), true);
    assert.equal(stuBlk.includes("\$incCo['pressReleases'] = is_array(\$otherCo['pressReleases'] ?? null) ? \$otherCo['pressReleases'] : [];"), true);
});

test('OLA1-02: Guardas estrictas en SUBMIT_DELIVERABLE, CEO_REVIEW_DELIVERABLE y REGISTER_AI_PROMPT', () => {
    const php = read('api/index.php');

    const subBlk = extractBlock(php, "case 'SUBMIT_DELIVERABLE':", 16500);
    assert.equal(subBlk.includes("'FORBIDDEN_WORKSHOP_TRANSITION'"), true, 'TECNICO no debe saltarse a Operaciones en hoja_taller_fyq');
    assert.equal(subBlk.includes("'INVALID_WORKSHOP_REASON'"), true, 'Zero-Text obligatorio en incidencias de taller');
    assert.equal(subBlk.includes("if (!isValidDriveUrlServer(\$rawRetUrlSub))"), true, 'returnDriveUrl debe validarse en servidor');
    assert.equal(subBlk.includes("'iteration' => count(\$existingHistory) + 1"), true, 'history de servidor debe usar esquema enriquecido');
    assert.equal(subBlk.includes("if (\$status === 'DELIVERED_TO_TEACHER' && \$prevTeacherReturned)"), true, 'resubmittedAfterTeacherReturn solo autoritativo de servidor');

    const ceoBlk = extractBlock(php, "case 'CEO_REVIEW_DELIVERABLE':", 16500);
    assert.equal(ceoBlk.includes("'DELIVERABLE_PUBLISHED'"), true);
    assert.equal(ceoBlk.includes("'INVALID_DELIVERABLE_STATE'"), true);
    assert.equal(ceoBlk.includes("'NOT_TEACHER_RETURNED'"), true);
    assert.equal(ceoBlk.includes("'INVALID_RETURN_REASON'"), true);
    assert.equal(ceoBlk.includes("\$hasExistingGradeCeo"), true);

    const regAiBlk = extractBlock(php, "case 'REGISTER_AI_PROMPT':", 700);
    assert.equal(regAiBlk.includes("if (!\$isStudentOfCompany && !\$isCoord)"), true, 'Docentes no-COORD bloqueados en REGISTER_AI_PROMPT');
});

test('OLA1-03: Órbita no resucita DOC_15 devuelto; POST /api/state docente protege resetAt y RBAC de calendario por asignatura', () => {
    const php = read('api/index.php');

    const orbBlk = extractBlock(php, "if (\$srcType === 'DOC_15' && in_array(\$doc15Ph, ['I', 'II', 'III', 'IV'], true))", 2200);
    assert.equal(orbBlk.includes('$shouldSkipReturnedOrb'), true);
    assert.equal(orbBlk.includes("if (!\$shouldSkipReturnedOrb &&"), true);

    const cfgBlk = extractBlock(php, "\$cfgSubjMap = getDeliverableSubjectMapServer();", 5500);
    assert.equal(cfgBlk.includes("\$restrictCfgBySubj"), true);
    assert.equal(cfgBlk.includes("if (\$restrictCfgBySubj && strtoupper((string)(\$cfgSubjMap[(string)\$dKey] ?? '')) !== \$cfgTeacherRole)"), true);
    assert.equal(cfgBlk.includes("if (!empty(\$mergedSched) || \$restrictCfgBySubj)"), true, 'Debe sobrescribir deliverableSchedule aunque $mergedSched esté vacío');
    assert.equal(cfgBlk.includes("unset(\$incCfg['guidelines']);"), true, 'Debe limpiar guidelines ajenas si el servidor no tenía guidelines');

    const rstBlk = extractBlock(php, "\$clientResetNewer = \$isCoord && ((int)(\$co['resetAt'] ?? 0) > (int)(\$sCo['resetAt'] ?? 0));", 600);
    assert.equal(rstBlk.includes("\$serverResetNewer = ((int)(\$sCo['resetAt'] ?? 0) > (int)(\$co['resetAt'] ?? 0));"), true);
    assert.equal(rstBlk.includes("\$co = \$sCo;\n                            continue;"), true);
});

test('OLA1-04: Sanciones con appliedDelta, Sin evaluar limpia gradePenaltyApplied, LEN limpia ambos flags y MAT notifica a OPERACIONES_IA', () => {
    const php = read('api/index.php');
    const sgBlk = extractBlock(php, "case 'SAVE_GRADE':", 13000);
    assert.equal(sgBlk.includes("unset(\$sRef['appliedDelta']);"), true);
    assert.equal(sgBlk.includes("\$co['sanctions'][\$sIdxApply]['appliedDelta'] = -\$actualApplied;"), true);
    assert.equal(sgBlk.includes("\$lenPhaseToDocKeyGrd = ['I' => 'lenPressRelease', 'II' => 'lenAd', 'III' => 'lenReportage', 'IV' => 'lenNews'];"), true);
    assert.equal(sgBlk.includes("'MAT' => 'OPERACIONES_IA'"), true);

    const addSancBlk = extractBlock(php, "\$sanctionObj['gradePenaltyApplied'] = true;", 400);
    assert.equal(addSancBlk.includes("\$sanctionObj['appliedDelta'] = round(\$nextCritVal - (float)\$prevCritVal, 2);"), true);

    const revSancBlk = extractBlock(php, "case 'REVOKE_SANCTION':", 8500);
    assert.equal(revSancBlk.includes("\$revAppliedAbs = isset(\$sRef['appliedDelta'])"), true);
    assert.equal(revSancBlk.includes("\$baseScore = min(10.0, round((float)\$curVal + \$revAppliedAbs + \$sumActiveAppliedAbs, 2));"), true);
    assert.equal(revSancBlk.includes("unset(\$sRef['appliedDelta']);"), true);
});

test('OLA1-05: Barras de rol IGE incluyen MAT en OPS e ING en CEO y MKT, con fallback defaultDate en puntualidad', () => {
    const gamPhp = read('api/gamification.php');
    assert.match(gamPhp, /'CEO'\s*=>\s*\['LEN',\s*'LYE',\s*'ING'\]/);
    assert.match(gamPhp, /'OPS'\s*=>\s*\['FYQ',\s*'LYE',\s*'MAT'\]/);
    assert.match(gamPhp, /'MKT'\s*=>\s*\['LYE',\s*'LEN',\s*'ING'\]/);
    assert.equal(gamPhp.includes("getDeliverableOwnerMapServer()"), true);
});

test('OLA1-06: LYE:c7 (Defensa Oral) y LEN:c1 (Pitch) pertenecen a Fase IV y aparecen en el Boletín PDF de Fase IV', () => {
    const ctx = createMarsketContext();
    const { ui, state } = ctx;
    assert.equal(ui.getCriterionPhase('LYE', 'c7'), 'IV');
    assert.equal(ui.getCriterionPhase('LEN', 'c1'), 'IV');

    state.user = { admin: true, isCoordinator: true, role: 'COORD_FYQ' };
    state.data.companies = {
        co1: {
            id: 'co1',
            name: 'Vega Space',
            classGroup: 'A',
            balance: 1800,
            deliverables: {},
            grades: {
                LYE: { scores: { c7: 9.2 }, final: 1.84 },
                LEN: { scores: { c1: 8.8 }, final: 4.40 }
            }
        }
    };
    const htmlF4 = ui._buildCompanyProgressReportPageHtml('co1', 'IV');
    assert.equal(htmlF4.includes('9.20') || htmlF4.includes('9,20'), true, 'LYE:c7 debe aparecer en el Boletín de Fase IV');
    assert.equal(htmlF4.includes('8.80') || htmlF4.includes('8,80'), true, 'LEN:c1 debe aparecer en el Boletín de Fase IV');
});

test('OLA1-07: Acta General, CSV y Dossier calculan % Evaluado y media parcial sobre criterios realmente evaluados', () => {
    const ctx = createMarsketContext();
    const { ui, state } = ctx;
    const co = {
        id: 'co1',
        name: 'Nova Orbital',
        classGroup: 'A',
        grades: {
            FYQ: { scores: { c1: 10 }, final: 1.0 }
        }
    };
    const stats = ui.computeCompanyActaEvalStats(co);
    assert.equal(stats.pctEval, 2.5);
    assert.equal(stats.pctEvalLabel, '2,5%');
    assert.equal(stats.isComplete, false);
    assert.equal(Number(stats.weightedTotal.toFixed(2)), 0.25);
    assert.equal(Number(stats.partialAvg.toFixed(2)), 10.00);

    // Con 1 criterio por materia (6 materias), NO debe marcarse como 100% completada
    const partialAll6 = {
        grades: {
            FYQ: { scores: { c1: 8 }, final: 0.8 },
            LYE: { scores: { c1: 8 }, final: 0.8 },
            LEN: { scores: { c3: 8 }, final: 0.2 },
            ECO: { scores: { c2: 8 }, final: 2.0 },
            MAT: { scores: { c1: 8 }, final: 2.0 },
            ING: { scores: { c1: 8 }, final: 5.6 }
        }
    };
    const stats6 = ui.computeCompanyActaEvalStats(partialAll6);
    assert.equal(stats6.isComplete, false);
    assert.ok(stats6.pctEval < 25, `Peso evaluado parcial debe ser < 25%, obtenido ${stats6.pctEval}`);
    assert.equal(Number(stats6.partialAvg.toFixed(2)), 8.00);

    // Dossier alumno y Boletín PDF coinciden al céntimo en Media Parcial Global (FYQ:c1=10 y LEN:c3=0 => 8,70 / 10)
    const coMixed = {
        id: 'coMixed',
        name: 'Vega Mixed',
        classGroup: 'A',
        balance: 2000,
        deliverables: {},
        grades: {
            FYQ: { scores: { c1: 10 }, final: 1.0 },
            LEN: { scores: { c3: 0 }, final: 0.0 }
        }
    };
    const statsMixed = ui.computeCompanyActaEvalStats(coMixed);
    assert.equal(statsMixed.pctEvalLabel, '2,9%');
    assert.equal(statsMixed.partialAvg.toFixed(2), '8.70');
    state.data.companies = { co1: co, coMixed };
    const dossierHtml = ui.renderDossierEvalHtml('co1');
    assert.equal(dossierHtml.includes('Peso Evaluado: 2,5%'), true);
    assert.equal(dossierHtml.includes('Media parcial: 10.00 / 10'), true);
    const pdfMixedHtml = ui._buildCompanyProgressReportPageHtml('coMixed', 'I');
    assert.equal(pdfMixedHtml.includes('8,70 / 10'), true, 'Media Parcial Global del Boletín PDF debe coincidir exactamente con el Acta General (8,70 / 10)');
});

test('OLA1-08: Visor Split-Screen limpia ambos flags LEN y confirmTeacherReturnPressRelease notifica correctamente lenAd a MARKETING', async () => {
    const evalSrc = read('js/ui-docente-eval.js');
    const saveRubBlk = extractBlock(evalSrc, 'if (docKey && !isClearedUngraded) {', 1100);
    assert.equal(saveRubBlk.includes('} else if (co.deliverables?.[docKey]'), false, 'No debe usar else if: debe limpiar pressReleases Y deliverables');
    assert.equal(saveRubBlk.includes('clearDocKeys.push(docKey);'), true);

    const ctx = createMarsketContext();
    const { ui, state } = ctx;
    state.user = { admin: true, isCoordinator: false, role: 'LEN' };
    state.data.companies = {
        co1: {
            id: 'co1',
            name: 'Astra',
            classGroup: 'A',
            deliverables: { lenAd: { driveUrl: 'https://docs.google.com/document/d/1Ad/edit', status: 'DELIVERED_TO_TEACHER' } },
            pressReleases: { II: { driveUrl: 'https://docs.google.com/document/d/1Ad/edit', status: 'PENDING_REVIEW', updatedAt: 1000 } }
        }
    };
    let sentAction = null;
    const pushedNotifs = [];
    let overlayRefreshed = false;
    state.executeAction = async (act, payload) => { sentAction = { act, payload }; return { ok: true }; };
    state.saveLocalOnly = () => {};
    state.save = () => { throw new Error('No debe llamar state.save() redundante'); };
    ui.pushNotification = (_cid, role, _msg, _type, target) => { pushedNotifs.push({ role, target }); };
    ui.closeModal = () => {};
    ui.notify = () => {};
    ui.render = () => {};
    ui._rubricGraderState = { cid: 'co1', subject: 'LEN', critId: 'c4' };
    ui.renderRubricGraderOverlay = () => { overlayRefreshed = true; };
    ctx.document.getElementById = (id) => {
        if (id === 'teacher-return-pr-reason') return { value: 'ENLACE_INVALIDO' };
        if (id === 'teacher-return-pr-drive-url') return { value: '' };
        return null;
    };

    const ok = await ui.confirmTeacherReturnPressRelease('co1', 'II');
    assert.equal(ok, true);
    assert.equal(sentAction?.payload?.reasonId, 'ENLACE_INVALIDO');
    assert.equal(overlayRefreshed, true);
    const mktNotif = pushedNotifs.find(n => n.role === 'MARKETING');
    assert.equal(mktNotif?.target?.view, 'role_deliverables');
    assert.equal(mktNotif?.target?.docKey, 'lenAd');
    assert.equal(mktNotif?.target?.phase, 'II');
});

test('OLA1-09: Histórico DOC_10 compatible, Drawer sin falso ENTREGADO, Bitácora 4A visible en Fase III y Notas de Prensa respetan openDate', () => {
    const ctx = createMarsketContext();
    const { ui, state } = ctx;

    // 1. renderHojaTallerHistoryHtml con esquema legado { by, status, at }
    const histHtml = ui.renderHojaTallerHistoryHtml({
        history: [{ id: 'h1', by: 'TECNICO', status: 'EN_TALLER_OPERARIO', driveUrl: 'https://docs.google.com/document/d/1Hoja/edit', at: Date.UTC(2027, 2, 20, 10, 0) }]
    });
    assert.equal(histHtml.includes('TECNICO'), true);
    assert.equal(histHtml.includes('Ver Doc ↗'), true);
    assert.equal(histHtml.includes(' ·  · '), false);

    // 2. sanitizeDriveUrl rechaza comillas simples (vía GOOGLE_DRIVE_REGEX) y además aplica defensa en profundidad con &#39;
    assert.equal(ui.sanitizeDriveUrl("https://docs.google.com/document/d/abc123/edit?usp=sharing&x='1"), '');
    assert.equal(ui.sanitizeDriveUrl("https://docs.google.com/document/d/abc'123/edit"), '');
    assert.equal(read('js/ui-core.js').includes(".replace(/'/g, '&#39;')"), true);

    // 3. Notas de prensa respetan defaultOpenDate incluso con currentPhase manual si no hay openDate explícito
    state.user = { admin: false, coId: 'co1', role: 'CEO' };
    state.data.config = { currentPhase: 'IV', deliverableSchedule: {} };
    state.data.companies = { co1: { id: 'co1', name: 'Vega', classGroup: 'A', deliverables: {} } };
    // lenNews defaultOpenDate es 2027-04-23T00:00 (futuro respecto a 2026-12-25)
    assert.equal(state.isDeliverableLocked('lenNews', state.data.companies.co1), true, 'lenNews debe seguir bloqueada antes de su fecha de inicio aunque currentPhase=IV');
    // Pero si Coordinación fija openDate pasada en deliverableSchedule, se desbloquea al instante
    state.data.config.deliverableSchedule.lenNews = { openDate: '2026-12-01T00:00' };
    assert.equal(state.isDeliverableLocked('lenNews', state.data.companies.co1), false, 'openDate explícito de Coordinación debe desbloquear lenNews');

    // 4. _isValidDriveUrl rechaza /template/preview
    assert.equal(ctx.gamification._isValidDriveUrl('https://docs.google.com/document/d/1Abc/template/preview'), false);
});
