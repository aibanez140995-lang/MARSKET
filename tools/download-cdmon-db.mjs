// tools/download-cdmon-db.mjs
// Descarga segura (solo lectura) de la base de datos SQLite de producción desde CDMON vía FTP.
// Uso: node tools/download-cdmon-db.mjs

import { execFileSync } from 'child_process';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT_DIR = path.resolve(__dirname, '..');

function loadEnvFile(envPath) {
    if (!fs.existsSync(envPath)) {
        throw new Error(`No se encontró el archivo .env en ${envPath}`);
    }
    const raw = fs.readFileSync(envPath, 'utf8');
    const env = {};
    for (const line of raw.split(/\r?\n/)) {
        const trimmed = line.trim();
        if (!trimmed || trimmed.startsWith('#')) continue;
        const eqIdx = trimmed.indexOf('=');
        if (eqIdx === -1) continue;
        const key = trimmed.slice(0, eqIdx).trim();
        let val = trimmed.slice(eqIdx + 1).trim();
        if ((val.startsWith('"') && val.endsWith('"')) || (val.startsWith("'") && val.endsWith("'"))) {
            val = val.slice(1, -1);
        }
        env[key] = val;
    }
    return env;
}

function normalizeRemotePath(webDir, sqlitePath) {
    const cleanWeb = '/' + (webDir || '/web').replace(/^\/+|\/+$/g, '');
    let cleanSql = '/' + (sqlitePath || '/data/marsket.sqlite').replace(/^\/+/, '');
    if (!cleanSql.startsWith(cleanWeb + '/') && cleanSql !== cleanWeb) {
        cleanSql = cleanWeb + cleanSql;
    }
    return cleanSql;
}

