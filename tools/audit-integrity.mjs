// tools/audit-integrity.mjs
// Auditoría estática de integridad de MARS-KET 2.0 (v1.0.19)
// Genera un inventario completo de funcionalidad, valida referencias y detecta regresiones.

import fs from 'fs';
import path from 'path';
import vm from 'vm';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT = path.resolve(__dirname, '..');

const FILES = [
    'index.html',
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

// Cargar baseline opcional por variable de entorno, o usar la línea base validada embebida
const ENV_BASELINE_PATH = process.env.MARSKET_BASELINE_PATH ? path.resolve(process.env.MARSKET_BASELINE_PATH) : '';
let BASELINE_FUNCTIONS = null;

if (ENV_BASELINE_PATH && fs.existsSync(ENV_BASELINE_PATH)) {
    try {
        const raw = JSON.parse(fs.readFileSync(ENV_BASELINE_PATH, 'utf8'));
        if (raw && raw.definedFunctions) {
            BASELINE_FUNCTIONS = raw.definedFunctions;
        }
    } catch (e) {
        // Fallback a lista estática
    }
}

if (!BASELINE_FUNCTIONS) {
    BASELINE_FUNCTIONS = {
        ui: [
            "addCatalogItem", "addToCart", "approveMktCamp", "approveOrder", "calcRealtimeGrade",
            "checkLexicon", "closeModal", "closeOnboarding", "confirmAssignSponsor", "confirmBuyB2B",
            "confirmCart", "confirmConsumeMktAction", "confirmPublishB2B", "confirmRequestMktPackage",
            "confirmSellB2B", "createStartup", "deleteCatalogItem", "deleteStartup", "deleteSuggestion",
            "dismissNotification", "downloadFile", "downloadStateJSON", "executePhysicalOrder",
            "executeTieBreaker", "exportActaCSV", "exportCredentialsCSV", "finalizeDenyBrand",
            "finalizeRenameStartup", "forceCloudBackup", "generateHeroBanner", "getDeadlineStatus",
            "handleDeliverableLinkSubmit", "handleLogoUpload", "hasForbiddenWords", "modalAEEFine",
            "modalAssignSponsor", "modalBuyB2B", "modalChangelog", "modalCheckout", "modalConsumeMktAction",
            "modalCreateAuxRole", "modalMotion", "modalPublishB2B",
            "modalReportAI", "modalReportInactivity", "modalRequestMktPackage", "modalSellB2B",
            "modalSuggestion", "modalVirtualSpend", "navigate", "playLoginAnimation", "promptDenyBrand",
            "promptRenameStartup", "promptRequestNameChange", "promptTieBreaker", "pushNotification",
            "recordSecurityIncident", "regenerateCompanyCode", "rejectMktCamp",
            "removeFromCart", "render", "renderAdminBackups", "renderAdminCatalog", "renderAdminDash",
            "renderAdminEval", "renderAdminHR", "renderAdminSettings", "renderAdminStartups",
            "renderAdminTelemetry", "renderB2BMarket", "renderCatalog", "renderDocBadge",
            "renderDossierContent", "renderNotifications", "renderWorkflowTracker",
            "resolveAuxRoleRequest", "resolveB2BContract", "resolveBrandApproval", "resolveHRReport",
            "resolveMotion", "resolveNameChangeRequest", "resolveSecurityIncident", "restoreStateFromJSON",
            "saveBrandIdentityText", "saveGrade", "selectEvalCo",
            "setCronogramaSubjectFilter", "setupPwaBlackIcon", "showCompanyLogins",
            "showDossierTab", "showGuide", "showModal", "showWelcomeModal", "submitAEEFine",
            "submitAuxRole", "submitFlightTest",
            "submitInactivityReport", "submitMotion", "submitNameChangeRequest", "submitReportAI",
            "submitSuggestion", "teacherValidate", "toggleBomItem", "updateBadges",
            "updateCatalogPrice", "updateCompanyCode", "updateHUD", "updatePIN", "updateSuggestionStatus",
            "validateAIPrompt", "viewAILog", "viewAdmin", "viewBrand", "viewCart", "viewDossier",
            "viewEngineering", "viewFinance", "viewLogin", "viewMarket", "viewOrders", "viewResolutions", "viewTech",
            "voteMotion"
        ],
        state: [
            "addToLedger", "decodeSecret", "encodeSecret", "fetchFromCloud", "generateCompanyCode",
            "getCompanyCode", "getRolePin", "init", "mergeData", "migrate", "pushToCloud",
            "save", "saveLocalOnly", "setCompanyCode", "setRolePin"
        ],
        auth: [
            "activateTeacherLogin", "buildNav", "clear", "logout", "press",
            "resetCompanyStep", "updateDots", "updateRoleOptions", "validateCompanyCode", "verify"
        ],
        telemetry: ["log", "startSession"]
    };
}

const BOM_TEXT_EXTENSIONS = new Set([
    '.php', '.js', '.mjs', '.cjs', '.html', '.css', '.json', '.yml', '.yaml', '.md'
]);
const BOM_TEXT_BASENAMES = new Set(['.htaccess', '.gitignore']);
const BOM_IGNORED_DIRS = new Set(['.git', 'node_modules', 'data', 'scratch', 'test-results', 'assets']);

export function scanUtf8Bom(rootDir = ROOT) {
    const filesWithBom = [];
    let scannedFilesCount = 0;

    function inspectFile(fullPath) {
        scannedFilesCount++;
        try {
            const fd = fs.openSync(fullPath, 'r');
            try {
                const buf = Buffer.alloc(3);
                const bytesRead = fs.readSync(fd, buf, 0, 3, 0);
                if (bytesRead === 3 && buf[0] === 0xEF && buf[1] === 0xBB && buf[2] === 0xBF) {
                    filesWithBom.push(path.relative(rootDir, fullPath).replace(/\\/g, '/'));
                }
            } finally {
                fs.closeSync(fd);
            }
        } catch (e) {
            // Ignorar archivos inaccesibles
        }
    }

    function walk(dir) {
        let entries;
        try {
            entries = fs.readdirSync(dir, { withFileTypes: true });
        } catch (e) {
            return;
        }
        for (const entry of entries) {
            if (entry.isSymbolicLink()) continue;
            const fullPath = path.join(dir, entry.name);
            if (entry.isDirectory()) {
                if (BOM_IGNORED_DIRS.has(entry.name)) {
                    // Excepción crítica CDMON: data/.htaccess se despliega a Apache aunque data/ contenga SQLite
                    if (entry.name === 'data') {
                        const dataHtaccess = path.join(fullPath, '.htaccess');
                        try {
                            if (fs.existsSync(dataHtaccess) && fs.lstatSync(dataHtaccess).isFile()) {
                                inspectFile(dataHtaccess);
                            }
                        } catch (e) {}
                    }
                    continue;
                }
                walk(fullPath);
                continue;
            }
            if (!entry.isFile()) continue;
            const ext = path.extname(entry.name).toLowerCase();
            if (!BOM_TEXT_EXTENSIONS.has(ext) && !BOM_TEXT_BASENAMES.has(entry.name)) continue;
            inspectFile(fullPath);
        }
    }

    walk(rootDir);
    filesWithBom.sort();
    return { scannedFilesCount, filesWithBom };
}

export function runAudit() {
    const report = {
        timestamp: new Date().toISOString(),
        version: '1.0.19b',
        files: {},
        definedFunctions: { ui: [], state: [], auth: [], telemetry: [], dev: [], gamification: [] },
        calledFunctions: { ui: [], state: [], auth: [], telemetry: [], dev: [], gamification: [] },
        brokenReferences: [],
        handlers: { total: 0, broken: [], list: [] },
        tabMap: {
            roles: {
                CEO: { primary: 'dashboard', render: 'ui.viewDashboard', tabs: ['dashboard', 'contracts', 'orders', 'resolutions', 'role_deliverables', 'news'] },
                TECNICO: { primary: 'engineering', render: 'ui.viewEngineering', tabs: ['engineering', 'contracts', 'orders', 'resolutions', 'role_deliverables', 'news'] },
                FINANZAS: { primary: 'finance', render: 'ui.viewFinance', tabs: ['finance', 'contracts', 'orders', 'resolutions', 'role_deliverables', 'news'] },
                MARKETING: { primary: 'brand', render: 'ui.viewBrand', tabs: ['brand', 'contracts', 'orders', 'resolutions', 'role_deliverables', 'news'] },
                OPERACIONES_IA: { primary: 'cart', render: 'ui.viewCart', tabs: ['cart', 'contracts', 'orders', 'resolutions', 'role_deliverables', 'news'] },
                AUXILIAR: { primary: 'dashboard', render: 'ui.viewDashboard', tabs: ['dashboard', 'contracts', 'orders', 'resolutions', 'role_deliverables', 'news'] },
                DOCENTE: { primary: 'admin', render: 'ui.viewAdmin', tabs: ['admin', 'market', 'dossier', 'news'] }
            },
            adminTabs: {
                dash: 'ui.renderAdminDash()',
                eval: 'ui.renderAdminEval()',
                contracts: 'ui.renderAdminContracts()',
                contest: 'ui.renderAdminContest()',
                startups: 'ui.renderAdminStartups()',
                telemetry: 'ui.renderAdminTelemetry()',
                hr: 'ui.renderAdminHR()',
                catalog: 'ui.renderAdminCatalog()',
                settings: 'ui.renderAdminSettings()',
                backups: 'ui.renderAdminBackups()'
            }
        },
        idAudit: {
            duplicateStaticIds: [],
            missingReferencedIds: [],
            totalStaticIds: 0,
            totalReferencedIds: 0
        },
        regressionsVsBaseline: [],
        summary: {
            brokenReferencesCount: 0,
            missingHandlersCount: 0,
            regressionsCount: 0,
            duplicateIdsCount: 0,
            missingReferencedIdsCount: 0,
            status: 'PENDING'
        }
    };

    let allCode = '';
    const fileContents = {};

    for (const file of FILES) {
        const fullPath = path.join(ROOT, file);
        if (!fs.existsSync(fullPath)) {
            report.regressionsVsBaseline.push(`ARCHIVO FALTANTE: ${file}`);
            continue;
        }
        const content = fs.readFileSync(fullPath, 'utf8');
        fileContents[file] = content;
        const lineCount = content.split(/\r?\n/).length;
        const byteCount = Buffer.byteLength(content, 'utf8');
        report.files[file] = { lines: lineCount, bytes: byteCount };
        allCode += `\n// --- FILE: ${file} ---\n` + content;
    }

    // 1. EVALUAR DEFINICIONES EN ENTORNO VM AISLADO
    const sandbox = {
        window: { addEventListener: () => {} },
        document: {
            getElementById: () => null,
            querySelector: () => null,
            querySelectorAll: () => []
        },
        localStorage: { getItem: () => null, setItem: () => {}, removeItem: () => {} },
        sessionStorage: { getItem: () => null, setItem: () => {} },
        fetch: async () => ({ ok: true, json: async () => ({}) }),
        setInterval: () => {},
        setTimeout: () => {},
        clearTimeout: () => {},
        alert: () => {},
        confirm: () => true,
        prompt: () => '',
        console,
        Date, Math, JSON, Object, Array, String, Number, Boolean, RegExp, Set, Map, Error, URL, Blob,
        FileReader: class {},
        btoa: str => Buffer.from(str, 'binary').toString('base64'),
        atob: b64 => Buffer.from(b64, 'base64').toString('binary')
    };
    vm.createContext(sandbox);

    // Ejecutar archivos JS en orden
    const jsFiles = FILES.filter(f => f.startsWith('js/'));
    for (const f of jsFiles) {
        const content = fileContents[f];
        // Reemplazar const al nivel superior con var para adjuntarse al sandbox
        const modContent = content.replace(
            /^const (state|telemetry|auth|dev|ui|gamification|APP_VERSION|REGULATORY_AGENCIES|GLOBAL_WEIGHTS|RUBRIC_CONFIG|DELIVERABLES_DEF|MARKETING_PACKAGES|FORBIDDEN_WORDS|APP_CHANGELOG|DEFAULT_DEADLINES|INITIAL_DATA|MASTER_TEACHER_DIGESTS|ACHIEVEMENTS_DEF|FEATURE_FLAGS_DEFAULT|FLIGHT_QUOTAS_DEF|DEFAULT_LEAGUE_WEIGHTS)\b/gm,
            'var $1'
        );
        try {
            vm.runInContext(modContent, sandbox, { filename: f });
        } catch (err) {
            report.regressionsVsBaseline.push(`ERROR EVALUANDO ${f}: ${err.message}`);
        }
    }

    for (const objName of ['ui', 'state', 'auth', 'telemetry', 'dev', 'gamification']) {
        if (sandbox[objName]) {
            report.definedFunctions[objName] = Object.keys(sandbox[objName])
                .filter(k => typeof sandbox[objName][k] === 'function')
                .sort();
        }
    }

    // 2. EXTRAER LLAMADAS A FUNCIONES (ui.X, state.X, auth.X, telemetry.X, dev.X, gamification.X, this.X)
    const callRegex = /\b(ui|state|auth|telemetry|dev|gamification)\.([a-zA-Z0-9_]+)\s*\(/g;
    let cm;
    const calledSet = { ui: new Set(), state: new Set(), auth: new Set(), telemetry: new Set(), dev: new Set(), gamification: new Set() };
    while ((cm = callRegex.exec(allCode)) !== null) {
        calledSet[cm[1]].add(cm[2]);
    }

    // Métodos nativos de JS para no confundir con métodos custom
    const standardJSBuiltins = new Set([
        'split', 'replace', 'trim', 'toLowerCase', 'toUpperCase', 'indexOf', 'includes',
        'substring', 'slice', 'padStart', 'padEnd', 'startsWith', 'endsWith', 'match',
        'filter', 'map', 'forEach', 'reduce', 'find', 'some', 'every', 'sort', 'concat',
        'push', 'pop', 'shift', 'unshift', 'join', 'reverse', 'has', 'add', 'delete',
        'get', 'set', 'clear', 'keys', 'values', 'entries', 'then', 'catch', 'finally',
        'addEventListener', 'removeEventListener', 'parentElement', 'closest', 'querySelector',
        'querySelectorAll', 'getElementById', 'getAttribute', 'setAttribute', 'removeAttribute',
        'classList', 'style', 'focus', 'blur', 'click', 'submit', 'reset', 'scrollIntoView', 'toString', 'valueOf',
        'normalize', 'charCodeAt', 'fromCharCode'
    ]);

    for (const f of FILES) {
        if (f.startsWith('js/ui-') || f === 'js/ui-core.js') {
            const content = fileContents[f];
            const thisRegex = /\bthis\.([a-zA-Z0-9_]+)\s*\(/g;
            let tm;
            while ((tm = thisRegex.exec(content)) !== null) {
                if (!standardJSBuiltins.has(tm[1])) {
                    calledSet.ui.add(tm[1]);
                }
            }
        } else if (f === 'js/state.js') {
            const content = fileContents[f];
            const thisRegex = /\bthis\.([a-zA-Z0-9_]+)\s*\(/g;
            let tm;
            while ((tm = thisRegex.exec(content)) !== null) {
                if (!standardJSBuiltins.has(tm[1])) {
                    calledSet.state.add(tm[1]);
                }
            }
        }
    }

    for (const k of Object.keys(calledSet)) {
        report.calledFunctions[k] = [...calledSet[k]].sort();
    }

    // Verificar referencias rotas
    for (const objName of ['ui', 'state', 'auth', 'telemetry', 'dev', 'gamification']) {
        const defSet = new Set(report.definedFunctions[objName] || []);
        for (const fn of report.calledFunctions[objName]) {
            if (!defSet.has(fn)) {
                report.brokenReferences.push(`${objName}.${fn}()`);
            }
        }
    }

    // 3. INVENTARIO DE EVENT HANDLERS INLINE Y VALIDACIÓN DE DESTINO
    const handlerRegex = /\b(onclick|onchange|oninput|onkeydown|onsubmit)="([^"]+)"/g;
    for (const f of FILES) {
        const content = fileContents[f];
        let hm;
        while ((hm = handlerRegex.exec(content)) !== null) {
            report.handlers.total++;
            const attr = hm[1];
            const target = hm[2];
            report.handlers.list.push({ file: f, attr, target });

            // Extraer llamadas en el handler: ej. ui.foo(...), auth.bar(...)
            const targetCallRegex = /\b(ui|state|auth|telemetry|dev|gamification)\.([a-zA-Z0-9_]+)\s*\(/g;
            let tcm;
            while ((tcm = targetCallRegex.exec(target)) !== null) {
                const targetObj = tcm[1];
                const targetFn = tcm[2];
                const defSet = new Set(report.definedFunctions[targetObj]);
                if (!defSet.has(targetFn)) {
                    report.handlers.broken.push({
                        file: f,
                        attr,
                        call: `${targetObj}.${targetFn}()`,
                        target
                    });
                }
            }
        }
    }

    // 3b. VALIDACIÓN DE DESPLIEGUE CDMON (sw.js STATIC_ASSETS, gamification.php, assets, medallas y versiones)
    const swPath = path.join(ROOT, 'sw.js');
    const deployPath = path.join(ROOT, 'tools/deploy-cdmon.mjs');
    if (fs.existsSync(swPath) && fs.existsSync(deployPath)) {
        const swContent = fs.readFileSync(swPath, 'utf8');
        const deployContent = fs.readFileSync(deployPath, 'utf8');
        const swAssetRegex = /['"]\.\/((?:js|css)\/[^'"?]+)(?:\?[^'"]*)?['"]/g;
        let swMatch;
        while ((swMatch = swAssetRegex.exec(swContent)) !== null) {
            const relAsset = swMatch[1];
            const inDeployRegex = new RegExp(`['"]${relAsset.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}['"]`);
            if (!inDeployRegex.test(deployContent)) {
                report.brokenReferences.push(`DEPLOY_OMISSION: ${relAsset} (presente en sw.js pero ausente en tools/deploy-cdmon.mjs)`);
            }
        }
        if (!/['"]api\/gamification\.php['"]/.test(deployContent) || !fs.existsSync(path.join(ROOT, 'api/gamification.php'))) {
            report.brokenReferences.push('DEPLOY_OMISSION: api/gamification.php faltante en disco o en tools/deploy-cdmon.mjs');
        }
        if (!/['"]api\/contracts\.php['"]/.test(deployContent) || !fs.existsSync(path.join(ROOT, 'api/contracts.php'))) {
            report.brokenReferences.push('DEPLOY_OMISSION: api/contracts.php faltante en disco o en tools/deploy-cdmon.mjs');
        }
        if (!/['"]api\/peer_eval\.php['"]/.test(deployContent) || !fs.existsSync(path.join(ROOT, 'api/peer_eval.php'))) {
            report.brokenReferences.push('DEPLOY_OMISSION: api/peer_eval.php faltante en disco o en tools/deploy-cdmon.mjs');
        }
        if (!/['"]api\/stock_market\.php['"]/.test(deployContent) || !fs.existsSync(path.join(ROOT, 'api/stock_market.php'))) {
            report.brokenReferences.push('DEPLOY_OMISSION: api/stock_market.php faltante en disco o en tools/deploy-cdmon.mjs');
        }
        for (const dirRel of ['assets/cards', 'assets/medals']) {
            const fullDir = path.join(ROOT, dirRel);
            if (fs.existsSync(fullDir)) {
                for (const fname of fs.readdirSync(fullDir)) {
                    const assetRel = `${dirRel}/${fname}`;
                    const inDeployRegex = new RegExp(`['"]${assetRel.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}['"]`);
                    if (!inDeployRegex.test(deployContent)) {
                        report.brokenReferences.push(`DEPLOY_OMISSION: ${assetRel} (presente en disco pero ausente en tools/deploy-cdmon.mjs)`);
                    }
                }
            }
        }

        // 3c. PARIDAD DE 47 MEDALLAS (js/config.js <-> api/gamification.php <-> disco)
        const cfgContent = fileContents['js/config.js'] || '';
        const jsMedalIcons = [];
        const jsCodes = new Set();
        const jsMedalRegex = /\{\s*code:\s*['"]([A-Z0-9_]+)['"][^}]*?icon:\s*['"]([^'"]+)['"]/g;
        let jm;
        while ((jm = jsMedalRegex.exec(cfgContent)) !== null) {
            jsCodes.add(jm[1]);
            jsMedalIcons.push({ code: jm[1], icon: jm[2] });
        }
        for (const { code, icon } of jsMedalIcons) {
            if (!fs.existsSync(path.join(ROOT, icon))) {
                report.brokenReferences.push(`MISSING_MEDAL_ICON: ${icon} (${code})`);
            }
            const inDeployRegex = new RegExp(`['"]${icon.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}['"]`);
            if (!inDeployRegex.test(deployContent)) {
                report.brokenReferences.push(`DEPLOY_OMISSION: ${icon} (${code}) ausente en tools/deploy-cdmon.mjs`);
            }
        }
        const phpGamPath = path.join(ROOT, 'api/gamification.php');
        if (fs.existsSync(phpGamPath)) {
            const phpGamContent = fs.readFileSync(phpGamPath, 'utf8');
            const phpCodes = new Set();
            const phpMedalRegex = /'([A-Z]{3}_\d{2})'\s*=>\s*\['name'/g;
            let pm;
            while ((pm = phpMedalRegex.exec(phpGamContent)) !== null) {
                phpCodes.add(pm[1]);
            }
            for (const c of jsCodes) {
                if (!phpCodes.has(c)) report.brokenReferences.push(`MEDAL_DRIFT_PHP_MISSING: ${c}`);
            }
            for (const c of phpCodes) {
                if (!jsCodes.has(c)) report.brokenReferences.push(`MEDAL_DRIFT_JS_MISSING: ${c}`);
            }
            if (jsCodes.size !== 47 || phpCodes.size !== 47) {
                report.brokenReferences.push(`MEDAL_COUNT_MISMATCH: JS=${jsCodes.size}, PHP=${phpCodes.size}`);
            }
        }

        // 3d. PARIDAD DE VERSIÓN EN LOS 5 ARCHIVOS
        const appVerMatch = cfgContent.match(/const APP_VERSION\s*=\s*["']([^"']+)["']/);
        if (appVerMatch) {
            const v = appVerMatch[1];
            const idxHtml = fileContents['index.html'] || '';
            const htaccess = fs.existsSync(path.join(ROOT, '.htaccess')) ? fs.readFileSync(path.join(ROOT, '.htaccess'), 'utf8') : '';
            const apiIdx = fs.existsSync(path.join(ROOT, 'api/index.php')) ? fs.readFileSync(path.join(ROOT, 'api/index.php'), 'utf8') : '';
            if (!idxHtml.includes(`v${v}`)) report.brokenReferences.push(`VERSION_MISMATCH: index.html no contiene v${v}`);
            if (!swContent.includes(`marsket-cache-v${v}`)) report.brokenReferences.push(`VERSION_MISMATCH: sw.js CACHE_NAME no es marsket-cache-v${v}`);
            if (!htaccess.includes(`v${v}`)) report.brokenReferences.push(`VERSION_MISMATCH: .htaccess no contiene v${v}`);
            if (!apiIdx.includes(`v${v}`)) report.brokenReferences.push(`VERSION_MISMATCH: api/index.php no contiene v${v}`);
        }
    }

    // 4. AUDITORÍA DE IDs (DUPLICADOS Y REFERENCIADOS QUE NO EXISTEN)
    const definedIdsMap = new Map();
    const referencedIds = new Set();

    // Extraer IDs de index.html
    const indexHtml = fileContents['index.html'] || '';
    const idHtmlRegex = /\bid=["']([^"']+)["']/g;
    let im;
    const staticIndexIds = new Set();
    while ((im = idHtmlRegex.exec(indexHtml)) !== null) {
        const id = im[1];
        if (staticIndexIds.has(id)) {
            report.idAudit.duplicateStaticIds.push(id);
        }
        staticIndexIds.add(id);
        if (!definedIdsMap.has(id)) definedIdsMap.set(id, []);
        definedIdsMap.get(id).push('index.html');
    }
    report.idAudit.totalStaticIds = staticIndexIds.size;

    // Extraer IDs en plantillas JS (tanto literales como badges dinámicos)
    for (const f of FILES) {
        if (f.endsWith('.js')) {
            const content = fileContents[f];
            let jm;
            while ((jm = idHtmlRegex.exec(content)) !== null) {
                const id = jm[1];
                if (!id.includes('${')) {
                    if (!definedIdsMap.has(id)) definedIdsMap.set(id, []);
                    definedIdsMap.get(id).push(f);
                }
            }
            // Registrar badges de pestañas tácticas definidos en js/auth.js
            const badgeRegex = /badge:\s*['"]([a-zA-Z0-9_\-]+)['"]/g;
            let bm;
            while ((bm = badgeRegex.exec(content)) !== null) {
                const badgeId = bm[1];
                if (!definedIdsMap.has(badgeId)) definedIdsMap.set(badgeId, []);
                definedIdsMap.get(badgeId).push(f);
            }
        }
    }

    // Extraer IDs referenciados mediante getElementById y querySelector
    const getElRegex = /getElementById\(\s*['"]([a-zA-Z0-9_\-]+)['"]\s*\)/g;
    const queryElRegex = /querySelector(?:All)?\(\s*['"]#([a-zA-Z0-9_\-]+)['"]\s*\)/g;

    for (const f of FILES) {
        const content = fileContents[f];
        let gm;
        while ((gm = getElRegex.exec(content)) !== null) {
            referencedIds.add(gm[1]);
        }
        while ((gm = queryElRegex.exec(content)) !== null) {
            referencedIds.add(gm[1]);
        }
    }
    report.idAudit.totalReferencedIds = referencedIds.size;

    // Verificar si algún ID referenciado no existe en index.html ni en plantillas
    for (const refId of referencedIds) {
        if (!definedIdsMap.has(refId)) {
            const isDynamicPrefix = ['dl-', 'price-', 'val-price-', 'bom-', 'rubric-', 'sugg-', 'grade-'].some(p => refId.startsWith(p));
            if (!isDynamicPrefix) {
                report.idAudit.missingReferencedIds.push(refId);
            }
        }
    }

    // 5. REGRESIONES RESPECTO AL BASELINE DE FUNCIONES
    for (const [objName, fnList] of Object.entries(BASELINE_FUNCTIONS)) {
        const curSet = new Set(report.definedFunctions[objName] || []);
        for (const expectedFn of fnList) {
            if (!curSet.has(expectedFn)) {
                report.regressionsVsBaseline.push(`FUNCIÓN PERDIDA RESPECTO A BASELINE: ${objName}.${expectedFn}()`);
            }
        }
    }

    // 5B. AUDITORÍA DE UTF-8 BOM (evita HTTP 500 en Apache/CDMON)
    report.bomAudit = scanUtf8Bom(ROOT);

    // 6. RESUMEN Y CRITERIO DE ACEPTACIÓN
    report.summary.brokenReferencesCount = report.brokenReferences.length;
    report.summary.missingHandlersCount = report.handlers.broken.length;
    report.summary.regressionsCount = report.regressionsVsBaseline.length;
    report.summary.duplicateIdsCount = report.idAudit.duplicateStaticIds.length;
    report.summary.missingReferencedIdsCount = report.idAudit.missingReferencedIds.length;
    report.summary.bomFilesCount = report.bomAudit.filesWithBom.length;

    const isSuccess = (
        report.summary.brokenReferencesCount === 0 &&
        report.summary.missingHandlersCount === 0 &&
        report.summary.regressionsCount === 0 &&
        report.summary.duplicateIdsCount === 0 &&
        report.summary.missingReferencedIdsCount === 0 &&
        report.summary.bomFilesCount === 0
    );

    report.summary.status = isSuccess ? 'PASS' : 'FAIL';

    return report;
}

function resolveRealPathSafe(p) {
    try {
        return fs.realpathSync(p);
    } catch (e) {
        return path.resolve(p);
    }
}

const isDirectExecution = Boolean(
    process.argv[1] && resolveRealPathSafe(process.argv[1]) === resolveRealPathSafe(__filename)
);
if (isDirectExecution) {
    const audit = runAudit();
    console.log(JSON.stringify(audit, null, 2));

    if (audit.summary.status !== 'PASS') {
        process.exitCode = 1;
    }
}
