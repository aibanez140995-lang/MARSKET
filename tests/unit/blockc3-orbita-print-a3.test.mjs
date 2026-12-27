import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { createMarsketContext } from '../helpers/marsket-vm.mjs';

test('C3-01 (ui-print-newspaper.js): getPrintWireArticles lee y deduplica _snapiWireBySection sin usar _snapiWireArticles muerto', () => {
    const { ui } = createMarsketContext();
    ui._snapiWireBySection = {
        lanzamientos: { items: [{ url: 'https://a.test/1', title: 'Art 1' }, { url: 'https://a.test/2', title: 'Art 2' }] },
        nasa: { items: [{ url: 'https://a.test/2', title: 'Art 2 dup' }, { url: 'https://a.test/3', title: 'Art 3' }] }
    };
    ui._snapiWireArticles = undefined;
    const list = ui.getPrintWireArticles(false);
    assert.equal(list.length, 3, 'Debe aplanar y deduplicar por url');
    assert.equal(list[0].title, 'Art 1');
    assert.equal(list[2].title, 'Art 3');

    ui._snapiWireBySection = {};
    ui.getSpaceflightWireFallback = () => [{ url: 'https://fb.test/1', title: 'Fallback' }];
    assert.equal(ui.getPrintWireArticles(false).length, 0);
    assert.equal(ui.getPrintWireArticles(true).length, 1);

    const src = fs.readFileSync('js/ui-print-newspaper.js', 'utf8');
    const calls = src.match(/this\.getPrintWireArticles\(/g) || [];
    assert.ok(calls.length >= 5, 'Los 5 puntos de Estudio A3 deben usar getPrintWireArticles');
});

test('C3-02 (ui-orbita.js): submitEditOfficialNews guarda publishedAt numérico, fechas Madrid y refresca DOC_15/Medallas aunque coId no cambie', async () => {
    const { ui, state, document } = createMarsketContext();
    const els = new Map();
    const makeEl = (id, value = '', checked = false) => ({ id, value, checked, focus() {}, dispatchEvent() {} });
    els.set('offnews-edit-title', makeEl('offnews-edit-title', 'Titular Final'));
    els.set('offnews-edit-body', makeEl('offnews-edit-body', 'Cuerpo final de la noticia.'));
    els.set('offnews-edit-status', makeEl('offnews-edit-status', 'PUBLISHED'));
    els.set('offnews-edit-section', makeEl('offnews-edit-section', 'marsket'));
    els.set('offnews-edit-placement', makeEl('offnews-edit-placement', 'archive'));
    els.set('offnews-edit-origin', makeEl('offnews-edit-origin', 'SIMULATION'));
    els.set('offnews-edit-company-id', makeEl('offnews-edit-company-id', 'CO-01'));
    document.getElementById = (id) => els.get(id) || null;

    state.user = { admin: true, role: 'COORD_FYQ', isCoordinator: true };
    state.data.companies = { 'CO-01': { id: 'CO-01', name: 'Alpha' } };
    state.data.config = { orbita: { currentEditionNumber: 2 } };
    const draft = {
        id: 'N1',
        status: 'DRAFT',
        coId: 'CO-01',
        section: 'marsket',
        title: 'Borrador',
        body: 'Texto',
        publishedAt: 1000,
        publishedDate: '01/01/2026',
        publishedIsoDate: '2026-01-01'
    };
    state.data.news = [draft];

    let fetchCalls = 0;
    let pushedNotif = false;
    state.fetchFromCloud = async () => { fetchCalls++; return true; };
    state.resolveFeaturedNews = (arr) => arr;
    ui.pushNotification = () => { pushedNotif = true; };
    ui._persistOrbitaDigital = async () => ({ ok: true });
    ui.closeModal = () => {};
    ui.render = () => {};
    ui.isNewsCoordinator = () => true;

    await ui.submitEditOfficialNews('N1');
    assert.equal(typeof draft.publishedAt, 'number', 'publishedAt debe ser numérico (Date.now()) y no string ISO');
    assert.ok(draft.publishedAt > 1700000000000);
    assert.notEqual(draft.publishedIsoDate, '2026-01-01', 'publishedIsoDate debe actualizarse');
    assert.equal(fetchCalls, 1, 'Debe refrescar cloud aunque coId ya estuviera asignado previamente');
    assert.equal(pushedNotif, true, 'Debe emitir notificación de publicación al pasar DRAFT->PUBLISHED');
});

test('C3-03 (ui-print-newspaper.js): onSelectPrintAdCompany actualiza DOC_12, preview de logo y limpia campId/actId huérfanos', () => {
    const { ui, state, document } = createMarsketContext();
    const makeEl = (id) => {
        const cls = new Set();
        const attrs = new Map();
        return {
            id,
            value: '',
            textContent: '',
            innerHTML: '',
            classList: {
                add: (...xs) => xs.forEach(x => cls.add(x)),
                remove: (...xs) => xs.forEach(x => cls.delete(x)),
                contains: (x) => cls.has(x)
            },
            setAttribute: (k, v) => attrs.set(k, v),
            getAttribute: (k) => attrs.get(k)
        };
    };
    const ids = ['print-ad-slogan', 'print-ad-text', 'print-ad-img-data', 'print-ad-img-url', 'print-ad-img-preview', 'print-ad-doc12-box', 'print-ad-doc12-title', 'print-ad-doc12-link', 'print-ad-camp-id', 'print-ad-act-id'];
    const els = new Map(ids.map(id => [id, makeEl(id)]));
    document.getElementById = (id) => els.get(id) || null;

    state.data.companies = {
        'CO-A': { name: 'Alpha', classGroup: 'A', slogan: 'A arriba', logo: 'https://drive.google.com/file/d/abc123/view' },
        'CO-B': { name: 'Beta', classGroup: 'B', slogan: 'B arriba', logo: '' }
    };
    ui.getPendingPrintAdRequests = () => ([
        { coId: 'CO-A', packageName: 'Pack Híbrido', driveUrl: 'https://docs.google.com/document/d/1xyz/edit', campId: 'C1', actId: 'A1' }
    ]);
    ui.resolvePrintImageUrl = (u) => u;

    // 1. Seleccionar empresa con DOC_12
    ui.onSelectPrintAdCompany('CO-A');
    assert.equal(els.get('print-ad-doc12-box').classList.contains('hidden'), false);
    assert.ok(els.get('print-ad-doc12-title').textContent.includes('Pack Híbrido'));
    assert.ok(els.get('print-ad-doc12-link').getAttribute('href').includes('docs.google.com/document/d/1xyz'));
    assert.equal(els.get('print-ad-doc12-link').classList.contains('hidden'), false);
    assert.equal(els.get('print-ad-camp-id').value, 'C1');
    assert.equal(els.get('print-ad-act-id').value, 'A1');
    assert.equal(els.get('print-ad-img-preview').classList.contains('hidden'), false);
    assert.ok(els.get('print-ad-img-preview').innerHTML.includes('<img '));

    // 2. Cambiar a empresa SIN DOC_12 -> debe limpiar IDs huérfanos
    ui.onSelectPrintAdCompany('CO-B');
    assert.equal(els.get('print-ad-doc12-box').classList.contains('hidden'), true);
    assert.equal(els.get('print-ad-camp-id').value, '', 'campId huérfano debe limpiarse');
    assert.equal(els.get('print-ad-act-id').value, '', 'actId huérfano debe limpiarse');
    assert.equal(els.get('print-ad-doc12-link').classList.contains('hidden'), true);

    // 3. Vaciar selector
    els.get('print-ad-camp-id').value = 'OLD';
    ui.onSelectPrintAdCompany('');
    assert.equal(els.get('print-ad-camp-id').value, '');
});

test('C3-04..C3-15: CSS móvil/tablet, Órbita (origen, Hemeroteca, permisos LEN, higiene) y Estudio A3', () => {
    const html = fs.readFileSync('index.html', 'utf8');
    assert.match(html, /button:not\(\.orbita-cal-day\):not\(\.company-card-medal-btn\):not\(\.print-a4-mini-btn\)/);
    assert.match(html, /button:not\(\.hidden\):not\(\.justify-start\):not\(\.items-start\):not\(\.print-a4-mini-btn\)/);
    assert.match(html, /\[role="button"\]:not\(\.hidden\):not\(\.justify-start\):not\(\.items-start\)/);
    assert.match(html, /\[role="tab"\]:not\(\.hidden\)/);

    const orbita = fs.readFileSync('js/ui-orbita.js', 'utf8');
    assert.match(orbita, /const idJs = this\.escapeJsArg\(textareaId\);/, 'C3-15 escapeJsArg en toolbar');
    assert.match(orbita, /\^data:image\\\/\(png\|jpe\?g\|webp\|gif\);base64,/i, 'C3-15 regex data:image estricto');
    assert.match(orbita, /\$\{isCoordOnly \? `\s*<details class="bg-slate-900\/90/, 'C3-11 SNAPI solo para Coordinación');
    assert.match(orbita, /const canEditDraft = typeof this\.canEditOrbitaDraft === 'function' \? this\.canEditOrbitaDraft\(art\) : isCoord;/, 'C3-11 canEditOrbitaDraft en lector');
    assert.match(orbita, /const oEl = document\.getElementById\('offnews-origin'\);\s*if \(oEl\) oEl\.value = 'SIMULATION';/, 'C3-05 Borrador semanal SIMULATION');
    assert.match(orbita, /const myClassGroup = rawMyClassGroup === 'TEST' \? '' : rawMyClassGroup;/, 'C3-08 sin filtro vacío Mi clase (TEST)');
    assert.doesNotMatch(orbita, /sticky top-\[52px\] sm:static z-10/, 'C3-09 sin solape buscador sticky');
    assert.match(orbita, /if \(selectedEd === 'ALL' \|\| artEd === Number\(selectedEd\)\)/, 'C3-06 Hemeroteca filtrada por edición');
    const jsMatches = orbita.match(/justify-start text-left/g) || [];
    assert.ok(jsMatches.length >= 6, 'C3-04 los titulares de Órbita llevan justify-start');

    const printA3 = fs.readFileSync('js/ui-print-newspaper.js', 'utf8');
    assert.match(printA3, /else if \(pSliceIdx === totalPages - 2 && \(p\.pageMode \|\| ''\) === 'league_table'\) \{\s*summaryTitle = 'Clasificación General · Liga IGE';/, 'C3-07 sumario portada league_table');
    assert.match(printA3, /page\.label = 'Contraportada \/ Clasificación Liga IGE';/, 'C3-07 label contraportada');
    assert.match(printA3, /else if \(finalImgUrl && existingLoc\.slot\.imageUrl === finalImgUrl\) \{\s*existingLoc\.slot\.imageUrl = '';/, 'C3-13 sin foto duplicada al desmarcar continuación');
    assert.doesNotMatch(printA3, /shadow-\[0_0_15px_rgba\(0,255,102,0\.35\)\]/, 'C3-12 sin sombra arbitraria no compilada');
    assert.match(printA3, /class="flex flex-nowrap overflow-x-auto sm:flex-wrap sm:overflow-visible items-center gap-1 min-w-0 flex-1"/, 'C3-10 barra P1..PN compacta en 360px');
    assert.match(printA3, /class="print-a4-mini-btn /, 'C3-10 mini-botones A4 protegidos de 44px en tablet');
});
