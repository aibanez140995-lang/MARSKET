import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';

function buildStudentNavHarness(userOverrides = {}) {
    const openedWindows = [];
    const notifications = [];
    const elements = {
        'nav-container': { innerHTML: '', children: [] },
        'student-nav-more-popover': {
            innerHTML: '',
            _hidden: true,
            classList: {
                add(c) { if (c === 'hidden') elements['student-nav-more-popover']._hidden = true; },
                remove(c) { if (c === 'hidden') elements['student-nav-more-popover']._hidden = false; },
                toggle(c, force) {
                    if (c === 'hidden') elements['student-nav-more-popover']._hidden = (force === undefined ? !elements['student-nav-more-popover']._hidden : Boolean(force));
                },
                contains(c) { return c === 'hidden' ? elements['student-nav-more-popover']._hidden : false; }
            }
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
        window: {
            __marsketDriveLiveBound: true,
            open() {
                const win = { html: '', document: { open() {}, write(s) { win.html += s; }, close() {} } };
                openedWindows.push(win);
                return win;
            }
        },
        document: {
            addEventListener() {},
            getElementById(id) { return elements[id] || null; },
            querySelectorAll() { return []; }
        },
        state: {
            user: { admin: false, isCoordinator: false, role: 'TECNICO', coId: 'CO_1', ...userOverrides },
            data: {
                companies: {
                    CO_1: { id: 'CO_1', name: 'Nova Rocket', classGroup: 'A', deliverables: {} }
                },
                config: {
                    phaseSchedule: {
                        I: { start: '2026-10-01', end: '2026-12-20' },
                        II: { start: '2026-12-21', end: '2027-02-20' },
                        III: { start: '2027-02-21', end: '2027-04-05' },
                        IV: { start: '2027-04-06', end: '2027-05-18' },
                        V: { start: '2027-05-19', end: '2027-05-19' }
                    }
                }
            },
            _parseMadridDateMs(str) { return Date.parse(str) || 0; }
        }
    };

    const iconsCode = fs.readFileSync('js/icons.js', 'utf8');
    const configCode = fs.readFileSync('js/config.js', 'utf8');
    const uiCoreCode = fs.readFileSync('js/ui-core.js', 'utf8');
    const authCode = fs.readFileSync('js/auth.js', 'utf8');

    vm.createContext(sandbox);
    vm.runInContext(iconsCode, sandbox);
    vm.runInContext(configCode + '\nthis.DELIVERABLES_DEF = DELIVERABLES_DEF; this.PROJECT_PHASES_DEF = PROJECT_PHASES_DEF;', sandbox);
    vm.runInContext(uiCoreCode + '\nthis.ui = ui;', sandbox);
    sandbox.ui.notify = (msg, type) => notifications.push({ msg, type });
    vm.runInContext(authCode + '\nthis.auth = auth;', sandbox);

    return { sandbox, elements, openedWindows, notifications };
}

test('getOfficialPhaseSchedule y getCurrentPhaseInfo leen config.phaseSchedule y usan fallback seguro', () => {
    const { sandbox } = buildStudentNavHarness();
    const sched = sandbox.ui.getOfficialPhaseSchedule();
    assert.equal(sched.I.start, '2026-10-01');
    assert.equal(sched.I.end, '2026-12-20');

    const info = sandbox.ui.getCurrentPhaseInfo();
    assert.ok(['I', 'II', 'III', 'IV', 'V'].includes(info.key));

    // Fecha determinista independiente del reloj actual del sistema
    const savedSched = { ...sandbox.state.data.config.phaseSchedule };
    sandbox.state.data.config.phaseSchedule.I = { start: '2020-01-01', end: '2099-12-31' };
    sandbox.state.data.config.phaseSchedule.II = { start: '2100-01-01', end: '2100-12-31' };
    sandbox.state.data.config.phaseSchedule.III = { start: '2101-01-01', end: '2101-12-31' };
    sandbox.state.data.config.phaseSchedule.IV = { start: '2102-01-01', end: '2102-12-31' };
    sandbox.state.data.config.phaseSchedule.V = { start: '2103-01-01', end: '2103-12-31' };
    const infoDet = sandbox.ui.getCurrentPhaseInfo();
    assert.equal(infoDet.key, 'I');
    assert.equal(infoDet.deadline, '31/12/2099 23:59');
    sandbox.state.data.config.phaseSchedule = savedSched;

    // Fallback si phaseSchedule es inválido (start > end)
    sandbox.state.data.config.phaseSchedule.I = { start: '2026-12-30', end: '2026-12-01' };
    const fallbackSched = sandbox.ui.getOfficialPhaseSchedule();
    assert.equal(fallbackSched.I.start, '2026-11-02');
    assert.equal(fallbackSched.I.end, '2026-12-15');
});

test('auth.buildNav(false): 3 pestañas fijas (incl. 🤝 Contratos), sin chuleta duplicada en ⋯ Más y Panel Auxiliar', () => {
    const { sandbox, elements } = buildStudentNavHarness({ role: 'TECNICO' });
    sandbox.auth.buildNav(false);

    const navHtml = elements['nav-container'].innerHTML;
    assert.match(navHtml, /data-tab-id="engineering"/);
    assert.match(navHtml, /data-tab-id="role_deliverables"/);
    assert.match(navHtml, /data-tab-id="contracts"/);
    assert.match(navHtml, /Contratos<\/span>/);
    assert.match(navHtml, /<svg /);
    assert.doesNotMatch(navHtml, /Mi Startup y Contratos/);
    assert.match(navHtml, /id="nav-btn-student-more"/);
    assert.doesNotMatch(navHtml, /data-tab-id="news"/);

    const popHtml = elements['student-nav-more-popover'].innerHTML;
    assert.match(popHtml, /data-student-more-tab="news"/);
    assert.match(popHtml, /Órbita\./);
    assert.match(popHtml, /data-student-more-tab="orders"/);
    assert.match(popHtml, /data-student-more-tab="resolutions"/);
    assert.doesNotMatch(popHtml, /Mi Chuleta de Rol/);
    assert.doesNotMatch(popHtml, /id="badge-news"/);

    const auxH = buildStudentNavHarness({ role: 'AUXILIAR', auxRoleDept: '' });
    auxH.sandbox.auth.buildNav(false);
    assert.match(auxH.elements['nav-container'].innerHTML, /Panel Auxiliar/);

    const uiCoreSrc = fs.readFileSync('js/ui-core.js', 'utf8');
    const showGuideIdx = uiCoreSrc.indexOf('showGuide(defaultRole = null)');
    assert.ok(showGuideIdx > 0, 'Debe existir ui.showGuide');
    assert.match(uiCoreSrc.slice(showGuideIdx, showGuideIdx + 8000), /printStudentRoleCheatSheetPDF/);
});

test('printStudentRoleCheatSheetPDF: alumno solo imprime su propio rol (1 pág.) y Coordinación imprime 5', () => {
    const studH = buildStudentNavHarness({ role: 'FINANZAS', admin: false, isCoordinator: false });
    studH.sandbox.ui.printStudentRoleCheatSheetPDF('ALL');
    assert.equal(studH.openedWindows.length, 1);
    assert.equal((studH.openedWindows[0].html.match(/class="cheat-page"/g) || []).length, 1);
    assert.match(studH.openedWindows[0].html, /Dirección Financiera/);
    assert.doesNotMatch(studH.openedWindows[0].html, /Departamento Técnico/);

    const coordH = buildStudentNavHarness({ role: 'COORD_1', admin: true, isCoordinator: true });
    coordH.sandbox.ui.printStudentRoleCheatSheetPDF('ALL');
    assert.equal(coordH.openedWindows.length, 1);
    assert.equal((coordH.openedWindows[0].html.match(/class="cheat-page"/g) || []).length, 5);
});

test('Contratos servidor PHP: phaseSchedule protegido para Coordinación y leído en getCurrentPhaseServer', () => {
    const indexPhp = fs.readFileSync('api/index.php', 'utf8');
    const gamifPhp = fs.readFileSync('api/gamification.php', 'utf8');
    assert.match(indexPhp, /array_key_exists\('phaseSchedule',\s*\$patch\)/);
    assert.match(indexPhp, /INVALID_PHASE_SCHEDULE/);
    assert.match(indexPhp, /phaseScheduleUpdatedAt/);
    assert.match(gamifPhp, /\$state\['config'\]\['phaseSchedule'\]/);
});
