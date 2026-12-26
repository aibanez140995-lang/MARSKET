import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';

function loadManagementHarness(mockState) {
    const configCode = fs.readFileSync('js/config.js', 'utf8');
    const mgmtCode = fs.readFileSync('js/ui-docente-management.js', 'utf8');
    const coreCode = fs.readFileSync('js/ui-docente-core.js', 'utf8');

    const context = {
        console,
        window: {},
        state: mockState,
        GOOGLE_DRIVE_REGEX: /^https:\/\/(docs|drive)\.google\.com\//i
    };
    context.globalThis = context;
    vm.createContext(context);

    // Extraer solo DELIVERABLES_DEF y Object.assign de ui-docente-core (matchesClassFilter) + ui-docente-management
    vm.runInContext(configCode + '\n;globalThis.__DELIV = DELIVERABLES_DEF;', context);

    const uiObj = {
        currentClassFilter: 'ALL',
        escapeHTML: (s) => String(s ?? ''),
        escapeAttr: (s) => String(s ?? ''),
        escapeJsArg: (s) => String(s ?? ''),
        notify: (msg, type) => { uiObj._lastNotify = { msg, type }; },
        matchesClassFilter(co, filter = null) {
            if (!co) return false;
            const f = filter || this.currentClassFilter || 'ALL';
            const isTest = Boolean(co.isTestCompany || (co.classGroup || 'A') === 'TEST');
            if (f === 'ALL') return !isTest;
            return (co.classGroup || 'A') === f;
        },
        getDeliverablePhase(docKey) {
            const fromSched = mockState.data?.config?.deliverableSchedule?.[docKey]?.phase;
            if (fromSched) return fromSched;
            const def = context.__DELIV.find(d => d.key === docKey);
            return def?.phase || 'I';
        }
    };

    // Cargar métodos de ui-docente-management sobre uiObj
    context.ui = uiObj;
    const patchedMgmt = mgmtCode.replace(/^const\s+uiDocenteManagement\s*=|^Object\.assign\(\s*ui\s*,/m, 'Object.assign(ui,');
    // ui-docente-management.js empieza con Object.assign(ui, { ... })
    vm.runInContext(patchedMgmt, context);
    assert.ok(typeof uiObj.buildPhaseDeliverablesReportData === 'function', 'Falta buildPhaseDeliverablesReportData en ui');
    assert.ok(typeof uiObj._resolveDeliverablePhaseReportStatus === 'function', 'Falta _resolveDeliverablePhaseReportStatus en ui');
    assert.ok(coreCode.includes('modalPhaseDeliverablesReport'), 'Falta acceso rápido en ui-docente-core.js');
    return uiObj;
}

test('Tanda 13 [T13-MEJ-01]: buildPhaseDeliverablesReportData agrupa por clase, excluye TEST en ALL, soporta LEN fallback y onlyMissing', () => {
    const validDrive = 'https://docs.google.com/document/d/1AbCdEfGhIjKlMnOpQrStUvWxYz/edit';
    const mockState = {
        user: { admin: true, role: 'COORD_AEE' },
        data: {
            config: {
                currentPhase: 'I',
                deliverableSchedule: {
                    // Movemos un entregable de ejemplo o verificamos respeto a override
                    lenPressRelease: { phase: 'I' }
                }
            },
            companies: {
                C1: {
                    id: 'C1',
                    name: 'Ares Aerospace',
                    classGroup: 'A',
                    deliverables: {
                        preliminaryReport: { driveUrl: validDrive, status: 'DELIVERED_TO_TEACHER' },
                        brandIdentity_dec: { driveUrl: validDrive, status: 'DELIVERED_TO_TEACHER' },
                        decisionDiary_dec: { driveUrl: validDrive, status: 'DELIVERED_TO_TEACHER' },
                        budgetInitial: { driveUrl: validDrive, status: 'DELIVERED_TO_TEACHER' }
                    },
                    pressReleases: {
                        I: { driveUrl: validDrive, status: 'PUBLISHED' }
                    }
                },
                C2: {
                    id: 'C2',
                    name: 'Borealis Rocket',
                    classGroup: 'B',
                    deliverables: {
                        preliminaryReport: { driveUrl: validDrive, status: 'SUBMITTED_TO_CEO' },
                        brandIdentity_dec: { driveUrl: validDrive, status: 'DELIVERED_TO_TEACHER', returnByTeacher: true },
                        decisionDiary_dec: { driveUrl: validDrive, status: 'EN_TALLER_OPERARIO' }
                        // budgetInitial: falta sin entregar
                        // lenPressRelease: falta sin entregar
                    }
                },
                T1: {
                    id: 'T1',
                    name: 'Test Startup',
                    classGroup: 'TEST',
                    isTestCompany: true,
                    deliverables: {}
                }
            }
        }
    };

    const uiObj = loadManagementHarness(mockState);

    const repAll = uiObj.buildPhaseDeliverablesReportData('I', 'ALL', false);
    assert.equal(repAll.phase, 'I');
    assert.equal(repAll.totalCompanies, 2, 'ALL debe excluir empresas TEST');
    assert.equal(repAll.okCompanies, 1, 'C1 debe estar al día gracias al fallback pressReleases.I para LEN');
    assert.equal(repAll.missingCompanies, 1);
    assert.equal(repAll.groups.length, 2);
    assert.equal(repAll.groups[0].classGroup, 'A');
    assert.equal(repAll.groups[0].rows[0].missing.length, 0);
    assert.equal(repAll.groups[1].classGroup, 'B');

    const bMissing = repAll.groups[1].rows[0].missing;
    const byKey = Object.fromEntries(bMissing.map(m => [m.key, m.status.code]));
    assert.equal(byKey.preliminaryReport, 'CEO');
    assert.equal(byKey.brandIdentity_dec, 'RETURNED');
    assert.equal(byKey.decisionDiary_dec, 'WORKSHOP');
    assert.equal(byKey.budgetInitial, 'NOT_DELIVERED');
    assert.equal(byKey.lenPressRelease, 'NOT_DELIVERED');

    // onlyMissing=true oculta Clase A pero mantiene totales globales
    const repOnlyMissing = uiObj.buildPhaseDeliverablesReportData('I', 'ALL', true);
    assert.equal(repOnlyMissing.totalCompanies, 2);
    assert.equal(repOnlyMissing.okCompanies, 1);
    assert.equal(repOnlyMissing.groups.length, 1);
    assert.equal(repOnlyMissing.groups[0].classGroup, 'B');

    // Filtro explícito TEST sí incluye empresas TEST
    const repTest = uiObj.buildPhaseDeliverablesReportData('I', 'TEST', false);
    assert.equal(repTest.totalCompanies, 1);
    assert.equal(repTest.groups[0].classGroup, 'TEST');
});

test('Tanda 13 [T13-BUG-02] / [NEXT-UX-01]: Modal de Carta Oficial usa max-w-2xl, reserva vertical completa y eslogan adaptable sin nowrap', () => {
    const uiCore = fs.readFileSync('js/ui-core.js', 'utf8');
    assert.ok(uiCore.includes("this.showModal(`🃏 Carta Oficial // ${co.name || co.id}`, html, actions, 'max-w-2xl');"));
    assert.ok(uiCore.includes('const tierReserve = tierProgressHtml ? (curTierNum < 4 ? 82 : 42) : 0;'));
    assert.ok(uiCore.includes("const bannerWidthExpr = 'min(480px, 100%)';"));
    assert.ok(uiCore.includes('min(460px, 100%, max(180px,'));
    assert.ok(uiCore.includes('-webkit-line-clamp:2;'));
    assert.ok(uiCore.includes('const sloganFontSize = sloganLen <= 32'));

    // El bloque del eslogan en _buildCompanyCardFaceHtml no debe forzar nowrap
    const sloganIdx = uiCore.indexOf('const sloganFontSize = sloganLen <= 32');
    const sloganSnippet = uiCore.slice(sloganIdx, sloganIdx + 1700);
    assert.equal(sloganSnippet.includes('white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">«'), false);
});

test('Tanda 13 v2.1.37: Versionado coherente y archivos modificados sin UTF-8 BOM', () => {
    const cfgSrc = fs.readFileSync('js/config.js', 'utf8');
    const verMatch = cfgSrc.match(/const APP_VERSION\s*=\s*["']([^"']+)["']/);
    assert.ok(verMatch && verMatch[1], 'APP_VERSION debe existir en js/config.js');
    const curVer = verMatch[1];
    const versionFiles = ['js/config.js', 'index.html', 'sw.js', '.htaccess', 'api/index.php'];
    for (const f of versionFiles) {
        const raw = fs.readFileSync(f);
        assert.equal(raw[0] === 0xef && raw[1] === 0xbb && raw[2] === 0xbf, false, `${f} tiene UTF-8 BOM`);
        const txt = raw.toString('utf8');
        assert.ok(txt.includes(curVer), `${f} debe contener la versión ${curVer}`);
    }
    const editedJs = ['js/ui-core.js', 'js/ui-docente-core.js', 'js/ui-docente-management.js', 'docs/BUGS_Y_MEJORAS_PENDIENTES.md'];
    for (const f of editedJs) {
        const raw = fs.readFileSync(f);
        assert.equal(raw[0] === 0xef && raw[1] === 0xbb && raw[2] === 0xbf, false, `${f} tiene UTF-8 BOM`);
    }
});
