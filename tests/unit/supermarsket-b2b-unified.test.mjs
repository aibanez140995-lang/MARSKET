import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import path from 'node:path';

const ROOT = path.resolve(import.meta.dirname, '..', '..');

function loadMarketContext() {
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
        window: { location: { origin: 'https://marsket.local' } },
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
    for (const f of ['js/config.js', 'js/state.js', 'js/gamification.js', 'js/ui-core.js', 'js/ui-empresa-market.js']) {
        vm.runInContext(fs.readFileSync(path.join(ROOT, f), 'utf8'), context, { filename: f });
    }
    const exported = vm.runInContext('({ ui, state, gamification, B2B_SELL_REASONS_DEF, B2B_CUSTOMS_DENIAL_REASONS_DEF })', context);
    context.ui = exported.ui;
    context.state = exported.state;
    context.gamification = exported.gamification;
    context.B2B_SELL_REASONS_DEF = exported.B2B_SELL_REASONS_DEF;
    context.B2B_CUSTOMS_DENIAL_REASONS_DEF = exported.B2B_CUSTOMS_DENIAL_REASONS_DEF;

    context.state.user = { admin: false, isVip: false, role: 'TECNICO', coId: 'CO_A1' };
    context.state.data = {
        config: {
            phase: 'II',
            featureFlags: { brent: 'all', league: 'all', cards: 'all', medals: 'all' },
            brent: { enabled: true, baseUsd: 100, currentUsd: 120, mode: 'full' }
        },
        catalog: [
            { id: 'CAT-BOT', name: 'Botella PET 1,5L', category: 'Estructura', unit: 'ud', origin: 'B2C', price: 10 },
            { id: 'CUST-A2', name: 'Tobera Titanio Rival', category: 'Propulsión', unit: 'ud', origin: 'I+D', price: 50, exclusiveFor: 'CO_A2' }
        ],
        b2bMarket: [
            { id: 'LST-1', sellerCoId: 'CO_A2', sellerName: 'RIVAL-2', itemId: 'CAT-BOT', itemName: '[B2B] Botella PET 1,5L', category: 'Estructura', qty: 2, price: 18, sellReason: 'Sobrante de unidades tras ajustar el BOM', status: 'EN_VENTA' },
            { id: 'LST-2', sellerCoId: 'CO_A2', sellerName: 'RIVAL-2', itemId: 'CUST-A2', itemName: 'Tobera Titanio Rival', category: 'Propulsión', qty: 1, price: 35, sellReason: 'Cambio de diseño del prototipo (ya no lo necesitamos)', status: 'EN_VENTA' },
            { id: 'LST-3', sellerCoId: 'CO_A1', sellerName: 'MI-STARTUP', itemId: 'CAT-BOT', itemName: 'Botella PET 1,5L', category: 'Estructura', qty: 1, price: 8, sellReason: 'Pedido duplicado o exceso de compra', status: 'EN_VENTA' }
        ],
        companies: {
            CO_A1: { id: 'CO_A1', name: 'MI-STARTUP', balance: 500, cart: [{ id: 'CAT-BOT', qty: 1, price: 12 }], orders: [] },
            CO_A2: { id: 'CO_A2', name: 'RIVAL-2', balance: 500, cart: [], orders: [] }
        }
    };

    context.ui.showModal = (title, body, actions) => { context._lastModal = { title, body, actions }; };
    context.ui.closeModal = () => { context._closedModal = true; };
    context.ui.notify = (msg, type) => { context._lastNotify = { msg, type }; };
    context.ui.render = () => {};

    return { context, makeEl, domEls };
}

test('SuperMARS-ket unificado: quita pestaña B2B, empareja reventas [B2B] y muestra piezas exclusiveFor rivales', () => {
    const { context, makeEl } = loadMarketContext();
    const vp = makeEl('vp');
    context.ui.viewMarket(vp);

    assert.ok(!vp.innerHTML.includes('Mercado Secundario (B2B)'), 'No debe existir la pestaña separada B2B');
    assert.ok(vp.innerHTML.includes('<span>Con 2.ª mano (3)</span>'), 'Debe mostrar la pastilla filtro 2.ª mano');
    assert.ok(vp.innerHTML.includes('2.ª mano (1) · desde 9,00 €v/ud'), 'Debe emparejar [B2B] Botella PET 1,5L con CAT-BOT y calcular €/ud');
    assert.ok(vp.innerHTML.includes('Piezas Especiales de 2.ª mano (1)'), 'Piezas exclusiveFor de rivales deben salir en mini-sección');
    assert.ok(vp.innerHTML.includes('Tobera Titanio Rival'), 'Pieza exclusiveFor rival debe ser visible');
});

