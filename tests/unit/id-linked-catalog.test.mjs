// tests/unit/id-linked-catalog.test.mjs
// Pruebas del Sub-bloque D (v2.1.91): vinculación sigilosa de solicitudes I+D entre startups.

import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { createMarsketContext, ROOT_DIR } from '../helpers/marsket-vm.mjs';

test('Sub-bloque D: _getLinkableIdCatalogItems excluye catálogo oficial y propia empresa', () => {
    const ctx = createMarsketContext();
    ctx.state.data = {
        companies: {
            a1: { id: 'a1', name: 'Alpha' },
            b1: { id: 'b1', name: 'Beta' }
        },
        catalog: [
            { id: 'OFF-1', name: 'Botella 1.5L', price: 10 },
            { id: 'CUST-10', name: '[ESP] Plastilina aeroespacial', price: 12.5, unit: '10 g', category: 'Externo', origin: 'España', exclusiveFor: 'a1', isCustom: true },
            { id: 'CUST-11', name: '[ESP] Silicona térmica', price: 18, unit: 'Unidad', category: 'Externo', origin: 'Alemania', exclusiveFor: 'b1', isCustom: true }
        ]
    };
    const forBeta = ctx.ui._getLinkableIdCatalogItems('b1');
    assert.equal(forBeta.length, 1);
    assert.equal(forBeta[0].id, 'CUST-10');

    const forGamma = ctx.ui._getLinkableIdCatalogItems('c1');
    assert.equal(forGamma.length, 2);
});

test('Sub-bloque D: linkPendingCustomRowToCatalog autorrellena conservando nombre personalizado', () => {
    const ctx = createMarsketContext();
    ctx.state.user = { admin: true, isCoordinator: true, role: 'COORD_FYQ' };
    ctx.ui.checkCoordinatorAccess = () => true;
    ctx.ui._refreshPendingCustomCard = () => {};
    ctx.ui._syncPendingCustomDraftFromDom = (pidKey) => ctx.ui._pendingCustomDrafts[pidKey];
    ctx.ui._pendingCustomDrafts = {
        '200': [{ name: 'Masilla Estelar X', price: '', category: 'Externo', unit: 'Unidad', origin: 'España', imageUrl: '', linkedCatalogId: '', linkedGroupId: '' }]
    };
    ctx.state.data = {
        pendingCustom: [{ id: '200', company: 'b1', name: 'Masilla Estelar X' }],
        companies: { a1: { id: 'a1', name: 'Alpha' }, b1: { id: 'b1', name: 'Beta' } },
        catalog: [
            { id: 'CUST-10', name: '[ESP] Plastilina aeroespacial', price: 12.5, unit: '10 g', category: 'Motor', origin: 'Italia', imageUrl: '/api/media/abc.webp', exclusiveFor: 'a1', isCustom: true }
        ]
    };

    ctx.ui.linkPendingCustomRowToCatalog('200', 0, 'CUST-10');
    const row = ctx.ui._pendingCustomDrafts['200'][0];
    assert.equal(row.name, 'Masilla Estelar X', 'Debe conservar el nombre personalizado para no delatar el vínculo');
    assert.equal(row.price, '12.5');
    assert.equal(row.unit, '10 g');
    assert.equal(row.category, 'Motor');
    assert.equal(row.origin, 'Italia');
    assert.equal(row.imageUrl, '/api/media/abc.webp');
    assert.equal(row.linkedCatalogId, 'CUST-10');
    assert.equal(row.linkedGroupId, 'LNK-CUST-10');

    // Desvincular limpia las claves de enlace
    ctx.ui.linkPendingCustomRowToCatalog('200', 0, '');
    assert.equal(ctx.ui._pendingCustomDrafts['200'][0].linkedCatalogId, '');
    assert.equal(ctx.ui._pendingCustomDrafts['200'][0].linkedGroupId, '');
});

test('Sub-bloque D: teacherValidate asigna linkedGroupId en origen+destino y hace rollback si falla red', async () => {
    const ctx = createMarsketContext();
    ctx.state.user = { admin: true, isCoordinator: true, role: 'COORD_FYQ' };
    ctx.ui.checkCoordinatorAccess = () => true;
    ctx.ui.acquireActionLock = () => true;
    ctx.ui.notify = () => {};
    ctx.ui.render = () => {};
    ctx.state.saveLocalOnly = () => {};

    const setupState = () => {
        ctx.state.data = {
            version: 10,
            deletedCatalogIds: [],
            deletedPendingCustomIds: [],
            pendingCustom: [{ id: '200', company: 'b1', name: 'Masilla Estelar X', driveUrl: 'https://docs.google.com/document/d/abc/edit' }],
            companies: {
                a1: { id: 'a1', name: 'Alpha', specialItemRequests: [], notifications: [] },
                b1: { id: 'b1', name: 'Beta', specialItemRequests: [], notifications: [] }
            },
            catalog: [
                { id: 'CUST-10', name: '[ESP] Plastilina aeroespacial', price: 12.5, unit: '10 g', category: 'Externo', origin: 'España', exclusiveFor: 'a1', isCustom: true }
            ]
        };
    };

    const validatedRows = [{
        cleanName: 'Masilla Estelar X',
        catalogName: '[ESP] Masilla Estelar X',
        price: 12.5,
        category: 'Externo',
        unit: '10 g',
        origin: 'España',
        imageUrl: '',
        linkedCatalogId: 'CUST-10',
        linkedGroupId: 'LNK-CUST-10'
    }];

    // Fallo de red -> rollback restaura origen sin linkedGroupId y elimina el nuevo
    setupState();
    ctx.state.pushToCloud = async () => false;
    await ctx.ui.teacherValidate('200', true, true, validatedRows);
    assert.equal(ctx.state.data.catalog.length, 1);
    assert.equal(ctx.state.data.catalog[0].linkedGroupId, undefined, 'Rollback debe quitar linkedGroupId del ítem origen');

    // Éxito -> ambos comparten linkedGroupId con nombres y exclusiveFor independientes
    setupState();
    ctx.state.pushToCloud = async () => true;
    await ctx.ui.teacherValidate('200', true, true, validatedRows);
    const created = ctx.state.data.catalog.find(it => it.id === 'CUST-200');
    const origin = ctx.state.data.catalog.find(it => it.id === 'CUST-10');
    assert.ok(created && origin);
    assert.equal(created.exclusiveFor, 'b1');
    assert.equal(created.name, '[ESP] Masilla Estelar X');
    assert.equal(origin.exclusiveFor, 'a1');
    assert.equal(origin.name, '[ESP] Plastilina aeroespacial');
    assert.equal(created.linkedGroupId, 'LNK-CUST-10');
    assert.equal(origin.linkedGroupId, 'LNK-CUST-10');
    assert.equal(created.linkedFromCatalogId, 'CUST-10');
});