function formatBytes(bytes) {
    if (bytes < 1024) return `${bytes} B`;
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
    return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

function escapeCurlConfigValue(val) {
    const str = String(val ?? '');
    if (/[\x00-\x1f\x7f]/.test(str)) {
        throw new Error('Credenciales FTP contienen caracteres de control no permitidos.');
    }
    return str.replace(/\\/g, '\\\\').replace(/"/g, '\\"');
}

function redactSecret(text, secret) {
    const out = String(text ?? '');
    if (!secret) return out;
    return out.split(String(secret)).join('***');
}

export function isDbFtpTlsEnabled(rawValue) {
    const norm = String(rawValue ?? '').trim().toLowerCase();
    if (norm === '') return true;
    return norm !== '0' && norm !== 'false' && norm !== 'off' && norm !== 'no';
}

export function buildDbDownloadInvocation({ host, port = '21', remoteFile, user, pass, localDest, ftpTls = true }) {
    const cleanHost = String(host ?? '').trim();
    if (!cleanHost || !/^[a-zA-Z0-9.-]+$/.test(cleanHost)) {
        throw new Error('CDMON_FTP_HOST inválido.');
    }
    const cleanPort = String(port ?? '21').trim();
    if (!/^\d{1,5}$/.test(cleanPort) || Number(cleanPort) < 1 || Number(cleanPort) > 65535) {
        throw new Error('CDMON_FTP_PORT inválido.');
    }
    const rawUser = String(user ?? '');
    if (!rawUser || rawUser.includes(':')) {
        throw new Error('CDMON_FTP_USER inválido (obligatorio y sin ":").');
    }
    const cleanUser = escapeCurlConfigValue(rawUser);
    const cleanPass = escapeCurlConfigValue(pass);
    if (!cleanPass) {
        throw new Error('CDMON_FTP_PASS es obligatorio.');
    }
    const cleanRemote = String(remoteFile ?? '').trim();
    if (!cleanRemote.startsWith('/') || /(?:^|\/)\.\.(?:\/|$)/.test(cleanRemote) || /[\x00-\x1f\x7f?#{}[\]\s]/.test(cleanRemote)) {
        throw new Error('Ruta remota SQLite inválida.');
    }
    const cleanDest = String(localDest ?? '').trim();
    if (!cleanDest || /[\x00-\x1f\x7f]/.test(cleanDest)) {
        throw new Error('Ruta de destino local inválida.');
    }
    const args = [
        '-sS',
        '--fail',
        '--globoff',
        '--connect-timeout', '20',
        '--max-time', '120'
    ];
    if (ftpTls) {
        // FTPS explícito estricto (AUTH TLS; verificación CA habilitada)
        args.push('--ssl-reqd');
    }
    const ftpUrl = `ftp://${cleanHost}:${cleanPort}${cleanRemote}`;
    args.push('-K', '-', '-o', cleanDest, ftpUrl);
    const stdinConfig = `user = "${cleanUser}:${cleanPass}"\n`;
    return { args, stdinConfig, ftpUrl };
}

function downloadFile(curlBin, { host, port, remoteFile, user, pass, localDest, ftpTls }) {
    const inv = buildDbDownloadInvocation({ host, port, remoteFile, user, pass, localDest, ftpTls });
    try {
        execFileSync(curlBin, inv.args, {
            input: inv.stdinConfig,
            stdio: ['pipe', 'pipe', 'pipe']
        });
    } catch (err) {
        const msg = redactSecret(err.stderr?.toString() || err.message || 'Error cURL', pass);
        const wrapped = new Error(msg);
        wrapped.status = err.status;
        throw wrapped;
    }
}

function main() {
    const env = loadEnvFile(path.join(ROOT_DIR, '.env'));
    const host = env.CDMON_FTP_HOST || env.FTP_HOST || process.env.CDMON_FTP_HOST || process.env.FTP_HOST || '';
    const port = env.CDMON_FTP_PORT || process.env.CDMON_FTP_PORT || '21';
    const user = env.CDMON_FTP_USER || env.FTP_USER || process.env.CDMON_FTP_USER || process.env.FTP_USER || '';
    const pass = env.CDMON_FTP_PASS || env.FTP_PASS || process.env.CDMON_FTP_PASS || process.env.FTP_PASS || '';
    const ftpTls = isDbFtpTlsEnabled(env.CDMON_FTP_TLS ?? process.env.CDMON_FTP_TLS);
    const webDir = env.CDMON_REMOTE_WEB_DIR || '/web';
    const sqlitePath = env.CDMON_SQLITE_PATH || '/data/marsket.sqlite';

    if (!host || !user || !pass) {
        console.error('[ERROR] Faltan CDMON_FTP_HOST, CDMON_FTP_USER o CDMON_FTP_PASS en .env.');
        process.exit(1);
    }

    const remoteBase = normalizeRemotePath(webDir, sqlitePath);
    const dataDir = path.join(ROOT_DIR, 'data');
    if (!fs.existsSync(dataDir)) {
        fs.mkdirSync(dataDir, { recursive: true });
    }

    const curlBin = process.platform === 'win32' ? 'curl.exe' : 'curl';
    const targets = [
        { suffix: '', localName: 'marsket_cdmon.sqlite', required: true },
        { suffix: '-wal', localName: 'marsket_cdmon.sqlite-wal', required: false },
        { suffix: '-shm', localName: 'marsket_cdmon.sqlite-shm', required: false }
    ];

    console.log(`[CDMON DB] Conectando a ${host}:${port} (${ftpTls ? 'FTPS --ssl-reqd' : 'FTP sin TLS'}) para descargar ${remoteBase}...`);

    for (const t of targets) {
        const remoteFile = `${remoteBase}${t.suffix}`;
        const localFile = path.join(dataDir, t.localName);
        const tmpFile = `${localFile}.tmp`;

        try {
            downloadFile(curlBin, { host, port, remoteFile, user, pass, localDest: tmpFile, ftpTls });
            if (!fs.existsSync(tmpFile) || fs.statSync(tmpFile).size === 0) {
                throw new Error('Archivo descargado vacío');
            }
            fs.renameSync(tmpFile, localFile);
            const stat = fs.statSync(localFile);
            console.log(`[OK] ${localFile} (${formatBytes(stat.size)}, ${stat.mtime.toISOString()})`);
        } catch (err) {
            if (fs.existsSync(tmpFile)) {
                try { fs.unlinkSync(tmpFile); } catch (_) {}
            }
            if (t.required) {
                console.error(`[ERROR] No se pudo descargar el archivo principal ${remoteFile} (código: ${err.status ?? 'desconocido'}).`);
                process.exit(1);
            } else {
                console.log(`[INFO] Archivo WAL/SHM opcional no presente o sin cambios (${remoteFile}).`);
            }
        }
    }

    const mainDbPath = path.join(dataDir, 'marsket_cdmon.sqlite');
    const fd = fs.openSync(mainDbPath, 'r');
    const header = Buffer.alloc(16);
    fs.readSync(fd, header, 0, 16, 0);
    fs.closeSync(fd);

    if (header.toString('utf8') !== 'SQLite format 3\0') {
        console.error('[ERROR] El archivo descargado no tiene cabecera SQLite válida.');
        process.exit(1);
    }

    console.log('[OK] Cabecera SQLite verificada: "SQLite format 3".');
    try {
        execFileSync('git', ['check-ignore', '-q', 'data/marsket_cdmon.sqlite'], { cwd: ROOT_DIR });
        console.log('[OK] .gitignore protege data/marsket_cdmon.sqlite (nunca se subirá a Git).');
    } catch (_) {
        console.warn('[AVISO] Verifica .gitignore para asegurar que data/marsket_cdmon.sqlite* está ignorado.');
    }
}

const isMainModule = process.argv[1] && path.resolve(process.argv[1]) === __filename;
if (isMainModule) {
    main();
}
