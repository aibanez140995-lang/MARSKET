import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { createMarsketContext } from '../helpers/marsket-vm.mjs';

test('LEN-PUB-01: PRESS_RELEASE_PHASES asigna DOC_15 solo a Fase I y nombra las 4 piezas reales', () => {
    const { PRESS_RELEASE_PHASES, ui } = createMarsketContext();
    const byPhase = Object.fromEntries(PRESS_RELEASE_PHASES.map(p => [p.phase, p]));

    assert.equal(byPhase.I.deliverableKey, 'lenPressRelease');
    assert.equal(byPhase.I.shortName, 'Nota de prensa');
    assert.equal(byPhase.I.docKey, 'DOC_15_NOTA_PRENSA');

    assert.equal(byPhase.II.deliverableKey, 'lenAd');
    assert.equal(byPhase.II.shortName, 'Anuncio publicitario');
    assert.equal(byPhase.II.docKey, null);

    assert.equal(byPhase.III.deliverableKey, 'lenReportage');
    assert.equal(byPhase.III.shortName, 'Reportaje');
    assert.equal(byPhase.III.docKey, null);

    assert.equal(byPhase.IV.deliverableKey, 'lenNews');
    assert.equal(byPhase.IV.shortName, 'Noticia');
    assert.equal(byPhase.IV.docKey, null);

    assert.equal(ui.getLenPublicationMeta('I').shortName, 'Nota de prensa');
    assert.equal(ui.getLenPublicationMeta('II').shortName, 'Anuncio publicitario');
    assert.equal(ui.getLenPublicationMeta('III').shortName, 'Reportaje');
    assert.equal(ui.getLenPublicationMeta('IV').shortName, 'Noticia');
    assert.equal(ui.getLenPublicationMeta('III').definite, 'el Reportaje');
    assert.equal(ui.getLenPublicationMeta('IV').definite, 'la Noticia');
});

test('LEN-PUB-02: modalPublishPressRelease muestra Reportaje/Noticia sin plantilla de Nota de prensa salvo guideDocUrl configurada', () => {
    const ctx = createMarsketContext();
    const { state, ui } = ctx;

    let lastTitle = '';
    let lastHtml = '';
    ui.showModal = (title, html) => {
        lastTitle = String(title || '');
        lastHtml = String(html || '');
    };
    ui.isPressReleaseUnlocked = () => true;

    state.user = { admin: false, coId: 'co_len', role: 'CEO' };
    state.data.config = { currentPhase: 'III', deliverableSchedule: {} };
    state.data.companies = {
        co_len: {
            id: 'co_len',
            name: 'AstraLen',
            classGroup: 'A',
            deliverables: {},
            pressReleases: {}
        }
    };

    // Fase III sin plantilla configurada
    ui.modalPublishPressRelease('III');
    assert.equal(lastTitle, 'Enviar Reportaje (Fase III)');
    assert.ok(!lastHtml.includes('Plantilla de Nota de prensa'), 'Reportaje no debe mostrar plantilla de Nota de prensa');
    assert.ok(lastHtml.includes('Coordinación subirá la plantilla oficial'), 'Reportaje sin plantilla debe mostrar aviso limpio');

    // Fase IV con plantilla configurada por Coordinación
    state.data.config.deliverableSchedule.lenNews = {
        guideDocUrl: 'https://docs.google.com/document/d/1NewsTemplateMock/edit'
    };
    ui.modalPublishPressRelease('IV');
    assert.equal(lastTitle, 'Enviar Noticia (Fase IV)');
    assert.ok(lastHtml.includes('Plantilla de Noticia'), 'Noticia con guideDocUrl debe mostrar su plantilla');
    assert.ok(lastHtml.includes('1NewsTemplateMock'));
    assert.ok(!lastHtml.includes('Plantilla de Nota de prensa'));

    // Fase I sí usa DOC_15_NOTA_PRENSA
    ui.modalPublishPressRelease('I');
    assert.equal(lastTitle, 'Enviar Nota de prensa (Fase I)');
    assert.ok(lastHtml.includes('Plantilla de Nota de prensa'));
});

