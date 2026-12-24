import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';

function buildCartHarness() {
    const fetchCalls = [];
    const elementsById = {
        'student-next-step-compass': { id: 'student-next-step-compass', set outerHTML(v) { this._outer = v; } },
        'btn-cart-toggle': {
            id: 'btn-cart-toggle',
            _html: '',
            textContent: '',
            set innerHTML(v) {
                this._html = String(v || '');
                this.textContent = this._html.replace(/<[^>]+>/g, '');
            },
            get innerHTML() { return this._html; }
        },
        'cart-total-badge': { id: 'cart-total-badge', textContent: '' },
        'cart-modal-items': { id: 'cart-modal-items', innerHTML: '' },
        'btn-transmit-cart': {
            id: 'btn-transmit-cart',
            style: {},
            attrs: {},
            setAttribute(k, v) { this.attrs[k] = v; }
        },
        'market-cart-over-budget': {
            id: 'market-cart-over-budget',
            textContent: '',
            hidden: true,
            classList: { toggle(cls, force) { elementsById['market-cart-over-budget'].hidden = Boolean(force); } }
        },
        'cart-free-balance-warning': {
            id: 'cart-free-balance-warning',
            hidden: true,
            classList: { toggle(cls, force) { elementsById['cart-free-balance-warning'].hidden = Boolean(force); } }
        }
    };

    const makeClassList = (initialHidden = false) => ({
        _set: new Set(initialHidden ? ['hidden'] : []),
        add(c) { this._set.add(c); },
        remove(c) { this._set.delete(c); },
        toggle(c, force) {
            if (force === undefined) {
                if (this._set.has(c)) this._set.delete(c);
                else this._set.add(c);
            } else if (force) {
                this._set.add(c);
            } else {
                this._set.delete(c);
            }
        },
        contains(c) { return this._set.has(c); }
    });

    const rowMap = {
        F01: {
            style: {},
            removed: false,
            remove() { this.removed = true; },
            qtyEl: { textContent: '0' },
            subtotalEl: { textContent: '0.00 €v' },
            querySelector(sel) {
                if (sel === '.cart-item-qty') return this.qtyEl;
                if (sel === '.cart-item-subtotal') return this.subtotalEl;
                return null;
            }
        }
    };

    const badgeMap = {
        F01: { textContent: '', classList: makeClassList(true) }
    };
    const minusMap = {
        F01: { classList: makeClassList(true) }
    };

    const createEl = () => ({
        style: {},
        children: [],
        firstElementChild: null,
        className: '',
        innerHTML: '',
        setAttribute() {},
        appendChild(child) {
            this.children.push(child);
            this.firstElementChild = this.children[0] || null;
        },
        remove() {},
        classList: makeClassList(false)
    });

    const ctx = {
        console,
        Date,
        Math,
        JSON,
        Array,
        Object,
        Number,
        String,
        Boolean,
        Set,
        Map,
        RegExp,
        Error,
        Promise,
        parseInt,
        parseFloat,
        isNaN,
        isFinite,
        encodeURI,
        encodeURIComponent,
        decodeURIComponent,
        btoa,
        atob,
        setTimeout: (fn) => { if (typeof fn === 'function') fn(); return 1; },
        clearTimeout: () => {},
        setInterval: () => 1,
        clearInterval: () => {},
        requestAnimationFrame: (fn) => { if (typeof fn === 'function') fn(); },
        localStorage: {
            _d: {},
            getItem(k) { return this._d[k] ?? null; },
            setItem(k, v) { this._d[k] = String(v); },
            removeItem(k) { delete this._d[k]; },
            clear() { this._d = {}; }
        },
        sessionStorage: {
            _d: {},
            getItem(k) { return this._d[k] ?? null; },
            setItem(k, v) { this._d[k] = String(v); },
            removeItem(k) { delete this._d[k]; },
            clear() { this._d = {}; }
        },
        fetch: async (url, opts) => {
            fetchCalls.push({ url, body: opts?.body ? JSON.parse(opts.body) : null });
            return {
                ok: true,
                status: 200,
                headers: { get: () => null },
                json: async () => ({ ok: true, updatedAt: Date.now(), version: 2 })
            };
        },
        navigator: { onLine: true },
        window: {
            addEventListener() {},
            location: { origin: 'https://test.local', pathname: '/', search: '' },
            history: { pushState() {}, replaceState() {} }
        },
        document: {
            activeElement: null,
            body: createEl(),
            addEventListener() {},
            getElementById(id) { return elementsById[id] || null; },
            querySelector(sel) {
                const mRow = sel.match(/\[data-cart-item="([^"]+)"\]/);
                if (mRow) return rowMap[mRow[1]] || null;
                const mBadge = sel.match(/\[data-catalog-cart-badge="([^"]+)"\]/);
                if (mBadge) return badgeMap[mBadge[1]] || null;
                const mMinus = sel.match(/\[data-catalog-minus-btn="([^"]+)"\]/);
                if (mMinus) return minusMap[mMinus[1]] || null;
                return null;
            },
            querySelectorAll() { return []; },
            createElement() { return createEl(); }
        }
    };
    ctx.window.document = ctx.document;
    vm.createContext(ctx);
    for (const file of [
        'js/config.js',
        'js/gamification.js',
        'js/state.js',
        'js/ui-core.js',
        'js/ui-empresa-market.js',
        'js/ui-empresa-finance.js'
    ]) {
        vm.runInContext(fs.readFileSync(file, 'utf8'), ctx, { filename: file });
    }
    return { ctx, fetchCalls, elementsById, rowMap, badgeMap, minusMap };
}

