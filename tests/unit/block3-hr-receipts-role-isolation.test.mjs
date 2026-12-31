import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createMarsketContext } from '../helpers/marsket-vm.mjs';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT_DIR = path.resolve(__dirname, '..', '..');

test('Bloque 3 (Contratos PHP): ETag por rol, sanitizeStateForClient con $viewerRole, myHrReceipts Pull-Only y WARN privateToRole', () => {
    const php = fs.readFileSync(path.join(ROOT_DIR, 'api', 'index.php'), 'utf8');

    // Helpers de rol y acuse Pull-Only
    assert.match(php, /function normalizeStudentRawRoleServer\(string \$role\): string/);
    assert.match(php, /function extractHrReporterRawRoleServer\(array \$report\): string/);
    assert.match(php, /function buildMyHrReceiptsServer\(array \$co, string \$viewerRole\): array/);
    assert.match(php, /function sanitizeStateForClient\(array \$state, bool \$includeContestDraft = false, bool \$includeTeacherPrivate = false, \?string \$viewerCompanyId = null, \?string \$viewerRole = null\): array/);

    // sanitizeStateForClient inyecta myHrReceipts solo para el propio rol y filtra privateToRole en notifications
    assert.match(php, /\$co\['myHrReceipts'\] = buildMyHrReceiptsServer\(\$co, \$viewerRoleNorm\);/);
    assert.match(php, /unset\(\$co\['inactivityReports'\]\);/);
    assert.match(php, /\$privRaw = trim\(\(string\)\(\$nItem\['privateToRole'\] \?\? ''\)\);/);

    // ETag diferenciado por rol en los 4 endpoints
    assert.match(php, /'student_' \. \$studentReaderCoId \. \(\$studentReaderRole !== '' \? \('_' \. \$studentReaderRole\) : ''\)/);
    assert.match(php, /'student_' \. \$studentCoId \. \(\$savedStuRole !== '' \? \('_' \. \$savedStuRole\) : ''\)/);
    assert.match(php, /'W\/"co-' \. \$cid \. \(\$verRoleTag !== '' \? \('-' \. \$verRoleTag\) : ''\)/);
    assert.match(php, /'W\/"co-' \. \$cid \. \(\$actRoleTag !== '' \? \('-' \. \$actRoleTag\) : ''\)/);

    // SUBMIT_HR_REPORT guarda reportingRawRole; WARN_HR_REPORT usa privateToRole + idempotencia + 409 si RESUELTO; RESOLVE_HR_REPORT idempotente
    assert.match(php, /'reportingRawRole'\s*=>\s*\$reportingRawRoleNorm/);
    assert.match(php, /HR_REPORT_ALREADY_RESOLVED/);
    assert.match(php, /pushCompanyNotificationServer\([\s\S]*?'warning',\s*\$now,\s*\['view'\s*=>\s*'role_deliverables',\s*'section'\s*=>\s*'deliverables'\],\s*\$targetRole\s*\)/);

    // POST /api/state elimina myHrReceipts entrante y protege privateToRole ajeno contra forja o descarte (sin confiar en $rawPayloadSnapshot)
    assert.match(php, /unset\(\$stripCo\['cardMetrics'\], \$stripCo\['myHrReceipts'\]\);/);
    assert.match(php, /\$protectedOtherPrivNotifIds\[\$sidStr\] = true;/);
    assert.match(php, /unset\(\$in\['privateToRole'\]\);/);
    assert.match(php, /\$stuRoleDismissGuard = normalizeStudentRawRoleServer\(\(string\)\(\$auth\['role'\] \?\? ''\)\);/);
    assert.match(php, /if \(\$ntfPriv !== '' && \$ntfPriv !== \$stuRoleDismissGuard\) continue;/);
    assert.match(php, /\$sPrivRole = is_scalar\(\$sItem\['privateToRole'\] \?\? null\)/);
    assert.match(php, /\$sRepRaw = is_scalar\(\$sItem\['reportingRawRole'\] \?\? null\)/);
    assert.match(php, /if \(!\$clientResetNewer && !empty\(\$sCo\['inactivityReports'\]\)/);
});

test('Bloque 3 (Goldfish Ronda 2): reset TEST limpia myHrReceipts, alumno no retiene inactivityReports, revokeSession purga memoria y fetchFromCloud respeta _sessionEpoch', async () => {
    const ctx = createMarsketContext();
    const { state } = ctx;

    // 1. Reset de empresa TEST con lTime > sTime no resucita myHrReceipts antiguos
    state.user = { admin: false, isVip: false, coId: 'sandbox_student', role: 'FINANZAS' };
    const mergedReset = state.mergeData(
        {
            version: 20,
            companies: {
                sandbox_student: {
                    id: 'sandbox_student',
                    isTestCompany: true,
                    classGroup: 'TEST',
                    resetAt: 5000,
                    updatedAt: 5000,
                    myHrReceipts: [],
                    inactivityReports: [],
                    notifications: []
                }
            }
        },
        {
            version: 19,
            companies: {
                sandbox_student: {
                    id: 'sandbox_student',
                    isTestCompany: true,
                    classGroup: 'TEST',
                    resetAt: 1000,
                    updatedAt: 9000,
                    myHrReceipts: [{ id: 'REP-OLD', reportedDept: 'CEO', status: 'PENDIENTE' }],
                    inactivityReports: [{ id: 'HR-LEAK', reportedDept: 'CEO' }],
                    notifications: []
                }
            }
        }
    );
    assert.deepEqual(Array.from(mergedReset.companies.sandbox_student.myHrReceipts || []), []);
    assert.deepEqual(Array.from(mergedReset.companies.sandbox_student.inactivityReports || []), []);

    // 2. revokeSession purga myHrReceipts, inactivityReports y privateToRole de memoria
    state.data = {
        companies: {
            astra: {
                id: 'astra',
                myHrReceipts: [{ id: 'REP-2', reportedDept: 'CEO', status: 'PENDIENTE' }],
                inactivityReports: [{ id: 'HR-2', reportedDept: 'CEO' }],
                notifications: [
                    { id: 'N-PRIV', role: 'TECNICO', privateToRole: 'TECNICO', message: 'Privado', read: false },
                    { id: 'N-PUB', role: 'ALL', message: 'Público', read: false }
                ]
            }
        }
    };
    state.revokeSession('');
    assert.equal(state.data.companies.astra.myHrReceipts, undefined);
    assert.equal(state.data.companies.astra.inactivityReports, undefined);
    assert.deepEqual(Array.from(state.data.companies.astra.notifications || []).map(n => n.id), ['N-PUB']);

    // 3. fetchFromCloud descarta respuesta rezagada si _sessionEpoch cambió en vuelo (carrera cross-role)
    state.user = { admin: false, isVip: false, coId: 'astra', role: 'TECNICO', authToken: 'tok-tec' };
    state.data.companies.astra.myHrReceipts = [];
    state.lastETag = 'W/"initial"';
    ctx.fetch = async () => {
        // Simula cambio de sesión/rol mientras la petición de AUXILIAR estaba en vuelo
        state.cancelPendingSyncQueues();
        return {
            ok: true,
            status: 200,
            headers: { get: () => 'W/"stale-aux-etag"' },
            json: async () => ({
                version: 99,
                companies: {
                    astra: {
                        id: 'astra',
                        updatedAt: Date.now(),
                        myHrReceipts: [{ id: 'REP-AUX-LEAK', reportedDept: 'TECNICO', status: 'PENDIENTE' }]
                    }
                }
            })
        };
    };
    const applied = await state.fetchFromCloud(true);
    assert.equal(applied, false);
    assert.notEqual(state.lastETag, 'W/"stale-aux-etag"');
    assert.deepEqual(Array.from(state.data.companies.astra.myHrReceipts || []), []);
});

test('Bloque 3 (Cliente Shared-PC): sanitizeForLocalStorage y mergeData nunca filtran ni resucitan privateToRole ni myHrReceipts', () => {
    const ctx = createMarsketContext();
    const { state } = ctx;

    // 1. sanitizeForLocalStorage elimina myHrReceipts y notificaciones privateToRole
    const dirty = {
        companies: {
            astra: {
                id: 'astra',
                myHrReceipts: [{ id: 'REP-1', reportedDept: 'CEO', status: 'PENDIENTE' }],
                notifications: [
                    { id: 'NOTIF-PUB-1', role: 'ALL', message: 'Aviso general', read: false },
                    { id: 'NOTIF-PRIV-1', role: 'TECNICO', privateToRole: 'TECNICO', message: 'Aviso confidencial', read: false }
                ]
            }
        }
    };
    const sanitized = state.sanitizeForLocalStorage(dirty);
    assert.equal(sanitized.companies.astra.myHrReceipts, undefined);
    assert.deepEqual(sanitized.companies.astra.notifications.map(n => n.id), ['NOTIF-PUB-1']);

    // 2. mergeData en PC compartido: Rol B (CEO) no rescata privateToRole de Rol A (TECNICO) ni hereda myHrReceipts locales
    state.user = { admin: false, isVip: false, coId: 'astra', role: 'CEO' };
    const localData = {
        version: 10,
        companies: {
            astra: {
                id: 'astra',
                updatedAt: 2000,
                myHrReceipts: [{ id: 'REP-LOCAL-LEAK', reportedDept: 'CEO', status: 'PENDIENTE' }],
                notifications: [
                    { id: 'NOTIF-PRIV-LEAK', role: 'TECNICO', privateToRole: 'TECNICO', message: 'Secreto', read: false, updatedAt: 2000 },
                    { id: 'NOTIF-PUB-1', role: 'ALL', message: 'Público', read: false, updatedAt: 1000 }
                ]
            }
        }
    };
    const serverData = {
        version: 11,
        companies: {
            astra: {
                id: 'astra',
                updatedAt: 1500,
                myHrReceipts: [],
                notifications: [
                    { id: 'NOTIF-PUB-1', role: 'ALL', message: 'Público', read: false, updatedAt: 1000 }
                ]
            }
        }
    };
    const merged = state.mergeData(serverData, localData);
    assert.deepEqual(Array.from(merged.companies.astra.myHrReceipts || []), []);
    assert.deepEqual(Array.from(merged.companies.astra.notifications || []).map(n => n.id), ['NOTIF-PUB-1']);

    // También cuando server es más reciente (localWinsOnTie = false)
    serverData.companies.astra.updatedAt = 3000;
    const merged2 = state.mergeData(serverData, localData);
    assert.deepEqual(Array.from(merged2.companies.astra.notifications || []).map(n => n.id), ['NOTIF-PUB-1']);
});

test('Bloque 3 (Filtros de Notificaciones + AUXILIAR): privateToRole TECNICO es invisible e indescartable para AUXILIAR vinculado y CEO', () => {
    const ctx = createMarsketContext();
    const { state, ui } = ctx;
    state.save = () => {};
    ui.render = () => {};
    ui.notify = () => {};

    const makeCo = () => ({
        id: 'astra',
        name: 'ASTRA',
        auxRoleDept: 'TECNICO',
        notifications: [
            { id: 'NOTIF-PRIV-T1', role: 'TECNICO', privateToRole: 'TECNICO', message: 'Aviso tutoría privado', type: 'warning', date: '25/12/2026', read: false },
            { id: 'NOTIF-PUB-T2', role: 'TECNICO', message: 'Aviso operativo compartido', type: 'info', date: '25/12/2026', read: false }
        ]
    });

    // 1. AUXILIAR vinculado a TECNICO: ve el operativo compartido, NUNCA el privateToRole TECNICO, y no puede descartarlo
    state.data.companies = { astra: makeCo() };
    state.user = { admin: false, isVip: false, coId: 'astra', role: 'AUXILIAR' };
    const auxHtml = ui.renderNotifications();
    assert.doesNotMatch(auxHtml, /Aviso tutoría privado/);
    assert.match(auxHtml, /Aviso operativo compartido/);
    const auxBar = ui.renderUnifiedAlertsBar(state.data.companies.astra);
    assert.match(auxBar, /1 aviso\b/);
    ui.dismissNotification('NOTIF-PRIV-T1');
    assert.equal(state.data.companies.astra.notifications[0].read, false, 'AUXILIAR no puede descartar privateToRole de TECNICO');
    ui.dismissAllRoleNotifications();
    assert.equal(state.data.companies.astra.notifications[0].read, false, 'dismissAllRoleNotifications del AUXILIAR no puede tocar privateToRole ajeno');

    // 2. CEO: tampoco ve ni descarta privateToRole TECNICO
    state.data.companies = { astra: makeCo() };
    state.user = { admin: false, isVip: false, coId: 'astra', role: 'CEO' };
    assert.equal(ui.renderNotifications(), '');
    ui.dismissNotification('NOTIF-PRIV-T1');
    assert.equal(state.data.companies.astra.notifications[0].read, false);

    // 3. TECNICO titular: sí ve ambos y sí puede descartar su propio privateToRole (como read=true, no readBy compartido)
    state.data.companies = { astra: makeCo() };
    state.user = { admin: false, isVip: false, coId: 'astra', role: 'TECNICO' };
    const tecHtml = ui.renderNotifications();
    assert.match(tecHtml, /Aviso tutoría privado/);
    ui.dismissNotification('NOTIF-PRIV-T1');
    assert.equal(state.data.companies.astra.notifications[0].read, true);
});

test('Bloque 3 (UI Pull-Only Buzón HR): bloque <details> neutro cerrado por defecto con 3 estados y doble velo', () => {
    const ctx = createMarsketContext();
    const { state, ui, document } = ctx;
    state.user = { admin: false, isVip: false, coId: 'astra', role: 'FINANZAS' };
    state.data.companies = {
        astra: {
            id: 'astra',
            name: 'ASTRA',
            balance: 1000,
            sanctions: [],
            votingMotions: [],
            executiveResolutions: [],
            meetingMinutes: [],
            orders: [],
            deliverables: {},
            myHrReceipts: [
                { id: 'REP-1', reportedDept: 'CEO', status: 'PENDIENTE', warnedAt: 0, resolvedAt: 0, date: '20/12/2026' },
                { id: 'REP-2', reportedDept: 'TECNICO', status: 'PENDIENTE', warnedAt: 1766600000000, resolvedAt: 0, date: '21/12/2026' },
                { id: 'REP-3', reportedDept: 'MARKETING', status: 'RESUELTO', warnedAt: 1766600000000, resolvedAt: 1766650000000, date: '22/12/2026' }
            ]
        }
    };
    ui.resolutionsSubTab = 'normas';
    const el = document.createElement('div');
    ui.viewResolutions(el);
    const html = (el.innerHTML || '') + (el.children || []).map(c => c.innerHTML || '').join('');

    assert.match(html, /Estado de comunicaciones con tutoría/);
    assert.match(html, /🔵 Recibido por el claustro/);
    assert.match(html, /🟡 En seguimiento por tutoría/);
    assert.match(html, /🟢 Cerrado por el claustro/);
    assert.match(html, /<svg [^>]*>[\s\S]*?<\/svg>\s*Ver detalle/);
    // Nunca fuerza open en el <details>
    assert.doesNotMatch(html, /<details[^>]*\bopen\b[^>]*>[\s\S]*?Estado de comunicaciones con tutoría/);

    // Verificar que todas las clases Tailwind usadas en el nuevo bloque están compiladas en css/tailwind.css
    const tw = fs.readFileSync(path.join(ROOT_DIR, 'css', 'tailwind.css'), 'utf8');
    for (const cls of ['bg-slate-950/70', 'bg-black/60', 'bg-emerald-950/40', 'bg-amber-950/40', 'bg-cyan-950/40', 'border-emerald-500/40', 'border-amber-500/40', 'border-cyan-500/40', 'min-h-[44px]']) {
        const escaped = cls.replace(/[.*+?^${}()|[\]\\/]/g, '\\$&').replace(/:/g, '\\\\:');
        assert.ok(
            tw.includes(cls.replace('/', '\\/').replace('[', '\\[').replace(']', '\\]')),
            `Clase Tailwind no compilada en css/tailwind.css: ${cls}`
        );
    }
});
