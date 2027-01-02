import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { createMarsketContext } from '../helpers/marsket-vm.mjs';

test('C2-01 (ui-docente-eval.js + ui-docente-management.js): Visor Split-Screen sincroniza directScore e initialSnapshot con sanciones', async () => {
    const { ui, state, document } = createMarsketContext();

    // 1. _syncRubricGraderDirectScoreFromState actualiza directScore y snapshot sin borrar feedback pendiente
    state.data.companies = {
        'CO-01': {
            name: 'Alpha',
            grades: { FYQ: { scores: { c1: 7 } } }
        }
    };
    ui.getStructuredRubric = () => null;
    ui._rubricGraderState = {
        cid: 'CO-01',
        subject: 'FYQ',
        critId: 'c1',
        directScore: '8',
        feedback: 'Pendiente de guardar',
        draftItems: {},
        initialSnapshot: JSON.stringify({ items: {}, directScore: '8', feedback: 'Original' })
    };
    ui._syncRubricGraderDirectScoreFromState('CO-01', 'FYQ', 'c1');
    assert.equal(ui._rubricGraderState.directScore, '7', 'directScore debe refrescarse a 7 tras sanción');
    assert.equal(ui._rubricGraderState.feedback, 'Pendiente de guardar', 'feedback no guardado debe preservarse');
    const snapAfter = JSON.parse(ui._rubricGraderState.initialSnapshot);
    assert.equal(snapAfter.directScore, '7', 'initialSnapshot.directScore debe coincidir con 7');
    assert.equal(snapAfter.feedback, 'Original', 'initialSnapshot.feedback debe preservarse');

    // 2. Si hay rúbrica estructurada, _syncRubricGraderDirectScoreFromState no toca directScore
    ui.getStructuredRubric = () => ({ version: 1, items: [] });
    ui._rubricGraderState.directScore = '9';
    ui._syncRubricGraderDirectScoreFromState('CO-01', 'FYQ', 'c1');
    assert.equal(ui._rubricGraderState.directScore, '9');

    // 3. saveRubricGraderScore sincroniza st.directScore con srvScore antes de guardar initialSnapshot
    const evalSrc = fs.readFileSync('js/ui-docente-eval.js', 'utf8');
    assert.match(evalSrc, /const srvScore = state\.data\?\.companies\?\.\[st\.cid\]\?\.grades\?\.\[st\.subject\]\?\.scores\?\.\[st\.critId\];[\s\S]*?if \(!rubric\) \{\s*st\.directScore = isClearedUngraded \? '' : String\(effectiveCritScore\);\s*\}[\s\S]*?st\.initialSnapshot = JSON\.stringify/);

    // 4. submitAEEFine y executeRevokeSanction invocan _syncRubricGraderDirectScoreFromState
    const mgmtSrc = fs.readFileSync('js/ui-docente-management.js', 'utf8');
    const syncCalls = mgmtSrc.match(/this\._syncRubricGraderDirectScoreFromState\(/g) || [];
    assert.equal(syncCalls.length, 2, 'submitAEEFine y executeRevokeSanction deben invocar _syncRubricGraderDirectScoreFromState');
});

test('C2-02 (ui-docente-management.js): LIST_GUESTS fallido corta el bucle infinito y muestra botón Reintentar', async () => {
    const { ui, state } = createMarsketContext();
    ui.checkCoordinatorAccess = () => true;
    ui.current = 'admin';
    ui.adminTab = 'gamif_stock';
    ui._stockGuestsList = null;
    ui._stockGuestsLoading = false;
    ui._stockGuestsError = null;
    let calls = 0;
    state.adminStockMarketAction = async () => {
        calls++;
        return { ok: false, error: 'HTTP 500' };
    };
    ui.render = () => {};

    await ui.loadStockGuestsAdmin();
    assert.equal(calls, 1);
    assert.equal(ui._stockGuestsError, 'HTTP 500');
    assert.equal(ui._stockGuestsLoading, false);

    // Al volver a renderizar la sección, NO debe relanzar LIST_GUESTS automáticamente
    const html = ui.renderStockGuestsAdminSection();
    assert.equal(calls, 1, 'renderStockGuestsAdminSection no debe relanzar LIST_GUESTS cuando hay error');
    assert.ok(html.includes('id="stock-guests-error-box"'), 'Debe mostrar bloque de error');
    assert.ok(html.includes('HTTP 500'), 'Debe mostrar el detalle del error');
    assert.ok(html.includes('ui.loadStockGuestsAdmin(true)'), 'Debe ofrecer botón manual Reintentar');
});

test('C2-03, C2-04, C2-05, C2-06, C2-07 y C2-08: Drive seguro, badge móvil, 360px y Editor de Rúbricas', () => {
    const { ui } = createMarsketContext();

    // C2-03: renderPressReleasesBadge bloquea javascript: y URLs no-Drive
    const prHtml = ui.renderPressReleasesBadge({
        pressReleases: {
            I: { driveUrl: 'javascript:alert(1)', status: 'PENDING_REVIEW', publishedDate: '2026-12-27' }
        }
    }, 'CO-01');
    assert.ok(!prHtml.includes('javascript:alert(1)'), 'No debe renderizar href javascript:');
    assert.ok(prHtml.includes('Enlace Drive no válido'), 'Debe mostrar aviso limpio ante URL inválida');

    // C2-04: totalDrawerBadge no duplica pendingAuxAll ni pendingCustomCount
    const docCore = fs.readFileSync('js/ui-docente-core.js', 'utf8');
    assert.match(docCore, /const totalDrawerBadge = customsPendingCount \+ activeSuggsCount \+ pendingHrAll \+ duelsPendingCount;/);

    // C2-05: renderPressReleaseReceptionPanel no emite <a href=""> vacío si sanitizeDriveUrl devuelve ''
    assert.match(docCore, /\$\{safeHref \? `<a href="\$\{safeHref\}"[\s\S]*?` : `<span[^>]*>[\s\S]*?Enlace Drive no válido[\s\S]*?<\/span>`\}/);

    // C2-06, C2-07, C2-08 en ui-docente-eval.js
    const docEval = fs.readFileSync('js/ui-docente-eval.js', 'utf8');
    assert.match(docEval, /max-w-\[135px\] sm:max-w-\[240px\] truncate/, 'C2-06 columna sticky móvil');
    assert.match(docEval, /class="min-h-\[44px\] inline-flex items-center px-2 py-1 rounded border text-\[11px\] font-mono font-bold/, 'C2-06 Doc ↗ min-h-[44px]');
    assert.match(docEval, /class="w-full text-left border-separate border-spacing-0"[\s\S]*?sticky top-0 left-0 z-30 bg-slate-950 border-r border-b border-mars-border\/60">Startup<\/th>/, 'C2-07 Coevaluación sticky');
    assert.match(docEval, /id="eval-company-panel" class="scroll-mt-28 terminal-border bg-mars-card p-5"/, 'C2-08 sin animate-in fade-in');
    assert.doesNotMatch(docEval, /class="min-h-\[38px\] bg-black border/, 'C2-08 inputs de Editor de Rúbricas con min-h-[44px] lg:min-h-[38px]');
});
