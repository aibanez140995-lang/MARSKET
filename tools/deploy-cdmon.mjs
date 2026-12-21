// tools/deploy-cdmon.mjs
import { execSync } from 'child_process';
import fs from 'fs';
import path from 'path';

// Credenciales por variables de entorno (en GitHub: Settings > Secrets > Actions).
const FTP_HOST = process.env.FTP_HOST;
const FTP_USER = process.env.FTP_USER;
const FTP_PASS = process.env.FTP_PASS;
const BASE_REMOTE = '/web';
const CURL_BIN = process.platform === 'win32' ? 'curl.exe' : 'curl';

if (!FTP_HOST || !FTP_USER || !FTP_PASS) {
    console.error('[DEPLOY] Faltan variables de entorno FTP_HOST, FTP_USER o FTP_PASS.');
    process.exit(1);
}

const filesToUpload = [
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

    // API & Data
    'api/db.php',
    'api/gamification.php',
    'api/contracts.php',
    'api/index.php',
    'data/.htaccess',

    // CSS
    'css/tailwind.css',
    'css/input.css',
    'css/fonts/orbitron.woff2',
    'css/fonts/newsreader-latin-400-normal.woff2',
    'css/fonts/newsreader-latin-700-normal.woff2',
    'css/fonts/newsreader-latin-400-italic.woff2',

    // JS (subidos ANTES que index.html y sw.js para evitar condiciones de carrera en caché)
    'js/lexicon-data.js',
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
    'js/ui-empresa-market.js',
    'js/ui-empresa-ops.js',
    'js/ui-empresa-tech.js',

    // Entrypoints y Service Worker SIEMPRE AL FINAL (sw.js al final del todo para no activar caché antes de subir index.html)
    'manifest.json',
    '.htaccess',
    'index.html',
    'sw.js'
];

console.log(`[DEPLOY] Iniciando despliegue hacia CDMON (${FTP_HOST})...`);
let successCount = 0;
let failCount = 0;

for (const relPath of filesToUpload) {
    if (!fs.existsSync(relPath)) {
        console.error(`[FAIL] Archivo no existe localmente: ${relPath}`);
        failCount++;
        continue;
    }
    const remoteTarget = `${BASE_REMOTE}/${relPath.replace(/\\/g, '/')}`;
    const cmd = `${CURL_BIN} -sS --fail --connect-timeout 20 --max-time 60 --ftp-create-dirs -T "${relPath}" -u "${FTP_USER}:${FTP_PASS}" "ftp://${FTP_HOST}${remoteTarget}"`;
    const maxAttempts = 3;
    let uploaded = false;
    let lastError = null;
    for (let attempt = 1; attempt <= maxAttempts; attempt++) {
        try {
            execSync(cmd, { stdio: 'pipe', timeout: 70000 });
            console.log(`[OK] Subido: ${relPath} -> ${remoteTarget}${attempt > 1 ? ` (intento ${attempt})` : ''}`);
            uploaded = true;
            break;
        } catch (err) {
            lastError = err;
            if (attempt < maxAttempts) {
                console.warn(`[WARN] Reintentando (${attempt}/${maxAttempts - 1}) ${relPath}...`);
            }
        }
    }
    if (uploaded) {
        successCount++;
    } else {
        console.error(`[FAIL] Error subiendo ${relPath}: ${lastError ? lastError.message : 'error desconocido'}`);
        failCount++;
        console.error(`[ABORT] Despliegue detenido tras fallo en ${relPath} para evitar publicar index.html/sw.js desincronizados.`);
        break;
    }
}

console.log(`\n[DEPLOY] Finalizado: ${successCount} archivos subidos con éxito, ${failCount} fallos.`);
if (failCount > 0) {
    process.exit(1);
}