test('js/state.js declara todas las propiedades asignadas a this.* antes de Object.seal(state)', () => {
    const src = fs.readFileSync('js/state.js', 'utf8');
    const { ctx } = buildCartHarness();
    const declaredKeys = new Set(vm.runInContext('Object.keys(state)', ctx));
    const assigned = new Set();
    const re = /this\.([a-zA-Z_$][a-zA-Z0-9_$]*)\s*=(?!=)/g;
    let m;
    while ((m = re.exec(src)) !== null) {
        assigned.add(m[1]);
    }
    const missing = [...assigned].filter(k => !declaredKeys.has(k)).sort();
    assert.deepEqual(missing, [], `Propiedades sin declarar en state: ${missing.join(', ')}`);
});

test('Con Object.seal(state), addToCart / removeFromCart / deleteFromCart / syncBomAtomic actualizan DOM y sincronizan', async () => {
    const { ctx, fetchCalls, elementsById, rowMap, badgeMap, minusMap } = buildCartHarness();
    vm.runInContext(`
        Object.seal(state);
        state.data = state.migrate({ companies: {}, catalog: [] });
        const cid = 'sandbox_student';
        state.user = { coId: cid, role: 'TECNICO', admin: false, isVip: false };
        ui.current = 'engineering';
        ui.engineeringSubTab = 'market';

        ui.addToCart('F01', 2);
    `, ctx);

    await new Promise(r => setTimeout(r, 10));
    assert.match(elementsById['btn-cart-toggle'].textContent, /Carrito \(1 · 194\.00 €v\)/);
    assert.equal(badgeMap.F01.textContent, 'En carrito: x2');
    assert.equal(badgeMap.F01.classList.contains('hidden'), false);
    assert.equal(minusMap.F01.classList.contains('hidden'), false);

    vm.runInContext(`ui.addToCart('F01', 1, true);`, ctx);
    await new Promise(r => setTimeout(r, 10));
    assert.equal(rowMap.F01.qtyEl.textContent, '3');
    assert.equal(rowMap.F01.subtotalEl.textContent, '291.00 €v');
    assert.equal(elementsById['cart-total-badge'].textContent, '291.00 €v');

    vm.runInContext(`ui.removeFromCart('F01');`, ctx);
    await new Promise(r => setTimeout(r, 10));
    assert.equal(rowMap.F01.qtyEl.textContent, '2');
    assert.equal(elementsById['cart-total-badge'].textContent, '194.00 €v');

    vm.runInContext(`ui.deleteFromCart('F01');`, ctx);
    await new Promise(r => setTimeout(r, 10));
    assert.equal(rowMap.F01.removed, true);
    assert.equal(elementsById['cart-total-badge'].textContent, '0.00 €v');
    assert.match(elementsById['btn-cart-toggle'].textContent, /Carrito \(0 · 0\.00 €v\)/);
    assert.equal(badgeMap.F01.classList.contains('hidden'), true);

    vm.runInContext(`
        state.data.companies.sandbox_student.bom = ['F01'];
        state.syncBomAtomic('sandbox_student');
    `, ctx);
    await new Promise(r => setTimeout(r, 10));

    const actions = fetchCalls.map(c => c.body?.action);
    assert.ok(actions.includes('UPDATE_CART'), 'Debe enviar UPDATE_CART al servidor');
    assert.ok(actions.includes('UPDATE_BOM'), 'Debe enviar UPDATE_BOM al servidor');
});
