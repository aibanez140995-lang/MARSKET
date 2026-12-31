// tools/deploy-cdmon.mjs
import { execFileSync } from 'child_process';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const BASE_REMOTE = '/web';
const CURL_BIN = process.platform === 'win32' ? 'curl.exe' : 'curl';

export const filesToUpload = [
    // Assets & Static
    'logo.png',
    'logo.jpg',
    'loaderio-e04fe1e017d5e583689533102b7d015a.txt',
    'loaderio-e04fe1e017d5e583689533102b7d015a.html',
    'assets/cards/card-t1-back.webp',
    'assets/cards/card-t1-front.webp',
    'assets/cards/card-t2-back.webp',
    'assets/cards/card-t2-front.webp',
    'assets/cards/card-t3-back.webp',
    'assets/cards/card-t3-front.webp',
    'assets/cards/card-t4-back.webp',
    'assets/cards/card-t4-front.webp',
    'assets/medals/CEO_01.svg',
    'assets/medals/CEO_02.svg',
    'assets/medals/CEO_03.svg',
    'assets/medals/CEO_04.svg',
    'assets/medals/EXC_01.webp',
    'assets/medals/EXC_02.webp',
    'assets/medals/EXC_03.webp',
    'assets/medals/EXC_04.webp',
    'assets/medals/EXC_05.webp',
    'assets/medals/EXC_06.jpg',
    'assets/medals/EXC_07.jpg',
    'assets/medals/FIN_01.svg',
    'assets/medals/FIN_02.svg',
    'assets/medals/FIN_03.svg',
    'assets/medals/FIN_04.svg',
    'assets/medals/GLB_01.svg',
    'assets/medals/GLB_02.svg',
    'assets/medals/GLB_03.svg',
    'assets/medals/GLB_04.svg',
    'assets/medals/GLB_05.webp',
    'assets/medals/GLB_06.svg',
    'assets/medals/GLB_07.svg',
    'assets/medals/GLB_08.svg',
    'assets/medals/GLB_09.webp',
    'assets/medals/GLB_10.svg',
    'assets/medals/GLB_11.svg',
    'assets/medals/GLB_12.webp',
    'assets/medals/GLB_13.webp',
    'assets/medals/MKT_01.svg',
    'assets/medals/MKT_02.svg',
    'assets/medals/MKT_03.svg',
    'assets/medals/MKT_04.svg',
    'assets/medals/MKT_05.svg',
    'assets/medals/OPS_01.svg',
    'assets/medals/OPS_02.svg',
    'assets/medals/OPS_03.svg',
    'assets/medals/OPS_04.svg',
    'assets/medals/SEC_01.webp',
    'assets/medals/SEC_02.webp',
    'assets/medals/SEC_03.webp',
    'assets/medals/SEC_04.webp',
    'assets/medals/SEC_05.webp',
    'assets/medals/SEC_06.webp',
    'assets/medals/SECRET_LOCKED.svg',
    'assets/medals/TEC_01.svg',
    'assets/medals/TEC_02.svg',
    'assets/medals/TEC_03.svg',
    'assets/medals/TEC_04.svg',
    'assets/logo-marsket-3.jpg',

    // API & Data
    'api/db.php',
    'api/gamification.php',
    'api/contracts.php',
    'api/peer_eval.php',
    'api/stock_market.php',
    'api/index.php',
    'data/.htaccess',

    // CSS
    'css/tailwind.css',
    'css/theme-day.css',
    'css/v3-hyperion.css',
    'css/input.css',
    'css/fonts/orbitron.woff2',
    'css/fonts/newsreader-latin-400-normal.woff2',
    'css/fonts/newsreader-latin-700-normal.woff2',
    'css/fonts/newsreader-latin-400-italic.woff2',

    // JS (subidos ANTES que index.html y sw.js para evitar condiciones de carrera en caché)
    'js/lexicon-data.js',
    'js/icons.js',
    'js/auth.js',
    'js/config.js',
    'js/state.js',
    'js/gamification.js',
    'js/ui-core.js',
    'js/ui-docente-core.js',
    'js/ui-docente-eval.js',
    'js/ui-docente-management.js',
    'js/ui-docente-contest.js',
    'js/ui-empresa-core.js',
    'js/ui-orbita.js',
    'js/ui-print-newspaper.js',
    'js/ui-empresa-finance.js',
    'js/ui-empresa-gov-brand.js',
    'js/ui-stock-market.js',
    'js/ui-empresa-market.js',
    'js/ui-empresa-ops.js',
    'js/ui-empresa-tech.js',

    // Entrypoints y Service Worker SIEMPRE AL FINAL (sw.js al final del todo para no activar caché antes de subir index.html)
    'manifest.json',
    '.htaccess',
    'index.html',
    'sw.js'
];

