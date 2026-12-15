import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';

function loadScripts(files, extraGlobals = {}) {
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
            querySelectorAll: () => [],
            createElement: () => ({
                className: '',
                innerHTML: '',
                appendChild: () => {},
                querySelector: () => null,
                setAttribute: () => {},
                removeAttribute: () => {}
            })
        },
        ...extraGlobals
    };
    vm.createContext(context);
    const wrapped = files.map(f => fs.readFileSync(f, 'utf8')).join('\n;\n')
        + '\n;globalThis.__exports = { ui: typeof ui !== "undefined" ? ui : null, gamification: typeof gamification !== "undefined" ? gamification : null, APP_VERSION: typeof APP_VERSION !== "undefined" ? APP_VERSION : null };';
    vm.runInContext(wrapped, context);
    return context.__exports;
}

test('Tanda 12 — Bug #1, #2, #3 y #4 en UI Docente y Dossier', () => {
    const docenteCore = fs.readFileSync('js/ui-docente-core.js', 'utf8');
    const docenteEval = fs.readFileSync('js/ui-docente-eval.js', 'utf8');
    const docenteMgmt = fs.readFileSync('js/ui-docente-management.js', 'utf8');
    const empresaCore = fs.readFileSync('js/ui-empresa-core.js', 'utf8');

    // Bug #1: renderClassRadarBar no usa sm:flex-1 ni truncate sobre TODAS/PRUEBAS
    const radarStart = docenteCore.indexOf('renderClassRadarBar(stats)');
    const radarSlice = docenteCore.slice(radarStart, radarStart + 3800);
    assert.equal(radarSlice.includes('sm:flex-1'), false, 'renderClassRadarBar no debe comprimir botones con sm:flex-1');
    assert.equal(radarSlice.includes('<span class="truncate">${c.label}</span>'), false, 'TODAS/PRUEBAS no debe truncarse');

    // Bug #3: viewAdmin monta wrapper antes de switch (para viewDossier) y renderDossierContent acepta containerOverride
    const appendIdx = docenteCore.indexOf('el.appendChild(wrapper);');
    const switchIdx = docenteCore.indexOf('switch(currentTab)', docenteCore.indexOf('viewAdmin(el)'));
    assert.ok(appendIdx > 0 && switchIdx > appendIdx, 'viewAdmin debe insertar wrapper en el DOM antes del switch');
    assert.match(empresaCore, /renderDossierContent\(tab,\s*coId,\s*containerOverride\s*=\s*null\)/);
    assert.match(empresaCore, /const container = containerOverride \|\| document\.getElementById\('dossier-content'\)/);

    // Mejora #4: Fases y Plazos agrupa pestañas a la izquierda y accesos a la derecha
    assert.match(docenteMgmt, /justify-between gap-2 mb-5 border-b border-mars-border pb-3/);

    // Mejora #2: Selector de entregables ordenado por fase (I -> II -> III -> IV) y en grid
    assert.match(docenteEval, /const phaseOrder = \{ I: 1, II: 2, III: 3, IV: 4, V: 5 \};/);
    assert.match(docenteEval, /grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-1\.5/);
});

