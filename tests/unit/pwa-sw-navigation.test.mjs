// tests/unit/pwa-sw-navigation.test.mjs
// Regresión v2.1.54: Blindaje PWA contra pantalla en blanco en start_url con ?v=..., HTML vacío/truncado y orden de despliegue.

import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { ROOT_DIR } from '../helpers/marsket-vm.mjs';

function loadSwHarness({ cachedByUrl = {}, fetchImpl } = {}) {
    const handlers = {};
    const store = new Map(Object.entries(cachedByUrl));
    const putCalls = [];
    const fetchCalls = [];

    class MockHeaders {
        constructor(init = {}) {
            this.map = new Map();
            for (const [k, v] of Object.entries(init)) {
                this.map.set(String(k).toLowerCase(), String(v));
            }
        }
        get(name) {
            return this.map.get(String(name).toLowerCase()) || null;
        }
    }

    class MockResponse {
        constructor(body = '', init = {}) {
            this._body = String(body);
            this.status = init.status ?? 200;
            this.statusText = init.statusText ?? 'OK';
            this.ok = this.status >= 200 && this.status < 300;
            this.headers = init.headers instanceof MockHeaders
                ? init.headers
                : new MockHeaders(init.headers || {});
        }
        clone() {
            return new MockResponse(this._body, {
                status: this.status,
                statusText: this.statusText,
                headers: this.headers
            });
        }
        async text() {
            return this._body;
        }
    }

    class MockRequest {
        constructor(input, init = {}) {
            this.url = typeof input === 'string' ? input : input.url;
            this.method = init.method || 'GET';
            this.mode = init.mode || 'cors';
            this.destination = init.destination || '';
            this.cache = init.cache || 'default';
        }
    }

    const cacheApi = {
        async match(req) {
            const key = typeof req === 'string' ? req : req.url;
            return store.get(key) || undefined;
        },
        async put(req, res) {
            const key = typeof req === 'string' ? req : req.url;
            putCalls.push(key);
            store.set(key, res);
        },
        async add(req) {
            const key = typeof req === 'string' ? req : req.url;
            store.set(key, new MockResponse('<html></html>', {
                status: 200,
                headers: { 'content-type': 'text/html; charset=utf-8' }
            }));
        },
        async addAll(list) {
            for (const item of list) {
                await cacheApi.add(item);
            }
        }
    };

    const cachesMock = {
        async open() { return cacheApi; },
        async match(req) { return cacheApi.match(req); },
        async keys() { return []; },
        async delete() { return true; }
    };

    const selfMock = {
        location: { origin: 'https://marsket.test' },
        registration: { scope: 'https://marsket.test/' },
        skipWaiting() {},
        clients: { claim() {} },
        addEventListener(type, fn) {
            handlers[type] = fn;
        }
    };

    const sandbox = {
        self: selfMock,
        caches: cachesMock,
        URL,
        Request: MockRequest,
        Response: MockResponse,
        Headers: MockHeaders,
        fetch: async (req, opts) => {
            const reqUrl = typeof req === 'string' ? req : req.url;
            fetchCalls.push({ url: reqUrl, opts: opts || {} });
            return fetchImpl(reqUrl, opts || {}, MockResponse);
        },
        Promise,
        Map,
        Set,
        console
    };

    const swSource = fs.readFileSync(path.join(ROOT_DIR, 'sw.js'), 'utf8');
    vm.runInNewContext(swSource, sandbox, { filename: 'sw.js' });

    const dispatchFetch = async (request) => {
        let respondedWith = null;
        const event = {
            request,
            respondWith(promise) {
                respondedWith = promise;
            }
        };
        handlers.fetch(event);
        return respondedWith ? await respondedWith : null;
    };

    return { dispatchFetch, store, putCalls, fetchCalls, MockRequest, MockResponse };
}

