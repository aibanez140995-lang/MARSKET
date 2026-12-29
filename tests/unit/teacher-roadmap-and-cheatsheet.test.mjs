import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';

function buildTeacherHarness(userOverrides = {}, companiesOverrides = null) {
    const notifications = [];
    const openedWindows = [];
    const iconsCode = fs.readFileSync('js/icons.js', 'utf8');
    const configCode = fs.readFileSync('js/config.js', 'utf8');
    const docenteCoreCode = fs.readFileSync('js/ui-docente-core.js', 'utf8');
    const docenteEvalCode = fs.readFileSync('js/ui-docente-eval.js', 'utf8');

    const defaultCompanies = companiesOverrides || {
        CO_A1: {
            id: 'CO_A1',
            name: 'Astro <Nova>',
            classGroup: 'A',
            deliverables: {
                preliminaryReport: { status: 'DELIVERED_TO_TEACHER', updatedAt: 2000, resubmittedAfterTeacherReturn: true },
                budgetInitial: { status: 'DELIVERED_TO_TEACHER', updatedAt: 1500 }
            },
            pressReleases: {
                I: { driveUrl: 'https://docs.google.com/document/d/abc123/edit', updatedAt: 1800 }
            },
            grades: {}
        },
        CO_TEST: {
            id: 'CO_TEST',
            name: 'Test Sandbox',
            classGroup: 'TEST',
            isTestCompany: true,
            deliverables: {
                preliminaryReport: { status: 'DELIVERED_TO_TEACHER', updatedAt: 3000 }
            },
            grades: {}
        }
    };

    const sandbox = {
        console,
        Date,
        Math,
        JSON,
        Number,
        String,
        Boolean,
        Array,
        Object,
        Set,
        Map,
        Intl,
        document: {
            addEventListener() {},
            createElement(tag) {
                return {
                    tagName: tag,
                    innerHTML: '',
                    querySelector(sel) {
                        if (sel === '#admin-subtab-container') {
                            return { innerHTML: '' };
                        }
                        return null;
                    }
                };
            }
        },
        window: {
            open() {
                const win = {
                    html: '',
                    document: {
                        open() {},
                        write(s) { win.html += s; },
                        close() {}
                    }
                };
                openedWindows.push(win);
                return win;
            }
        },
        auth: { logout() {} },
        state: {
            user: { admin: true, role: 'FYQ', isCoordinator: false, ...userOverrides },
            data: {
                companies: defaultCompanies,
                suggestionsToAlex: [],
                config: {
                    deliverableSchedule: {
                        preliminaryReport: { openDate: '2026-11-05T00:00', deadline: '2026-12-20T23:59' }
                    }
                }
            },
            _parseSafeTs(v) { return Number(v) || Date.parse(v) || 0; }
        },
        ui: {
            escapeHTML(s) {
                return String(s ?? '')
                    .replace(/&/g, '&amp;')
                    .replace(/</g, '&lt;')
                    .replace(/>/g, '&gt;')
                    .replace(/"/g, '&quot;')
                    .replace(/'/g, '&#39;');
            },
            escapeAttr(s) { return this.escapeHTML(s); },
            escapeJsArg(s) { return String(s ?? '').replace(/['"\\<>\n\r]/g, ''); },
            notify(msg, type) { notifications.push({ msg, type }); },
            render() {},
            getCurrentPhaseKey() { return 'I'; },
            getDeliverablePhase(k) {
                const d = (sandbox.DELIVERABLES_DEF || []).find(x => x.key === k);
                return d?.phase || 'I';
            },
            matchesClassFilter(co, cls) {
                if (!co) return false;
                const isT = Boolean(co.isTestCompany || co.classGroup === 'TEST');
                if (cls === 'ALL') return !isT;
                return (co.classGroup || 'A') === cls;
            },
            renderClassRadarBar() { return '<div id="radar-stub"></div>'; },
            renderAdminDash() { return ''; },
            renderAdminLaunchLicensePanel() { return ''; },
            renderFyqReceptionPanel() { return ''; },
            renderMktActionReceptionPanel() { return ''; },
            renderPressReleaseReceptionPanel() { return ''; },
            renderFlightVerificationPanel() { return ''; },
            renderAdminContracts() { return ''; },
            renderAdminHR() { return ''; }
        }
    };

    vm.createContext(sandbox);
    vm.runInContext(iconsCode, sandbox);
    vm.runInContext(configCode + '\nthis.DELIVERABLES_DEF = DELIVERABLES_DEF; this.RUBRIC_CONFIG = RUBRIC_CONFIG; this.PROJECT_PHASES_DEF = PROJECT_PHASES_DEF; this.GLOBAL_WEIGHTS = GLOBAL_WEIGHTS;', sandbox);
    vm.runInContext(docenteCoreCode, sandbox);
    vm.runInContext(docenteEvalCode, sandbox);

    return { sandbox, notifications, openedWindows };
}

test('Hoja de ruta docente: excluye TEST en ALL, respeta deliverableSchedule y detecta subsanación', () => {
    const { sandbox } = buildTeacherHarness({ role: 'FYQ' });
    const bdAll = sandbox.ui._getSubjectDeliverableBreakdown('FYQ', 'ALL');
    assert.equal(bdAll.companyCount, 1);
    assert.equal(bdAll.evalPendingCount, 1);
    assert.equal(bdAll.firstPendingCid, 'CO_A1');

    const prelim = bdAll.rows.find(r => r.key === 'preliminaryReport');
    assert.ok(prelim);
    assert.equal(prelim.deadlineFmt, '20/12/2026');
    assert.equal(prelim.pending, 1);
    assert.equal(prelim.resubmitted, 1);

    const bdTest = sandbox.ui._getSubjectDeliverableBreakdown('FYQ', 'TEST');
    assert.equal(bdTest.companyCount, 1);
    assert.equal(bdTest.firstPendingCid, 'CO_TEST');
});

test('Hoja de ruta docente: cubre LEN (Nota de prensa) e ING (sin Drive)', () => {
    const lenHarness = buildTeacherHarness({ role: 'LEN' });
    const lenBd = lenHarness.sandbox.ui._getSubjectDeliverableBreakdown('LEN', 'ALL');
    assert.equal(lenBd.evalPendingCount, 1);
    const prRow = lenBd.rows.find(r => r.key === 'lenPressRelease');
    assert.equal(prRow.pending, 1);

    const ingHarness = buildTeacherHarness({ role: 'ING' });
    const ingHtml = ingHarness.sandbox.ui.renderTeacherRoadmapCard({ customsPendingCount: 0 });
    assert.match(ingHtml, /Expresión Oral \(70%\)/);
    assert.match(ingHtml, /Corregir ahora \(1 pendiente\)/);

    const bioHarness = buildTeacherHarness({ role: 'BIO' });
    assert.equal(bioHarness.sandbox.ui.renderTeacherRoadmapCard({}), '');
});

test('Chuleta PDF A4: docente normal restringido a su materia, BIO bloqueado y Coordinación imprime 6 páginas', () => {
    const fyqH = buildTeacherHarness({ role: 'FYQ', isCoordinator: false });
    fyqH.sandbox.ui.printTeacherCheatSheetPDF('ALL');
    assert.equal(fyqH.openedWindows.length, 1);
    const fyqPages = (fyqH.openedWindows[0].html.match(/class="cheat-page"/g) || []).length;
    assert.equal(fyqPages, 1);
    assert.match(fyqH.openedWindows[0].html, /Física y Química \(FYQ\)/);
    assert.match(fyqH.openedWindows[0].html, /20\/12\/2026/);

    const bioH = buildTeacherHarness({ role: 'BIO', isCoordinator: false });
    bioH.sandbox.ui.printTeacherCheatSheetPDF('BIO');
    assert.equal(bioH.openedWindows.length, 0);
    assert.equal(bioH.notifications.length, 1);

    const coordH = buildTeacherHarness({ role: 'COORD_1', isCoordinator: true });
    coordH.sandbox.ui.printTeacherCheatSheetPDF('ALL');
    assert.equal(coordH.openedWindows.length, 1);
    const allPages = (coordH.openedWindows[0].html.match(/class="cheat-page"/g) || []).length;
    assert.equal(allPages, 6);
});

test('Navegación docente simplificada: agrupa opciones secundarias y mantiene Coordinación intacta', () => {
    const docH = buildTeacherHarness({ role: 'ECO', isCoordinator: false });
    const mount = { innerHTML: '', appendChild(node) { this._node = node; } };
    docH.sandbox.ui.viewAdmin(mount);
    assert.match(mount._node.innerHTML, /Evaluar<\/span>/);
    assert.match(mount._node.innerHTML, /<svg /);
    assert.match(mount._node.innerHTML, /Más<\/span>/);
    assert.doesNotMatch(mount._node.innerHTML, /Tu Hoja de Ruta Hoy/);
    assert.doesNotMatch(mount._node.innerHTML, /Copias de Seguridad/);

    const coordH = buildTeacherHarness({ role: 'COORD_1', isCoordinator: true });
    coordH.sandbox.ui.coordEvalView = 'ACTA';
    coordH.sandbox.ui.coordActaToolsMenuOpen = true;
    const evalHtml = coordH.sandbox.ui.renderAdminEval();
    assert.match(evalHtml, /Chuletas Claustro \(6 A4\)/);
});