test('Sub-bloque D: saveCatalogPrice y saveCatalogItemImage piden decisión y propagan sin tocar nombre', async () => {
    const ctx = createMarsketContext();
    ctx.state.user = { admin: true, isCoordinator: true, role: 'COORD_FYQ' };
    ctx.ui.checkCoordinatorAccess = () => true;
    ctx.ui.acquireActionLock = () => true;
    ctx.ui.notify = () => {};
    ctx.ui.render = () => {};
    ctx.ui.closeModal = () => {};
    ctx.state.saveLocalOnly = () => {};
    ctx.state.pausePolling = false;
    ctx.state.resumePolling = () => {};
    ctx.state.getAuthToken = () => 'tok';
    ctx.state.data = {
        version: 5,
        companies: { a1: { id: 'a1', name: 'Alpha' }, b1: { id: 'b1', name: 'Beta' } },
        catalog: [
            { id: 'CUST-10', name: '[ESP] Plastilina', price: 10, exclusiveFor: 'a1', linkedGroupId: 'LNK-CUST-10', imageUrl: null },
            { id: 'CUST-20', name: '[ESP] Masilla X', price: 10, exclusiveFor: 'b1', linkedGroupId: 'LNK-CUST-10', imageUrl: null }
        ]
    };

    // Al haber peers, saveCatalogPrice abre modal sin mutar todavía
    let modalTitle = '';
    ctx.ui.showModal = (t) => { modalTitle = t; };
    await ctx.ui.saveCatalogPrice('CUST-10', 0, null, 15);
    assert.ok(modalTitle.includes('vinculados'), 'Debe abrir modal de propagación de precio');
    assert.equal(ctx.state.data.catalog[0].price, 10);

    // Propagar precio -> actualiza ambos precios, preserva nombres
    let sentBody = null;
    ctx.fetch = async (_url, opts) => {
        sentBody = JSON.parse(opts.body);
        return { ok: true, status: 200, json: async () => ({ success: true, version: 6 }) };
    };
    await ctx.ui.saveCatalogPrice('CUST-10', 0, true, 15);
    assert.equal(sentBody.propagateLinked, true);
    assert.equal(ctx.state.data.catalog[0].price, 15);
    assert.equal(ctx.state.data.catalog[1].price, 15);
    assert.equal(ctx.state.data.catalog[0].name, '[ESP] Plastilina');
    assert.equal(ctx.state.data.catalog[1].name, '[ESP] Masilla X');

    // Propagar imagen -> actualiza ambos imageUrl, preserva nombres
    ctx.state.pushToCloud = async () => true;
    modalTitle = '';
    await ctx.ui.saveCatalogItemImage('CUST-10', null, '/api/media/new.webp');
    assert.ok(modalTitle.includes('imagen'), 'Debe abrir modal de propagación de imagen');
    await ctx.ui.saveCatalogItemImage('CUST-10', true);
    assert.equal(ctx.state.data.catalog[0].imageUrl, '/api/media/new.webp');
    assert.equal(ctx.state.data.catalog[1].imageUrl, '/api/media/new.webp');
    assert.equal(ctx.state.data.catalog[1].name, '[ESP] Masilla X');
    assert.equal(ctx.ui._pendingLinkedCatalogImg, null, 'Debe limpiar _pendingLinkedCatalogImg en finally');
});

test('Sub-bloque D: contratos PHP de sigilo y propagación en api/index.php', () => {
    const apiPhp = fs.readFileSync(path.join(ROOT_DIR, 'api/index.php'), 'utf8');
    assert.ok(
        apiPhp.includes("unset($catSan['linkedGroupId'], $catSan['linkedFromCatalogId']);"),
        'sanitizeStateForClient debe ocultar linkedGroupId y linkedFromCatalogId a sesiones no-COORD'
    );
    assert.ok(
        apiPhp.includes("$propagableKeys = ['price', 'imageUrl', 'unit', 'origin', 'category'];"),
        'PATCH /api/catalog/:id debe limitar las claves propagables y nunca propagar name ni exclusiveFor'
    );
    const authJs = fs.readFileSync(path.join(ROOT_DIR, 'js/auth.js'), 'utf8');
    assert.ok(authJs.includes('ui._pendingLinkedCatalogImg = null;'), 'auth.logout debe limpiar _pendingLinkedCatalogImg');
    assert.ok(authJs.includes('ui._pendingCustomDrafts = {};'), 'auth.logout debe limpiar _pendingCustomDrafts');
});