test('sw.js: navegación /?v=2.0.33 usa siempre Network-First (no-store) aunque exista caché previa', async () => {
    const staleHtml = '<!DOCTYPE html><html><body>STALE</body></html>';
    const freshHtml = '<!DOCTYPE html><html><body>FRESH v2.1.54</body></html>';
    const h = loadSwHarness({
        cachedByUrl: {
            'https://marsket.test/?v=2.0.33': {
                status: 200,
                ok: true,
                headers: { get: () => 'text/html' },
                text: async () => staleHtml,
                clone() { return this; }
            }
        },
        fetchImpl: async (url, opts, MockResponse) => {
            return new MockResponse(freshHtml, {
                status: 200,
                headers: { 'content-type': 'text/html; charset=utf-8' }
            });
        }
    });

    const req = new h.MockRequest('https://marsket.test/?v=2.0.33', { mode: 'navigate', destination: 'document' });
    const res = await h.dispatchFetch(req);
    assert.ok(res, 'Debe responder a la navegación');
    assert.equal(h.fetchCalls.length, 1, 'Debe consultar la red en vez de servir Cache-First');
    assert.equal(h.fetchCalls[0].opts.cache, 'no-store', 'Debe usar cache: no-store');
    assert.equal(await res.text(), freshHtml, 'Debe devolver el HTML fresco del servidor');
    assert.equal(h.putCalls.includes('https://marsket.test/index.html'), true, 'Debe actualizar ./index.html en caché');
});

test('sw.js: descarta HTML vacío o truncado en navegación y devuelve fallback válido cacheado', async () => {
    const goodHtml = '<!DOCTYPE html><html><body>GOOD INDEX</body></html>';

    for (const badBody of ['', '   ', '<!DOCTYPE html><html><body>CORTADO']) {
        const h = loadSwHarness({
            cachedByUrl: {
                'https://marsket.test/index.html': {
                    status: 200,
                    ok: true,
                    headers: { get: () => 'text/html' },
                    text: async () => goodHtml,
                    clone() { return this; }
                }
            },
            fetchImpl: async (url, opts, MockResponse) => {
                return new MockResponse(badBody, {
                    status: 200,
                    headers: { 'content-type': 'text/html; charset=utf-8' }
                });
            }
        });

        const req = new h.MockRequest('https://marsket.test/?v=2.0.33', { mode: 'navigate', destination: 'document' });
        const res = await h.dispatchFetch(req);
        assert.ok(res, 'Debe devolver respuesta fallback');
        assert.equal(await res.text(), goodHtml, `Debe rechazar HTML inválido (${JSON.stringify(badBody)})`);
        assert.equal(h.putCalls.length, 0, 'No debe guardar HTML vacío/truncado en caché');
    }
});

test('sw.js: assets reales versionados siguen usando Cache-First y devuelven 503 si falla la red', async () => {
    const h = loadSwHarness({
        fetchImpl: async () => {
            throw new Error('Network down');
        }
    });

    const req = new h.MockRequest('https://marsket.test/js/config.js?v=2.1.54', { mode: 'no-cors', destination: 'script' });
    const res = await h.dispatchFetch(req);
    assert.ok(res, 'Debe capturar el error de red');
    assert.equal(res.status, 503, 'Debe responder 503 sin lanzar promesa rechazada');
});

test('manifest.json, deploy-cdmon.mjs y deploy-cdmon.yml cumplen blindaje PWA y despliegue en cola', () => {
    const manifest = JSON.parse(fs.readFileSync(path.join(ROOT_DIR, 'manifest.json'), 'utf8'));
    assert.equal(manifest.start_url, '/', 'manifest.json debe usar start_url "/" sin ?v=...');

    const deploySrc = fs.readFileSync(path.join(ROOT_DIR, 'tools/deploy-cdmon.mjs'), 'utf8');
    const idxHtmlPos = deploySrc.indexOf("'index.html'");
    const swJsPos = deploySrc.indexOf("'sw.js'");
    assert.ok(idxHtmlPos > 0 && swJsPos > 0, 'deploy-cdmon.mjs debe incluir index.html y sw.js');
    assert.ok(idxHtmlPos < swJsPos, 'index.html debe subirse ANTES que sw.js');

    const workflowSrc = fs.readFileSync(path.join(ROOT_DIR, '.github/workflows/deploy-cdmon.yml'), 'utf8');
    assert.match(workflowSrc, /concurrency:\s*\r?\n\s*group:\s*deploy-cdmon\s*\r?\n\s*cancel-in-progress:\s*false/,
        'deploy-cdmon.yml debe serializar despliegues sin cancelar los en curso');
});
