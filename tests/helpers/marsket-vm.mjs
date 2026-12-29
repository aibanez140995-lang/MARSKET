// tests/helpers/marsket-vm.mjs
// Carga los scripts del navegador de MARS-KET OS en un contexto vm aislado para tests unitarios y de integración.

import fs from 'fs';
import path from 'path';
import vm from 'vm';
import crypto from 'crypto';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
export const ROOT_DIR = path.resolve(__dirname, '..', '..');

export const CLIENT_SCRIPT_ORDER = [
    'js/lexicon-data.js',
    'js/icons.js',
    'js/config.js',
    'js/state.js',
    'js/gamification.js',
    'js/auth.js',
    'js/ui-core.js',
    'js/ui-empresa-core.js',
    'js/ui-orbita.js',
    'js/ui-print-newspaper.js',
    'js/ui-empresa-market.js',
    'js/ui-empresa-tech.js',
    'js/ui-empresa-finance.js',
    'js/ui-empresa-ops.js',
    'js/ui-empresa-gov-brand.js',
    'js/ui-stock-market.js',
    'js/ui-docente-core.js',
    'js/ui-docente-eval.js',
    'js/ui-docente-management.js',
    'js/ui-docente-contest.js'
];

let _compiledScriptsCache = null;

function getCompiledScripts() {
    if (_compiledScriptsCache) return _compiledScriptsCache;
    _compiledScriptsCache = CLIENT_SCRIPT_ORDER.map((relPath) => {
        const fullPath = path.join(ROOT_DIR, relPath);
        const raw = fs.readFileSync(fullPath, 'utf8');
        // Exponer const/let de primer nivel en el objeto global del sandbox vm
        const transformed = raw.replace(/^(const|let)\s+([A-Za-z0-9_$]+)\s*=/gm, 'var $2 =');
        return {
            relPath,
            script: new vm.Script(transformed, { filename: relPath })
        };
    });
    return _compiledScriptsCache;
}

function createStorageMock() {
    const store = new Map();
    return {
        getItem(k) { return store.has(String(k)) ? store.get(String(k)) : null; },
        setItem(k, v) { store.set(String(k), String(v)); },
        removeItem(k) { store.delete(String(k)); },
        clear() { store.clear(); },
        key(i) { return Array.from(store.keys())[i] ?? null; },
        get length() { return store.size; }
    };
}

function createElementMock(tagName = 'div') {
    const attrs = new Map();
    const classes = new Set();
    return {
        tagName: String(tagName).toUpperCase(),
        id: '',
        value: '',
        checked: false,
        disabled: false,
        innerHTML: '',
        textContent: '',
        style: {},
        dataset: {},
        children: [],
        scrollTop: 0,
        classList: {
            add: (...c) => c.forEach((x) => classes.add(x)),
            remove: (...c) => c.forEach((x) => classes.delete(x)),
            toggle: (x, force) => {
                if (force === true) { classes.add(x); return true; }
                if (force === false) { classes.delete(x); return false; }
                if (classes.has(x)) { classes.delete(x); return false; }
                classes.add(x); return true;
            },
            contains: (x) => classes.has(x)
        },
        setAttribute: (k, v) => attrs.set(String(k), String(v)),
        getAttribute: (k) => (attrs.has(String(k)) ? attrs.get(String(k)) : null),
        removeAttribute: (k) => attrs.delete(String(k)),
        appendChild: function (child) { this.children.push(child); return child; },
        removeChild: () => {},
        addEventListener: () => {},
        removeEventListener: () => {},
        focus: () => {},
        click: () => {},
        querySelector: () => null,
        querySelectorAll: () => [],
        closest: () => null
    };
}

export function createMarsketContext() {
    const localStorage = createStorageMock();
    const sessionStorage = createStorageMock();
    const docListeners = new Map();

    const documentMock = {
        documentElement: createElementMock('html'),
        head: createElementMock('head'),
        body: createElementMock('body'),
        title: 'MARS-KET OS',
        hidden: false,
        visibilityState: 'visible',
        getElementById: () => createElementMock('div'),
        querySelector: () => null,
        querySelectorAll: () => [],
        createElement: (tag) => createElementMock(tag),
        addEventListener: (ev, fn) => {
            if (!docListeners.has(ev)) docListeners.set(ev, []);
            docListeners.get(ev).push(fn);
        },
        removeEventListener: () => {},
        execCommand: () => true
    };

    const windowMock = {
        location: {
            href: 'http://127.0.0.1/',
            origin: 'http://127.0.0.1',
            pathname: '/index.html',
            search: '',
            hash: ''
        },
        history: {
            state: null,
            pushState: () => {},
            replaceState: () => {}
        },
        navigator: {
            userAgent: 'NodeTestRunner',
            clipboard: { writeText: async () => {} }
        },
        localStorage,
        sessionStorage,
        document: documentMock,
        innerWidth: 1280,
        innerHeight: 800,
        scrollTo: () => {},
        open: () => null,
        alert: () => {},
        confirm: () => true,
        addEventListener: () => {},
        removeEventListener: () => {},
        matchMedia: () => ({ matches: false, addEventListener: () => {}, removeEventListener: () => {} }),
        AudioContext: undefined,
        webkitAudioContext: undefined
    };

    const ctx = {
        window: windowMock,
        self: windowMock,
        globalThis: undefined,
        document: documentMock,
        localStorage,
        sessionStorage,
        navigator: windowMock.navigator,
        location: windowMock.location,
        history: windowMock.history,
        fetch: async () => ({
            ok: true,
            status: 200,
            headers: { get: () => null },
            json: async () => ({}),
            text: async () => ''
        }),
        setTimeout: () => 0,
        clearTimeout: () => {},
        setInterval: () => 0,
        clearInterval: () => {},
        requestAnimationFrame: (cb) => { if (typeof cb === 'function') cb(0); return 0; },
        cancelAnimationFrame: () => {},
        crypto: crypto.webcrypto,
        URL,
        URLSearchParams,
        Blob,
        TextEncoder,
        TextDecoder,
        console,
        Date,
        Math,
        JSON,
        Object,
        Array,
        String,
        Number,
        Boolean,
        RegExp,
        Set,
        Map,
        Error,
        Promise,
        Intl,
        encodeURI,
        decodeURI,
        encodeURIComponent,
        decodeURIComponent,
        btoa: (s) => Buffer.from(String(s), 'binary').toString('base64'),
        atob: (s) => Buffer.from(String(s), 'base64').toString('binary')
    };
    ctx.globalThis = ctx;
    ctx.window.window = ctx.window;

    vm.createContext(ctx);
    for (const { script } of getCompiledScripts()) {
        script.runInContext(ctx);
    }

    if (ctx.state && ctx.INITIAL_DATA) {
        ctx.state.data = JSON.parse(JSON.stringify(ctx.INITIAL_DATA));
    }

    return ctx;
}