test('LEN-PUB-03: syncCompanyLenDeliverables (JS) y syncCompanyLenDeliverablesServer (PHP) usan títulos reales por fase', () => {
    const { state } = createMarsketContext();
    const co = {
        id: 'co_sync',
        name: 'SyncCo',
        deliverables: {
            lenPressRelease: { status: 'DELIVERED_TO_TEACHER', driveUrl: 'https://docs.google.com/document/d/1p1', updatedAt: '2026-12-10T10:00:00Z' },
            lenAd: { status: 'DELIVERED_TO_TEACHER', driveUrl: 'https://docs.google.com/document/d/1p2', updatedAt: '2027-01-10T10:00:00Z' },
            lenReportage: { status: 'DELIVERED_TO_TEACHER', driveUrl: 'https://docs.google.com/document/d/1p3', updatedAt: '2027-03-10T10:00:00Z' },
            lenNews: { status: 'DELIVERED_TO_TEACHER', driveUrl: 'https://docs.google.com/document/d/1p4', updatedAt: '2027-04-25T10:00:00Z' }
        },
        pressReleases: {}
    };

    state.syncCompanyLenDeliverables(co, 'co_sync');
    assert.equal(co.pressReleases.I.title, 'Nota de prensa (Fase I) — SyncCo');
    assert.equal(co.pressReleases.II.title, 'Anuncio publicitario (Fase II) — SyncCo');
    assert.equal(co.pressReleases.III.title, 'Reportaje (Fase III) — SyncCo');
    assert.equal(co.pressReleases.IV.title, 'Noticia (Fase IV) — SyncCo');

    const phpSrc = fs.readFileSync('api/index.php', 'utf8');
    assert.ok(phpSrc.includes("'I' => 'Nota de prensa (Fase I)'"));
    assert.ok(phpSrc.includes("'II' => 'Anuncio publicitario (Fase II)'"));
    assert.ok(phpSrc.includes("'III' => 'Reportaje (Fase III)'"));
    assert.ok(phpSrc.includes("'IV' => 'Noticia (Fase IV)'"));
});

test('LEN-PUB-04: Panel docente y modal de devolución muestran el nombre real incluso con títulos legados', () => {
    const ctx = createMarsketContext();
    const { state, ui } = ctx;

    let modalTitle = '';
    let modalHtml = '';
    let modalActions = '';
    ui.showModal = (t, h, a) => { modalTitle = t; modalHtml = h; modalActions = a; };

    state.user = { admin: true, role: 'LEN', isCoordinator: false };
    state.data.companies = {
        co_t: {
            id: 'co_t',
            name: 'TestLen',
            classGroup: 'A',
            deliverables: {},
            pressReleases: {
                III: {
                    phase: 'III',
                    status: 'PENDING_REVIEW',
                    title: 'Nota de Prensa Oficial Fase III — TestLen',
                    driveUrl: 'https://docs.google.com/document/d/1legacyRep',
                    publishedDate: '10/03/2027'
                }
            }
        }
    };

    const badgeHtml = ui.renderPressReleasesBadge(state.data.companies.co_t, 'co_t');
    assert.ok(badgeHtml.includes('2. Publicaciones de Lengua (1/4)'));
    assert.ok(badgeHtml.includes('Reportaje'));
    assert.ok(!badgeHtml.includes('Nota de Prensa Oficial Fase III'), 'No debe arrastrar título legado en la UI');

    ui.modalTeacherReturnPressRelease('co_t', 'III');
    assert.equal(modalTitle, 'Devolver Reportaje');
    assert.ok(modalHtml.includes('Reportaje · Fase III'));
    assert.ok(modalActions.includes('Devolver Reportaje'));
});