test('renderB2BFairPriceBadge usa precio efectivo Brent (12 €v en vez de 10 €v base)', () => {
    const { context } = loadMarketContext();
    const badge = context.ui.renderB2BFairPriceBadge('[B2B] Botella PET 1,5L', 'B2B-ITEM', 18, 2);
    // 18 / 2 = 9 €v/ud vs 12 €v/ud con Brent (+20%) => -25% Chollo
    assert.ok(badge.includes('-25% vs nuevo'), `Esperado -25% vs nuevo con Brent, obtenido: ${badge}`);
});

test('modalCatalogB2BOffers muestra aviso anti-duplicados con carrito y soporta docente (myCo === null)', () => {
    const { context } = loadMarketContext();
    context.ui.modalCatalogB2BOffers('CAT-BOT');
    assert.ok(context._lastModal.body.includes('Ya tienes <strong>x1</strong> en tu carrito oficial'), 'Debe avisar si ya está en carrito');
    assert.ok(context._lastModal.body.includes('Precio oficial hoy (con Brent):'), 'Debe mostrar referencia Brent');

    // Modo Docente (myCo === null) no debe lanzar error
    context.state.user = { admin: true, role: 'COORD_GENERAL', coId: null };
    context.ui.modalCatalogB2BOffers('CAT-BOT');
    assert.ok(context._lastModal.body.includes('Modo Solo Lectura'), 'Docente debe ver modo solo lectura sin error');
});

test('Validación estricta 000,00 €v (0,10 a 999,99 €v) rechaza letras y >= 1000', () => {
    const { context, makeEl } = loadMarketContext();
    const btn = makeEl('btn-confirm-b2b');
    const inp = makeEl('b2b-sell-price');

    inp.value = '123,45';
    assert.equal(context.ui.validateB2BPrice(inp), true);
    assert.equal(btn.disabled, false);

    inp.value = '999.99';
    assert.equal(context.ui.validateB2BPrice(inp), true);

    inp.value = '1000.00';
    assert.equal(context.ui.validateB2BPrice(inp), false);
    assert.equal(btn.disabled, true);

    inp.value = '0.05';
    assert.equal(context.ui.validateB2BPrice(inp), false);

    inp.value = 'abc12,345€';
    const sanitized = context.ui.sanitizeB2BPriceInput(inp);
    assert.equal(sanitized, '12,34');
});

test('Whitelists de motivos de venta y Aduana Docente (6 opciones) coinciden entre config.js y api/index.php', () => {
    const { context } = loadMarketContext();
    const phpSrc = fs.readFileSync(path.join(ROOT, 'api/index.php'), 'utf8');

    const sellReasons = context.B2B_SELL_REASONS_DEF;
    const customsReasons = context.B2B_CUSTOMS_DENIAL_REASONS_DEF;

    assert.equal(sellReasons.length, 6);
    assert.equal(customsReasons.length, 6);
    assert.ok(customsReasons.some(r => r.toLowerCase().includes('antimonopolio')));

    for (const r of sellReasons) {
        assert.ok(phpSrc.includes(r), `Motivo venta faltante en api/index.php: ${r}`);
    }
    for (const r of customsReasons) {
        assert.ok(phpSrc.includes(r), `Motivo Aduana faltante en api/index.php: ${r}`);
    }
});

test('modalBuyB2B ya no pide DOC_9 ni input de Google Drive', () => {
    const { context } = loadMarketContext();
    context.ui.modalBuyB2B('LST-1');
    assert.ok(!context._lastModal.body.includes('b2b-buy-drive-url'), 'No debe existir input Drive en modalBuyB2B');
    assert.ok(!context._lastModal.body.includes('DOC_9_ORDEN_ADQUISICION'), 'No debe pedir plantilla DOC_9');
    assert.ok(context._lastModal.body.includes('Sobrante de unidades tras ajustar el BOM'), 'Debe mostrar motivo del vendedor');
});
