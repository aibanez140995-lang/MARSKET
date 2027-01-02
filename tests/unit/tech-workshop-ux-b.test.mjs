import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import path from 'node:path';

const ROOT = path.resolve(import.meta.dirname, '..', '..');

function loadTechMarketContext() {
    const domEls = new Map();
    const makeEl = (id = '') => {
        const el = {
            id,
            innerHTML: '',
            innerText: '',
            textContent: '',
            value: '',
            disabled: false,
            dataset: {},
            style: {},
            classList: {
                _set: new Set(),
                add(...cls) { cls.forEach(c => this._set.add(c)); },
                remove(...cls) { cls.forEach(c => this._set.delete(c)); },
                toggle(c, force) {
                    if (force === undefined) {
                        if (this._set.has(c)) this._set.delete(c); else this._set.add(c);
                    } else if (force) this._set.add(c); else this._set.delete(c);
                },
                contains(c) { return this._set.has(c); }
            },
            appendChild(child) {
                this.innerHTML += child.innerHTML || '';
                return child;
            },
            querySelectorAll() { return []; },
            querySelector() { return null; }
        };
        if (id) domEls.set(id, el);
        return el;
    };

    const context = {
        console,
        Math,
        Date,
        Number,
        String,
        Boolean,
        Array,
        Object,
        Map,
        Set,
        JSON,
        RegExp,
        URL,
        encodeURI,
        encodeURIComponent,
        decodeURIComponent,
        setTimeout: () => 0,
        clearTimeout: () => {},
        localStorage: { getItem: () => null, setItem: () => {}, removeItem: () => {} },
        sessionStorage: { getItem: () => null, setItem: () => {}, removeItem: () => {} },
        window: { location: { origin: 'https://marsket.local' }, scrollTo: () => {} },
        document: {
            getElementById: (id) => domEls.get(id) || null,
            createElement: () => makeEl(),
            querySelectorAll: () => [],
            querySelector: () => null,
            addEventListener: () => {}
        },
        auth: { logout: () => {} },
        telemetry: { log: () => {} }
    };

    vm.createContext(context);
    for (const f of ['js/config.js', 'js/state.js', 'js/gamification.js', 'js/ui-core.js', 'js/ui-empresa-tech.js', 'js/ui-empresa-market.js']) {
        vm.runInContext(fs.readFileSync(path.join(ROOT, f), 'utf8'), context, { filename: f });
    }
    const exported = vm.runInContext('({ ui, state, gamification })', context);
    context.ui = exported.ui;
    context.state = exported.state;
    context.gamification = exported.gamification;

    context.state.user = { admin: false, isVip: false, role: 'TECNICO', coId: 'CO_A1' };
    context.state.data = {
        config: { phase: 'II', featureFlags: { brent: 'all', league: 'all', cards: 'all', medals: 'all' } },
        catalog: [
            { id: 'CAT-BOT', name: 'Botella PET 1,5L', category: 'Estructura', unit: 'ud', origin: 'Ferretería', price: 10 }
        ],
        b2bMarket: [],
        companies: {
            CO_A1: {
                id: 'CO_A1',
                name: 'ASTRA LABS',
                balance: 400,
                cart: [],
                bom: ['ORD-1-0'],
                launchLicense: { status: 'APROBADA' },
                orders: [
                    { id: 'ORD-1', status: 'EJECUTADO', items: [{ id: 'CAT-BOT', name: 'Botella PET 1,5L', qty: 2, price: 30 }] }
                ],
                flightTests: [
                    { id: 'FLT-1', date: '16/12/2026', bottle: 'PET 1.5L Lisa Cilíndrica', naHCO3: 15, vinegar: 150, costEurV: 60, heightMm: 9000, efficiency: 150 }
                ],
                deliverables: {}
            }
        }
    };

    context.ui.showModal = (title, body, actions) => { context._lastModal = { title, body, actions }; };
    context.ui.closeModal = () => { context._closedModal = true; };
    context.ui.notify = (msg, type) => { context._lastNotify = { msg, type }; };
    context.ui.render = () => {};

    return { context, makeEl };
}

test('Banco de Pruebas Propuesta B: 3 KPIs, botón + REGISTRAR VUELO, sin tarjeta I+D obsoleta ni pistas científicas', () => {
    const { context, makeEl } = loadTechMarketContext();
    const vp = makeEl('vp');
    context.ui.viewTech(vp);

    assert.ok(vp.innerHTML.includes('Mejor E'));
    assert.ok(vp.innerHTML.includes('Altura Récord'));
    assert.ok(vp.innerHTML.includes('Verificados'));
    assert.ok(vp.innerHTML.includes('+ REGISTRAR VUELO'));
    assert.ok(vp.innerHTML.includes('60.00'));
    assert.ok(vp.innerHTML.includes('150.00'));
    assert.ok(!vp.innerHTML.includes('Solicitudes Especiales I+D'));
    assert.ok(!vp.innerHTML.includes('reactivo limitante'));

    context.ui.modalNewFlightTest();
    assert.equal(context._lastModal.title, 'Registrar Nuevo Vuelo');
    assert.ok(context._lastModal.body.includes('id="ft-bottle"'));
    assert.ok(context._lastModal.body.includes('id="ft-height-mm"'));
    assert.ok(context._lastModal.body.includes('id="ft-live-preview"'));
    assert.ok(!context._lastModal.actions.includes('Cerrar'), 'No debe duplicar botón Cerrar');
});

test('Taller Propuesta B (v2.1.67): piezas arriba + Hoja plegable abajo y auto-apertura si está devuelta', () => {
    const { context, makeEl } = loadTechMarketContext();
    const vp = makeEl('vp');
    context.ui.workshopTab = null;
    context.ui.viewTechWorkshop(vp);

    assert.ok(vp.innerHTML.includes('id="tech-bom-scroll-list"'));
    assert.ok(vp.innerHTML.includes('id="tech-hoja-collapsible"'));
    assert.ok(vp.innerHTML.includes('<span>Hoja de Taller</span>'));
    assert.ok(vp.innerHTML.includes('En cohete'));
    assert.ok(!vp.innerHTML.includes('Mercado B2B'));

    // Si la Hoja está devuelta y workshopTab es null, debe abrir automáticamente el <details> Hoja
    context.state.data.companies.CO_A1.deliverables = { hoja_taller_fyq: { status: 'DEVUELTO_A_TECNICO', returnReason: 'Falta cinta' } };
    const vp2 = makeEl('vp2');
    context.ui.workshopTab = null;
    context.ui.viewTechWorkshop(vp2);
    assert.ok(vp2.innerHTML.includes('id="tech-hoja-collapsible" open'));
    assert.ok(vp2.innerHTML.includes('id="tech-hoja-taller-panel"'));
});

test('SuperMARS-ket: 3 retoques (sin botón duplicado, píldoras deslizables en móvil y sin jerga B2C/Org)', () => {
    const { context, makeEl } = loadTechMarketContext();
    const vp = makeEl('vp');
    context.ui.marketTab = 'B2C';
    context.ui.viewMarket(vp);

    assert.ok(!vp.innerHTML.includes('📡 + Solicitar Material I+D'), 'No debe duplicar botón I+D en cabecera B2C');
    assert.ok(vp.innerHTML.includes('flex-nowrap sm:flex-wrap overflow-x-auto sm:overflow-visible'));
    assert.ok(vp.innerHTML.includes('Origen:'));
    assert.ok(!vp.innerHTML.includes('Catálogo B2C'));
});
