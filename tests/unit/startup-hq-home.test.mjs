import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';

function buildUiHarness({ role = 'TECNICO', auxRoleDept = '', flags = {} } = {}) {
    const modals = [];
    const elements = {};
    const makeEl = (id = '') => ({
        id,
        innerHTML: '',
        innerText: '',
        textContent: '',
        className: '',
        style: {},
        dataset: {},
        children: [],
        classList: {
            _set: new Set(),
            add(...xs) { xs.forEach(x => this._set.add(x)); },
            remove(...xs) { xs.forEach(x => this._set.delete(x)); },
            toggle(x, force) {
                if (force === undefined) {
                    if (this._set.has(x)) this._set.delete(x);
                    else this._set.add(x);
                } else if (force) this._set.add(x);
                else this._set.delete(x);
            },
            contains(x) { return this._set.has(x); }
        },
        setAttribute() {},
        removeAttribute() {},
        querySelector: () => null,
        querySelectorAll: () => [],
        appendChild(child) {
            this.children.push(child);
            this.innerHTML += (child.innerHTML || '');
        }
    });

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
            getElementById: (id) => elements[id] || null,
            querySelector: () => null,
            querySelectorAll: () => [],
            createElement: () => makeEl(),
            addEventListener: () => {}
        },
        auth: { logout: () => {} }
    };
    vm.createContext(context);
    for (const f of ['js/config.js', 'js/state.js', 'js/gamification.js', 'js/ui-core.js', 'js/ui-empresa-core.js', 'js/ui-empresa-gov-brand.js']) {
        vm.runInContext(fs.readFileSync(f, 'utf8'), context, { filename: f });
    }
    const exported = vm.runInContext('({ ui, state, gamification })', context);
    context.ui = exported.ui;
    context.state = exported.state;
    context.gamification = exported.gamification;

    const co = {
        id: 'CO_A1',
        name: 'ASTRA-4 <script>',
        classGroup: 'A',
        balance: 1250,
        slogan: 'Más allá del polvo rojo',
        logo: '',
        auxRoleDept,
        cart: [],
        orders: [],
        inventory: [],
        flightTests: [],
        marketingCampaigns: [],
        aiPrompts: [],
        deliverables: {},
        inactivityReports: [{ id: 'REP_SECRET_1', reason: 'CONFIDENCIAL_DOC_2' }],
        cardMetrics: { ige: 64, igePublic: 65, tier: 2, tierPublic: 2, medalsCount: 3, activeMedalsTotal: 12 }
    };

    context.state.data = {
        config: {
            currentPhase: 'I',
            featureFlags: {
                league: flags.league === false ? 'off' : 'all',
                cards: flags.cards === false ? 'off' : 'all',
                medals: flags.medals === false ? 'off' : 'all'
            }
        },
        companies: { CO_A1: co }
    };
    context.state.user = { admin: false, isVip: false, role, coId: 'CO_A1' };
    context.ui.showModal = (title, body, actions) => modals.push({ title, body, actions });
    context.ui.notify = () => {};

    return { context, modals, co, makeEl };
}

test('viewStudentHome renderiza los 6 roles con herramientas reales, min-h-[44px] y escape XSS', () => {
    const expectedByRole = [
        { role: 'CEO', must: ['Bandeja de Visados', 'Permiso de Vuelo'] },
        { role: 'TECNICO', must: ['1. Tienda (Catálogo · 2.ª mano · I+D)', '2. Taller y Hoja', '3. Banco de Vuelos'] },
        { role: 'FINANZAS', must: ['Bandeja de Aprobación', 'Movimientos (€v)', 'Presupuestos Economía'] },
        { role: 'MARKETING', must: ['Identidad (Logo y Eslogan)', 'Campañas y Anuncios'] },
        { role: 'OPERACIONES_IA', must: ['Taller y Recepción', 'Bitácora IA'] },
        { role: 'AUXILIAR', auxRoleDept: 'TECNICO', must: ['Apoyando a TECNICO', 'Mi Voto en Asamblea', '1. Tienda (Catálogo · 2.ª mano · I+D)'] },
        { role: 'AUXILIAR', auxRoleDept: '', must: ['Panel Auxiliar', 'Asamblea y Voto', 'Órbita.'] }
    ];

    for (const cfg of expectedByRole) {
        const { context, makeEl } = buildUiHarness({ role: cfg.role, auxRoleDept: cfg.auxRoleDept || '' });
        const vp = makeEl('viewport');
        context.ui.viewStudentHome(vp);
        for (const label of cfg.must) {
            assert.ok(vp.innerHTML.includes(label), `Falta "${label}" para rol ${cfg.role}`);
        }
        assert.ok(!vp.innerHTML.includes('ASTRA-4 <script>'), 'XSS sin escapar en nombre de startup');
        assert.ok(vp.innerHTML.includes('min-h-[44px]'), 'Botones deben cumplir min-h-[44px]');
    }
});