test('Tanda 12 — Acceso rápido Clasificación (Opción B: pestaña Liga), Órbita Digital y Contraportada A3 (16+16)', () => {
    const indexHtml = fs.readFileSync('index.html', 'utf8');
    const authSrc = fs.readFileSync('js/auth.js', 'utf8');
    const uiCoreSrc = fs.readFileSync('js/ui-core.js', 'utf8');
    const orbitaSrc = fs.readFileSync('js/ui-orbita.js', 'utf8');

    assert.equal(indexHtml.includes('id="hud-btn-league"'), false, 'La cabecera superior no debe tener #hud-btn-league');
    assert.match(authSrc, /id="nav-tab-league"/);
    assert.match(uiCoreSrc, /openStudentLeagueView\(\)/);
    assert.match(uiCoreSrc, /isLeagueTabActive/);
    const empresaCoreSrc = fs.readFileSync('js/ui-empresa-core.js', 'utf8');
    assert.match(empresaCoreSrc, /activeSubTab === 'league'\s*\?\s*`<div class="space-y-4">\$\{leagueTabHtml\}<\/div>`/);
    assert.equal(empresaCoreSrc.includes("setContractsSubTab('league')"), false, 'No debe haber 3.a subpestaña Liga dentro de Mi Startup');

    // En Portada de Órbita., el bloque de Clasificación va debajo de Las 10 más leídas
    const topReadsIdx = orbitaSrc.indexOf('id="orbita-top-reads-list"');
    const leagueCallIdx = orbitaSrc.indexOf('this.renderOrbitaPortadaLeagueBlock(lang)');
    assert.ok(topReadsIdx > 0 && leagueCallIdx > topReadsIdx, 'Clasificación debe ir debajo de Las 10 más leídas');

    const companies = {};
    for (let i = 1; i <= 32; i++) {
        const cid = `CO_${String(i).padStart(2, '0')}`;
        companies[cid] = {
            id: cid,
            name: `Startup ${String(i).padStart(2, '0')}`,
            classGroup: ['A', 'B', 'C', 'D', 'E', 'F'][i % 6],
            cardMetrics: { igePublic: 40 + i, tierPublic: 2, bestE: 10 + i, maxHeightMm: 5000 + i * 100 }
        };
    }
    companies.TEST_01 = {
        id: 'TEST_01',
        name: 'Sandbox Test',
        classGroup: 'TEST',
        isTestCompany: true,
        cardMetrics: { igePublic: 99.9, tierPublic: 4 }
    };

    const stateObj = {
        user: { coId: 'CO_01', role: 'CEO', admin: false, isVip: false },
        data: {
            companies,
            config: { featureFlags: { league: 'all', cards: 'all', medals: 'all', brent: 'all' } }
        }
    };

    const { ui } = loadScripts(
        ['js/config.js', 'js/gamification.js', 'js/ui-core.js', 'js/ui-orbita.js', 'js/ui-print-newspaper.js'],
        { state: stateObj, auth: {} }
    );

    // 1. Órbita Digital: muestra Top 10 y botón para ver las 32 (excluyendo TEST_01)
    const orbitaHtml = ui.renderOrbitaPortadaLeagueBlock('ES');
    assert.match(orbitaHtml, /Clasificación · Liga IGE/);
    assert.match(orbitaHtml, /Promoción completa \(32 startups\)/);
    assert.match(orbitaHtml, /Ver las 32 startups/);
    assert.equal(orbitaHtml.includes('Sandbox Test'), false, 'No debe incluir empresas TEST en la clasificación pública');

    // Si league está off para alumnos, se oculta
    stateObj.data.config.featureFlags.league = 'off';
    assert.equal(ui.renderOrbitaPortadaLeagueBlock('ES'), '');

    // VIP solo ve league cuando featureFlags.league === 'all'
    stateObj.user = { role: 'VIP_READER', isVip: true, admin: false };
    stateObj.data.vipStartups = [
        { id: 'CO_01', name: 'VIP Startup', classGroup: 'A', cardMetrics: { igePublic: 88.5 } }
    ];
    stateObj.data.config.featureFlags.league = 'test_only';
    assert.equal(ui.renderOrbitaPortadaLeagueBlock('ES'), '');
    stateObj.data.config.featureFlags.league = 'all';
    const vipHtml = ui.renderOrbitaPortadaLeagueBlock('ES');
    assert.match(vipHtml, /VIP Startup/);
    assert.match(vipHtml, /88\.5/);

    // 2. Contraportada A3: 2 columnas (16+16) y 1 columna
    stateObj.user = { role: 'COORD_A', admin: true, isCoordinator: true };
    const ed = {
        id: 'ed-1',
        editionNumber: 1,
        pages: new Array(8).fill(null).map((_, idx) => ({
            pageNumber: idx + 1,
            label: `Pág ${idx + 1}`,
            sectionTitle: 'SECCIÓN',
            pageMode: idx === 7 ? 'league_table' : 'news',
            leagueConfig: idx === 7 ? { columns: 2, classFilter: 'ALL' } : undefined,
            slots: []
        }))
    };

    const page2ColHtml = ui.renderPrintStudioPageHtml(ed, ed.pages[7], 7, true);
    assert.match(page2ColHtml, /2 Col \(16\+16\)/);
    assert.match(page2ColHtml, /Startup 32/);
    assert.match(page2ColHtml, /Startup 01/);
    assert.equal(page2ColHtml.includes('Sandbox Test'), false);

    ed.pages[7].leagueConfig.columns = 1;
    const page1ColHtml = ui.renderPrintStudioPageHtml(ed, ed.pages[7], 7, true);
    assert.match(page1ColHtml, /1 Columna/);
    assert.match(page1ColHtml, /Nivel/);
});