function escapeCurlConfigValue(val) {
    const str = String(val ?? '');
    if (/[\x00-\x1f\x7f]/.test(str)) {
        throw new Error('Credenciales FTP contienen caracteres de control no permitidos.');
    }
    return str.replace(/\\/g, '\\\\').replace(/"/g, '\\"');
}

function validateSafeRelPath(relPath) {
    const clean = String(relPath ?? '').replace(/\\/g, '/').trim();
    if (!clean || clean === '-' || clean.startsWith('/') || clean.startsWith('-') || /(?:^|\/)\.\.(?:\/|$)/.test(clean)) {
        throw new Error(`Ruta relativa de despliegue inválida: ${relPath}`);
    }
    if (/[\x00-\x1f\x7f?#{}[\]]/.test(clean)) {
        throw new Error(`Ruta relativa de despliegue contiene caracteres no permitidos: ${relPath}`);
    }
    return clean;
}

export function isFtpTlsEnabled(rawValue) {
    const norm = String(rawValue ?? '').trim().toLowerCase();
    return norm === '1' || norm === 'true' || norm === 'required' || norm === 'on';
}

export function buildCurlDeployInvocation({ relPath, ftpHost, ftpUser, ftpPass, ftpTls = false, baseRemote = BASE_REMOTE }) {
    const cleanHost = String(ftpHost ?? '').trim();
    if (!cleanHost || !/^[a-zA-Z0-9.-]+(?::\d{1,5})?$/.test(cleanHost)) {
        throw new Error('FTP_HOST inválido.');
    }
    const rawUser = String(ftpUser ?? '');
    if (rawUser.includes(':')) {
        throw new Error('FTP_USER no puede contener el carácter ":".');
    }
    const cleanUser = escapeCurlConfigValue(rawUser);
    const cleanPass = escapeCurlConfigValue(ftpPass);
    if (!cleanUser || !cleanPass) {
        throw new Error('FTP_USER y FTP_PASS son obligatorios.');
    }
    const safeRelPath = validateSafeRelPath(relPath);
    const cleanBase = String(baseRemote ?? '').replace(/\/+$/, '');
    if (!cleanBase.startsWith('/') || /(?:^|\/)\.\.(?:\/|$)/.test(cleanBase) || /[\x00-\x1f\x7f?#{}[\]\s]/.test(cleanBase)) {
        throw new Error('baseRemote inválido.');
    }
    const remoteTarget = `${cleanBase}/${safeRelPath}`;
    const args = [
        '-sS',
        '--fail',
        '--globoff',
        '--connect-timeout', '20',
        '--max-time', '60',
        '--ftp-create-dirs'
    ];
    if (ftpTls) {
        // FTPS explícito estricto (AUTH TLS sobre puerto 21; nunca deshabilitar verificación CA)
        args.push('--ssl-reqd');
    }
    args.push('-K', '-', '-T', safeRelPath, `ftp://${cleanHost}${remoteTarget}`);
    const stdinConfig = `user = "${cleanUser}:${cleanPass}"\n`;
    return { args, stdinConfig, remoteTarget };
}

function redactSecret(text, secret) {
    const out = String(text ?? '');
    if (!secret) return out;
    return out.split(String(secret)).join('***');
}

function runDeploy() {
    // Credenciales por variables de entorno (en GitHub: Settings > Secrets > Actions).
    const FTP_HOST = process.env.FTP_HOST;
    const FTP_USER = process.env.FTP_USER;
    const FTP_PASS = process.env.FTP_PASS;
    const FTP_TLS = isFtpTlsEnabled(process.env.FTP_TLS);
    const FTP_REMOTE_DIR = (process.env.FTP_REMOTE_DIR || BASE_REMOTE).trim();

    if (!FTP_HOST || !FTP_USER || !FTP_PASS) {
        console.error('[DEPLOY] Faltan variables de entorno FTP_HOST, FTP_USER o FTP_PASS.');
        process.exit(1);
    }

    // Pre-validación local completa: si falta cualquier archivo, abortar antes de iniciar ninguna subida
    const missingFiles = filesToUpload.filter(relPath => !fs.existsSync(relPath));
    if (missingFiles.length > 0) {
        console.error(`[FAIL] Archivos faltantes localmente: ${missingFiles.join(', ')}`);
        console.error('[ABORT] Despliegue detenido tras fallo en pre-validación local para evitar subidas parciales.');
        process.exit(1);
    }

    console.log(`[DEPLOY] Iniciando despliegue hacia CDMON (${FTP_HOST}${FTP_REMOTE_DIR}) [TLS=${FTP_TLS ? 'FTPS --ssl-reqd' : 'FTP estándar'}]...`);
    let successCount = 0;
    let failCount = 0;

    for (const relPath of filesToUpload) {
        if (!fs.existsSync(relPath)) {
            console.error(`[FAIL] Archivo no existe localmente: ${relPath}`);
            failCount++;
            console.error(`[ABORT] Despliegue detenido tras fallo en ${relPath} para evitar publicar index.html/sw.js desincronizados.`);
            break;
        }
        const { args, stdinConfig, remoteTarget } = buildCurlDeployInvocation({
            relPath,
            ftpHost: FTP_HOST,
            ftpUser: FTP_USER,
            ftpPass: FTP_PASS,
            ftpTls: FTP_TLS,
            baseRemote: FTP_REMOTE_DIR
        });
        const maxAttempts = 3;
        let uploaded = false;
        let lastErrorMsg = 'error desconocido';
        for (let attempt = 1; attempt <= maxAttempts; attempt++) {
            try {
                execFileSync(CURL_BIN, args, {
                    input: stdinConfig,
                    stdio: ['pipe', 'pipe', 'pipe'],
                    timeout: 70000
                });
                console.log(`[OK] Subido: ${relPath} -> ${remoteTarget}${attempt > 1 ? ` (intento ${attempt})` : ''}`);
                uploaded = true;
                break;
            } catch (err) {
                const stderrText = err?.stderr ? String(err.stderr).trim() : '';
                lastErrorMsg = redactSecret(
                    stderrText || (err?.status ? `curl exit code ${err.status}` : 'error de transferencia'),
                    FTP_PASS
                );
                if (attempt < maxAttempts) {
                    console.warn(`[WARN] Reintentando (${attempt}/${maxAttempts - 1}) ${relPath}...`);
                }
            }
        }
        if (uploaded) {
            successCount++;
        } else {
            console.error(`[FAIL] Error subiendo ${relPath}: ${lastErrorMsg}`);
            failCount++;
            console.error(`[ABORT] Despliegue detenido tras fallo en ${relPath} para evitar publicar index.html/sw.js desincronizados.`);
            break;
        }
    }

    console.log(`\n[DEPLOY] Finalizado: ${successCount} archivos subidos con éxito, ${failCount} fallos.`);
    if (failCount > 0) {
        process.exit(1);
    }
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
    runDeploy();
}