test('viewStudentHome respeta flags league, cards y medals (incluido Próximamente)', () => {
    const h1 = buildUiHarness({ role: 'CEO', flags: { league: true, cards: true, medals: false } });
    const vp1 = h1.makeEl('vp1');
    h1.context.ui.viewStudentHome(vp1);
    assert.ok(vp1.innerHTML.includes('Próx.'), 'Con cards=on y medals=off debe mostrar Próx.');
    assert.ok(vp1.innerHTML.includes('#1 Clase A'), 'Con league=on debe mostrar puesto en Liga');
    assert.ok(vp1.innerHTML.includes('Ver Carta y Medallas'));

    const h2 = buildUiHarness({ role: 'CEO', flags: { league: false, cards: false, medals: false } });
    const vp2 = h2.makeEl('vp2');
    h2.context.ui.viewStudentHome(vp2);
    assert.ok(!vp2.innerHTML.includes('Ver Carta y Medallas'), 'Con cards/medals OFF no debe mostrar botón de Carta');
    assert.ok(vp2.innerHTML.includes('1250 €v'), 'Con cards=off debe mostrar Saldo €v');
});

test('openTeamPulseReadOnlyModal nunca expone inactivityReports (DOC_2)', () => {
    const { context, modals } = buildUiHarness({ role: 'TECNICO' });
    context.ui.openDrawer = (title, body) => { modals.push({ title, body }); };
    context.ui.openTeamPulseReadOnlyModal('CO_A1');
    assert.equal(modals.length, 1);
    assert.ok(!modals[0].body.includes('CONFIDENCIAL_DOC_2'));
    assert.ok(!modals[0].body.includes('REP_SECRET_1'));
});

test('showGuide para alumno muestra Chuleta en font-sans con PDF A4 y otros puestos plegados', () => {
    const { context, modals } = buildUiHarness({ role: 'TECNICO' });
    context.ui.showGuide();
    assert.equal(modals.length, 1);
    assert.ok(modals[0].title.includes('Chuleta'));
    assert.ok(modals[0].body.includes('font-sans'));
    assert.ok(modals[0].body.includes('Descargar Chuleta en PDF A4'));
    assert.ok(modals[0].body.includes('<details'));
});

test('Marketing elimina #company-logo-drive, ofrece botones SLOGAN/LOGO y sincroniza entregable de Marca', () => {
    const { context, makeEl, modals } = buildUiHarness({ role: 'MARKETING' });
    const vp = makeEl('vp');
    context.ui.viewBrand(vp);
    assert.ok(!vp.innerHTML.includes('id="company-logo-drive"'), 'No debe existir hueco para enlace de logo');
    assert.ok(vp.innerHTML.includes('data-change-type="AMBOS"'));
    assert.ok(vp.innerHTML.includes('data-change-type="SLOGAN"'));
    assert.ok(vp.innerHTML.includes('data-change-type="LOGO"'));
    assert.ok(vp.innerHTML.includes('Eslogan y Logo'));
    assert.ok(vp.innerHTML.includes('Solo Eslogan'));
    assert.ok(vp.innerHTML.includes('Solo Logo'));

    context.ui.modalSubmitRoleDeliverable('brandIdentity_dec');
    assert.equal(modals.length, 1);
    assert.ok(modals[0].body.includes('Logo y Eslogan incluidos'));

    const phpSrc = fs.readFileSync('api/index.php', 'utf8');
    assert.match(phpSrc, /function syncBrandApprovalFromDeliverableServer/);
    assert.match(phpSrc, /syncBrandApprovalFromDeliverableServer\(\$co,\s*\(string\)\$cid,\s*\$rawKey/);
    assert.match(phpSrc, /\$rawChangeType\s*=\s*strtoupper\(trim\(\(string\)\(\$inner\['changeType'\]/);
});

test('Archivos modificados están en UTF-8 sin BOM', () => {
    const files = [
        'index.html',
        'sw.js',
        '.htaccess',
        'api/index.php',
        'js/config.js',
        'js/auth.js',
        'js/ui-core.js',
        'js/ui-empresa-core.js',
        'js/ui-empresa-gov-brand.js',
        'tests/unit/startup-hq-home.test.mjs'
    ];
    for (const f of files) {
        const buf = fs.readFileSync(f);
        const hasBom = buf[0] === 0xEF && buf[1] === 0xBB && buf[2] === 0xBF;
        assert.equal(hasBom, false, `UTF-8 BOM detectado en ${f}`);
    }
});
